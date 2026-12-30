"""A small Transformer that reads the songs of a visit and says which one comes next: the SASRec family, built after eSASRec.

From the paper (https://arxiv.org/abs/2508.06450, code: https://github.com/blondered/transformer_benchmark), read on 25 December 2026:
    every place of a visit guesses the song after it (SASRec), the blocks are LiGR (norm first, each part multiplied with a
    learned gate: x + F(x) * sigmoid(W x), SwiGLU inside), the loss is a softmax over the right song and drawn wrong ones,
    Adam with a learning rate of 0.001.
Other than there, and why:
    - The wrong songs are drawn once for a whole batch, not 256 for each place: the same work on a processor gives
      many more of them. Some are drawn evenly, some as often as they are played, and the logQ correction takes out how often.
    - A song's vector begins as what the plays say without a net: the singular vectors of the table "played together"
      (`warm`). From random numbers it takes many more rounds to get there.
    - Only visits are read, because the page knows nothing else about a visitor. The paper reads a whole history.
    - A song that came up in the visit before is no right answer, because the page never shows it again.
    - Visits of about the same length share a batch. They are filled up at the end, where no earlier place looks, so the
      attention needs no mask but "is_causal".
    - Of a person with very many plays each round takes only a part, drawn anew (`each`), because the test counts every
      listener the same. It also makes a round three times shorter.

PyTorch 2.16 (https://docs.pytorch.org/docs/2.16/): scaled_dot_product_attention drops out even when a model is not in
training, so its dropout is set by hand. torch.compile is not used on the processor: visits have many lengths, and each new
form is compiled anew; `compiled` switches it on for a graphics card. The same seed gives the same model only on the same
machine with the same version (docs, "Reproducibility").

torch is loaded only in here, so the rest of the lab runs without it (requirements-seq.txt).
"""

from __future__ import annotations

import math
import os
import time
from collections import Counter
from collections.abc import Callable
from dataclasses import asdict, dataclass
from pathlib import Path

import numpy as np
import torch
from scipy import sparse
from scipy.sparse.linalg import svds
from torch import nn
from torch.nn import functional as F

from nextsong.score import Plays, Settings, pairs

from .seq_data import Sequences

EDGES = (3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 200)  # visits up to these lengths share batches


@dataclass(frozen=True)
class Shape:
    songs: int
    size: int = 128
    blocks: int = 2
    heads: int = 2
    dropout: float = 0.2
    wide: float = 2.0  # the inner layer is so many times wider
    longest: int = 32  # songs of a visit that count
    names: int = 0  # singers and films as part of a song's vector, 0 = none


@dataclass(frozen=True)
class Training:
    epochs: int = 10
    rate: float = 1e-3
    batch: int = 8192  # places in a batch
    wrong: int = 1024  # drawn songs for a batch
    even: float = 0.5  # share of them that is drawn evenly
    each: int = 500  # with n plays, more than this, a round takes the share root(each / n) of a listener's visits
    seed: int = 1
    warm: float = 1.0  # length of the vectors that songs begin with, 0 = random numbers
    threads: int = 2
    device: str = "cpu"
    small_numbers: bool = True  # bfloat16 where that is safe
    compiled: bool = False


@dataclass(frozen=True)
class Liked:
    """A second training that goes on from a finished model. Its lesson is a choice: the song that was really played next is
    better than some songs that today's engine ranks high after the newest one and that this visit does not have at all.

    s-dpo   Softmax-DPO (https://arxiv.org/abs/2406.09215, equation 11, read on 25 December 2026): with d(x) = what the model says
            of x minus what the finished model said of it,  loss = log(1 + sum over the worse songs of exp(beta (d(worse) - d(better)))).
            The finished model holds it back from forgetting. The paper aligns a language model, draws its worse songs by
            chance and uses 3 or 5 of them, 15 at most. Here they are the hard ones, that is our choice.
    bpr     the older idea (Rendle and others, 2009): each pair alone, -log sigmoid(better - worse), and nothing holds it back
    normal  the loss of the first training, for the same number of rounds. So a gain cannot come from more training alone
    """

    loss: str = "s-dpo"
    beta: float = 1.0
    against: int = 8  # worse songs for each place
    among: int = 30  # they are drawn from so many next songs of the engine; 0 = from all songs, by chance


class Block(nn.Module):
    def __init__(self, s: Shape) -> None:
        super().__init__()
        inner = int(s.size * s.wide * 2 / 3 / 8 + 1) * 8  # SwiGLU has three matrices instead of two
        self.heads, self.dropout = s.heads, s.dropout
        self.before, self.middle = nn.LayerNorm(s.size), nn.LayerNorm(s.size)
        self.ask, self.out = nn.Linear(s.size, 3 * s.size, bias=False), nn.Linear(s.size, s.size, bias=False)
        self.up, self.down = nn.Linear(s.size, 2 * inner, bias=False), nn.Linear(inner, s.size, bias=False)
        self.gate, self.gate2 = nn.Linear(s.size, s.size), nn.Linear(s.size, s.size)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        n, t, d = x.shape
        drop = self.dropout if self.training else 0.0
        q, k, v = self.ask(self.before(x)).view(n, t, 3, self.heads, d // self.heads).permute(2, 0, 3, 1, 4)
        seen = F.scaled_dot_product_attention(q, k, v, dropout_p=drop, is_causal=True)
        seen = self.out(seen.transpose(1, 2).reshape(n, t, d))
        x = x + F.dropout(seen, drop) * torch.sigmoid(self.gate(x))
        a, b = self.up(self.middle(x)).chunk(2, dim=-1)
        return x + F.dropout(self.down(F.silu(a) * b), drop) * torch.sigmoid(self.gate2(x))


class Reader(nn.Module):
    """Songs of a visit -> one vector for each place. The song after it is the one whose vector fits best."""

    def __init__(self, s: Shape, of: torch.Tensor | None = None) -> None:
        super().__init__()
        self.shape = s
        self.song = nn.Embedding(s.songs + 1, s.size)  # the last one fills up
        self.place = nn.Embedding(s.longest, s.size)
        self.blocks = nn.ModuleList(Block(s) for _ in range(s.blocks))
        self.end = nn.LayerNorm(s.size)
        for e in (self.song, self.place):
            nn.init.normal_(e.weight, std=0.02)
        if s.names:  # of: for each song the numbers of its singers and its film, filled up with s.names
            self.name = nn.EmbeddingBag(s.names + 1, s.size, mode="sum", padding_idx=s.names)
            nn.init.normal_(self.name.weight, std=0.02)
            self.register_buffer("of", of, persistent=False)

    def vectors(self, songs: torch.Tensor | None = None) -> torch.Tensor:
        out = self.song.weight if songs is None else self.song(songs)
        if self.shape.names:
            of = self.of if songs is None else self.of[songs]
            flat = of.reshape(-1, of.shape[-1])
            there = (flat < self.shape.names).sum(-1, keepdim=True).clamp(min=1).sqrt()
            out = out + (self.name(flat) / there).view(*of.shape[:-1], -1)
        return out

    def forward(self, songs: torch.Tensor) -> torch.Tensor:
        x = self.vectors(songs) + self.place.weight[: songs.shape[1]]
        x = F.dropout(x, self.shape.dropout if self.training else 0.0)
        for b in self.blocks:
            x = b(x)
        return self.end(x)


def pieces(s: Sequences, longest: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """(first place, places, listener): long visits in pieces of at most longest + 1 songs. The last song of a piece begins
    the next one, so that every step is learned once."""
    begin, end, who = s.start[:-1], s.start[1:], s.listener
    many = np.maximum(1, np.ceil((end - begin - 1) / longest)).astype(int)
    at = np.repeat(np.arange(len(many)), many)
    k = np.arange(len(at)) - np.repeat(np.cumsum(many) - many, many)
    first = begin[at] + k * longest
    return first, np.minimum(first + longest + 1, end[at]) - first, who[at]


def fresh(s: Sequences) -> np.ndarray:
    """For each play: has the song not come up in this visit before?"""
    visit = np.repeat(np.arange(len(s.start) - 1), np.diff(s.start))
    out = np.zeros(len(s.song), bool)
    out[np.unique(visit.astype(np.int64) * (int(s.song.max(initial=0)) + 1) + s.song, return_index=True)[1]] = True
    return out


class Lessons:
    """The batches of each round. The same seed gives the same ones."""

    def __init__(self, s: Sequences, shape: Shape, how: Training) -> None:
        self.s, self.fill, self.how = s, shape.songs, how
        self.first, self.size, who = pieces(s, shape.longest)
        self.good = fresh(s)
        total = np.bincount(np.repeat(s.listener, np.diff(s.start)))
        self.worth = np.sqrt(np.minimum(1.0, how.each / np.maximum(total, 1)))[who].astype(np.float32)
        self.box = np.searchsorted([e for e in EDGES if e < shape.longest + 1] + [shape.longest + 1], self.size)

    def round(self, k: int) -> list[np.ndarray]:
        rng = np.random.default_rng((self.how.seed, k))
        batches, use = [], rng.random(len(self.size)) < self.worth
        for b in np.unique(self.box):
            rows = rng.permutation(np.flatnonzero((self.box == b) & use))
            if len(rows):
                each = max(1, self.how.batch // int(self.size[rows].max() - 1))
                batches += [rows[i : i + each] for i in range(0, len(rows), each)]
        return [batches[i] for i in rng.permutation(len(batches))]

    def batch(self, rows: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """(songs, the song after each of them, does this place count)."""
        size = self.size[rows]
        at = np.minimum(np.arange(size.max()), size[:, None] - 1)
        where = self.first[rows][:, None] + at
        songs, there = self.s.song[where], np.arange(size.max()) < size[:, None]
        songs = np.where(there, songs, self.fill)
        return songs[:, :-1], songs[:, 1:], (there & self.good[where])[:, 1:]


def loss_of(x: torch.Tensor, right: torch.Tensor, model: Reader, wrong: torch.Tensor, chance: torch.Tensor) -> torch.Tensor:
    """x: one vector for each place that counts. wrong: drawn songs. chance: how many times each song is drawn, on average."""
    plus = (x * model.vectors(right)).sum(-1).float() - chance[right].log()
    minus = (x @ model.vectors(wrong).T).float() - chance[wrong].log()
    minus = minus.masked_fill(wrong[None, :] == right[:, None], float("-inf"))
    return (torch.logsumexp(torch.cat([plus[:, None], minus], 1), 1) - plus).mean()


def play_vectors(together: sparse.csr_array, size: int) -> np.ndarray:
    """together[a, b]: how much a and b are played together. The largest singular vectors of how many times more that is than
    by chance (its logarithm), each song's brought to length 1."""
    both = sparse.coo_array(together + together.T).astype(np.float64)
    a, b = both.coords
    total = np.asarray(both.sum(axis=1)).ravel() + 10
    lift = np.log1p(both.data * total.sum() / (total[a] * total[b]) / 10)
    u, s, _ = svds(sparse.csr_array((lift, (a, b)), shape=both.shape), k=min(size, both.shape[0] - 2), rng=np.random.default_rng(0))
    out = u[:, ::-1] * np.sqrt(s[::-1])
    out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)
    return np.pad(out, ((0, 0), (0, size - out.shape[1]))).astype(np.float32)


def warm_vectors(s: Sequences, songs: int, size: int) -> np.ndarray:
    """play_vectors of the visits themselves, counted as the engine counts (nextsong/score.py)."""
    visit = np.repeat(np.arange(len(s.start) - 1), np.diff(s.start))
    listener = s.listener[visit].astype(np.int64)
    order = np.argsort(listener, kind="stable")
    plays = Plays(listener[order], visit[order], s.song[order].astype(np.int64), s.month[visit][order], visit[order], songs)
    return play_vectors(pairs(plays, Settings())[0], size)


def worse_songs(songs: torch.Tensor, right: torch.Tensor, keep: torch.Tensor, lists: torch.Tensor, how: Liked, fill: int) -> torch.Tensor:
    """For each place that counts some songs that were not played, filled up with `fill`. lists: next songs of the engine by row."""
    row = torch.arange(len(songs), device=songs.device)[:, None].expand_as(songs)[keep]
    some = lists[songs[keep]] if how.among else torch.randint(0, fill, (len(row), how.against + 4), device=songs.device)
    visit = torch.cat([songs, right], 1)[row]  # both: a visit that is filled up has its last song only among the right ones
    bad = (some == fill) | (some[:, :, None] == visit[:, None, :]).any(-1)
    order = (torch.rand(some.shape, device=songs.device) + 2 * bad).argsort(1)[:, : how.against]
    return some.gather(1, order).masked_fill(bad.gather(1, order), fill)


def liked_loss(x: torch.Tensor, right: torch.Tensor, worse: torch.Tensor, model: Reader, how: Liked, before: torch.Tensor | None, old: Reader | None) -> torch.Tensor:
    """x, before: vectors of the places by the model and by the finished one."""

    def ahead(v: torch.Tensor, m: Reader) -> torch.Tensor:
        """How much more the worse songs get than the right one. The softmax over all songs falls out of the difference."""
        return (m.vectors(worse) @ v[:, :, None]).squeeze(-1).float() - (v * m.vectors(right)).sum(-1).float()[:, None]

    there = worse < model.shape.songs
    gap = ahead(x, model)
    if how.loss == "bpr":
        return F.softplus(gap)[there].mean()
    if how.loss != "s-dpo":
        raise ValueError(how.loss)
    gap = how.beta * (gap - ahead(before, old))
    every = torch.logsumexp(torch.cat([gap.new_zeros(len(gap), 1), gap.masked_fill(~there, float("-inf"))], 1), 1)
    return every[there.any(1)].mean()


def names_of(singers: list[tuple[int, ...]], film: np.ndarray, most: int = 4) -> tuple[torch.Tensor, int]:
    """For each song its first singers and its film as numbers, as far as another song has them too. The last row fills up."""
    mine = [[*(("singer", k) for k in some[:most]), *([("film", int(f))] if f >= 0 else [])] for some, f in zip(singers, film, strict=True)]
    count = Counter(n for some in mine for n in some)
    at = {n: k for k, n in enumerate(sorted(n for n, c in count.items() if c > 1))}
    of = np.full((len(mine) + 1, most + 1), len(at))
    for i, some in enumerate(mine):
        known = [at[n] for n in some if n in at]
        of[i, : len(known)] = known
    return torch.from_numpy(of), len(at)


def train(
    s: Sequences,
    shape: Shape,
    how: Training,
    folder: Path,
    of: torch.Tensor | None = None,
    after: Callable[[int, Reader], None] | None = None,
    log=print,
    base: Path | None = None,
    liked: Liked | None = None,
    lists: np.ndarray | None = None,
) -> Reader:
    """Learns, and saves its state after each round and every ten minutes. A stopped run goes on from the last save.
    base, liked, lists: the second training, see Liked. base is the folder of the finished model."""
    torch.set_num_threads(how.threads)
    torch.manual_seed(how.seed)
    model = Reader(shape, of)
    file = folder / "state.pt"
    old = None
    if base:
        finished = torch.load(base / "state.pt", weights_only=True)["model"]
        model.load_state_dict(finished)
        old = Reader(shape, of).to(how.device).eval()
        old.load_state_dict(finished)
        near = torch.from_numpy(lists.astype(np.int64)).to(how.device)
    elif how.warm and not file.exists():
        with torch.no_grad():
            model.song.weight[: shape.songs] = how.warm * torch.from_numpy(warm_vectors(s, shape.songs, shape.size))
    model.to(how.device)
    best = torch.optim.Adam(model.parameters(), lr=how.rate, foreach=True)
    lessons = Lessons(s, shape, how)
    count = np.bincount(s.song, minlength=shape.songs)[: shape.songs] + 1.0
    drawn = how.even / shape.songs + (1 - how.even) * count / count.sum()
    chance = torch.from_numpy((drawn * how.wrong).astype(np.float32)).to(how.device)
    edges = np.cumsum(drawn)
    run = torch.compile(model, dynamic=True) if how.compiled else model
    begin, done, spent, about = 0, 0, 0.0, {"shape": asdict(shape), "how": asdict(how)} | ({"liked": asdict(liked)} if liked else {})
    folder.mkdir(parents=True, exist_ok=True)
    if file.exists():
        state = torch.load(file, map_location=how.device, weights_only=True)
        if state["about"] != about:
            raise ValueError(f"{file} belongs to a model with other settings")
        model.load_state_dict(state["model"])
        best.load_state_dict(state["best"])
        torch.set_rng_state(state["luck"].cpu())
        begin, done, spent = state["round"], state["batches"], state["seconds"]

    def save(k: int, batches: int) -> None:
        state = {"about": about, "model": model.state_dict(), "best": best.state_dict(), "luck": torch.get_rng_state()}
        torch.save(state | {"round": k, "batches": batches, "seconds": spent + time.time() - start}, folder / "state.tmp")
        os.replace(folder / "state.tmp", file)

    start = last = time.time()
    for k in range(begin, how.epochs):
        model.train()
        luck, total, n = np.random.default_rng((how.seed, k, 1)), 0.0, 0
        batches = lessons.round(k)
        for b, rows in enumerate(batches):
            wrong = np.minimum(np.searchsorted(edges, luck.random(how.wrong) * edges[-1]), shape.songs - 1)
            if k == begin and b < done:
                continue
            step, first = (k + b / len(batches)) / how.epochs, k * len(batches) + b + 1
            for g in best.param_groups:  # slowly up, then slowly down to a tenth
                g["lr"] = how.rate * min(1.0, first / 100) * (0.55 + 0.45 * math.cos(math.pi * step))
            songs, right, keep = (torch.from_numpy(a).to(how.device) for a in lessons.batch(rows))
            songs, right = songs.long(), right.long()
            with torch.autocast(how.device, dtype=torch.bfloat16, enabled=how.small_numbers):
                if not keep.any():
                    continue
                x = run(songs)[keep]
                if liked is None or liked.loss == "normal":
                    loss = loss_of(x, right[keep], model, torch.from_numpy(wrong).to(how.device), chance)
                else:
                    with torch.no_grad():
                        worse = worse_songs(songs, right, keep, near, liked, shape.songs)
                        before = old(songs)[keep] if liked.loss == "s-dpo" else None
                    loss = liked_loss(x, right[keep], worse, model, liked, before, old)
            best.zero_grad(set_to_none=True)
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            best.step()
            total, n = total + float(loss.detach()), n + 1
            if time.time() - last > 600:
                save(k, b + 1)
                last = time.time()
        save(k + 1, 0)
        last = time.time()
        log(f"  round {k + 1} of {how.epochs}: loss {total / max(n, 1):.3f}, {spent + time.time() - start:.0f} seconds of training")
        if after:
            after(k + 1, model)
    return model.eval()


@torch.no_grad()
def best_next(model: Reader, visits: list[list[int]], indian: int, k: int = 200, step: int = 2000) -> tuple[np.ndarray, np.ndarray]:
    """For each visit the k songs that the model gives the highest chance, and these chances. Songs of the visit are left out,
    and after an Indian song the international ones, which start at row `indian`: the chances of the others add up to 1."""
    model.eval()
    device, longest, n = model.song.weight.device, model.shape.longest, model.shape.songs
    k = min(k, n)
    songs, chances = np.zeros((len(visits), k), np.int32), np.zeros((len(visits), k), np.float32)
    every = model.vectors()[:n]
    order = sorted(range(len(visits)), key=lambda i: min(len(visits[i]), longest))
    for a in range(0, len(order), step):
        some = order[a : a + step]
        size = [min(len(visits[i]), longest) for i in some]
        asked = np.full((len(some), max(size)), n)
        for r, i in enumerate(some):
            asked[r, : size[r]] = visits[i][-longest:]
        x = model(torch.from_numpy(asked).to(device))[torch.arange(len(some)), torch.tensor(size, device=device) - 1]
        points = (x @ every.T).float()
        gone_r = np.repeat(np.arange(len(some)), [len(visits[i]) for i in some])
        points[torch.from_numpy(gone_r).to(device), torch.tensor([s for i in some for s in visits[i]], device=device)] = float("-inf")
        ours = torch.tensor([visits[i][-1] < indian for i in some], device=device)
        points[:, indian:] = points[:, indian:].masked_fill(ours[:, None], float("-inf"))
        found = torch.softmax(points, 1).topk(k, 1)
        songs[some], chances[some] = found.indices.cpu().numpy(), found.values.cpu().numpy()
    return songs, chances
