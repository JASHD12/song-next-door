"""Vectors of the song texts, made offline on the processor, and the small file that a search can read.

`encoder` and `rerank` need the libraries of requirements-models.txt in an environment of their own (HOW-IT-FITS.md). All
the rest needs only numpy. The models and their exact versions are pinned here; licences are in docs/SOURCES.md.
"""

from __future__ import annotations

import hashlib
import json
import struct
from dataclasses import dataclass
from pathlib import Path

import numpy as np

INSTRUCTION = "Given a listener's wish, find the songs that fit it"


@dataclass(frozen=True)
class Embedder:
    name: str
    version: str  # the commit at Hugging Face
    cloudflare: str
    size: int
    wish: str  # stands before a wish
    song: str  # stands before the text of a song


EMBEDDERS = {
    "qwen": Embedder("Qwen/Qwen3-Embedding-0.6B", "97b0c614be4d77ee51c0cef4e5f07c00f9eb65b3", "@cf/qwen/qwen3-embedding-0.6b", 1024, f"Instruct: {INSTRUCTION}\nQuery:", ""),
    "gemma": Embedder(
        "google/embeddinggemma-2", "f9972ac22e696a105c482202646979e33e4b5a1e", "@cf/google/embeddinggemma-2", 768, "task: search result | query: ", "title: none | text: "
    ),
}
RERANKER = ("BAAI/bge-reranker-base", "2cfc18c9415c912f9d8155881c133215df768a70")


def encoder(e: Embedder, threads: int = 2):
    """texts -> vectors at full size. Loads the model."""
    import torch
    from sentence_transformers import SentenceTransformer

    torch.set_num_threads(threads)
    model = SentenceTransformer(e.name, revision=e.version, device="cpu", model_kwargs={"dtype": torch.bfloat16})
    model.max_seq_length = 256
    return lambda some: model.encode(some, prompt="", batch_size=32, convert_to_numpy=True, show_progress_bar=False).astype(np.float32)


class Kept:
    """Vectors that were made before, one for each text. The files only grow, so a run can be stopped and started again."""

    PART = 512

    def __init__(self, folder: Path, e: Embedder, wishes: bool) -> None:
        folder.mkdir(parents=True, exist_ok=True)
        self.e, self.before = e, e.wish if wishes else e.song
        name = hashlib.sha256(json.dumps([e.name, e.version, self.before]).encode()).hexdigest()[:10]
        self.texts, self.numbers = folder / f"{name}.jsonl", folder / f"{name}.f32"
        lines = self.texts.read_text(encoding="utf8").split("\n") if self.texts.exists() else []
        self.at = {json.loads(x): i for i, x in enumerate(x for x in lines if x)}

    def missing(self, some: list[str]) -> list[str]:
        return [t for t in dict.fromkeys(some) if t not in self.at]

    def make(self, some: list[str], model=None, log=print) -> None:
        model = model or encoder(self.e)
        for i in range(0, len(some), self.PART):
            part = some[i : i + self.PART]
            v = shortened(model([self.before + t for t in part]), self.e.size).astype("<f4")
            with self.numbers.open("ab") as out:
                out.truncate(len(self.at) * self.e.size * 4)  # what a run left that died before it wrote the texts
                out.write(v.tobytes())
            with self.texts.open("a", encoding="utf8") as out:
                out.write("".join(json.dumps(t, ensure_ascii=False) + "\n" for t in part))
            self.at |= {t: len(self.at) + k for k, t in enumerate(part)}
            log(f"{self.e.name}: {i + len(part):,} of {len(some):,}", flush=True)

    def of(self, some: list[str]) -> np.ndarray:
        every = np.fromfile(self.numbers, "<f4").reshape(-1, self.e.size)
        return every[[self.at[t] for t in some]]


def rerank(pairs: list[tuple[str, str]], threads: int = 2) -> np.ndarray:
    import torch
    from sentence_transformers import CrossEncoder

    torch.set_num_threads(threads)
    model = CrossEncoder(RERANKER[0], revision=RERANKER[1], device="cpu", max_length=192, model_kwargs={"dtype": torch.bfloat16})
    return np.asarray(model.predict(pairs, batch_size=32, show_progress_bar=False), dtype=np.float32)


def shortened(v: np.ndarray, size: int) -> np.ndarray:
    """The first numbers of each vector, brought to length 1 again. Both models are trained to allow that."""
    v = v[:, :size]
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-12)


# ---- The small file: "SNDV", then five whole numbers of 32 bits (format, bits, songs, size, length of a JSON text), the
# JSON text (which model, which songs) filled up with blanks to a multiple of 4. With 8 bits then comes one float32 for each
# song, 1 / length of its numbers, so that nobody has to work it out while a visitor waits. Then the numbers, song after song.

FORMAT = 1


def packed(v: np.ndarray, bits: int) -> np.ndarray:
    """8 bits: each song's largest number becomes 127; the length is lost, but only the direction counts. 1 bit: the sign."""
    if bits == 8:
        return np.rint(v / np.maximum(np.abs(v).max(axis=1, keepdims=True), 1e-12) * 127).astype(np.int8)
    if bits == 1:
        return np.packbits(v > 0, axis=1)
    raise ValueError("1 or 8 bits")


def closeness(p: np.ndarray, bits: int, size: int, wish: np.ndarray) -> np.ndarray:
    """How near each song is to one wish. 8 bits: the cosine. 1 bit: the wish keeps its full numbers, each song adds or takes them."""
    if bits == 8:
        return p.astype(np.float32) @ wish.astype(np.float32) * one_by_length(p)
    return (np.unpackbits(p, axis=1, count=size).astype(np.float32) * 2 - 1) @ wish


FIRST = 200  # songs that the search with 1 bit hands on


def two_steps(small: np.ndarray, whole: np.ndarray, size: int, wish: np.ndarray, first: int = FIRST) -> np.ndarray:
    """1 bit for all songs, then 8 bits for the best of them. The others get -1, less than any song that was looked at."""
    rough = closeness(small, 1, size, wish)
    at = np.lexsort((np.arange(len(rough)), -rough))[:first]
    out = np.full(len(rough), -1, np.float32)
    out[at] = closeness(whole[at], 8, size, wish)
    return out


def one_by_length(p: np.ndarray) -> np.ndarray:
    whole = p.astype(np.float32)
    return 1 / np.sqrt((whole * whole).sum(axis=1))


def write(file: Path, v: np.ndarray, bits: int, about: dict) -> int:
    text = json.dumps(about, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    p = packed(v, bits)
    lengths = one_by_length(p).astype("<f4").tobytes() if bits == 8 else b""
    file.write_bytes(b"SNDV" + struct.pack("<5I", FORMAT, bits, *v.shape, len(text)) + text + lengths + p.tobytes())
    return file.stat().st_size


def read(file: Path) -> tuple[np.ndarray, int, int, dict]:
    raw = file.read_bytes()
    kind, bits, songs, size, text = struct.unpack("<5I", raw[4:24])
    if raw[:4] != b"SNDV" or kind != FORMAT:
        raise ValueError(f"{file.name} is not a file of vectors")
    numbers = np.frombuffer(raw[24 + text + (4 * songs if bits == 8 else 0) :], np.int8 if bits == 8 else np.uint8)
    return numbers.reshape(songs, -1), bits, size, json.loads(raw[24 : 24 + text])
