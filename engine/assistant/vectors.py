"""Vectors of the song texts, made offline on the processor, and the small file that a search can read.

`encode` and `rerank` need the libraries of requirements-models.txt in an environment of their own (HOW-IT-FITS.md). All
the rest needs only numpy. The models and their exact versions are pinned here; licences are in docs/SOURCES.md.
"""

from __future__ import annotations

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


def encode(which: str, texts: list[str], wishes: bool, threads: int = 2, log=print) -> np.ndarray:
    import torch
    from sentence_transformers import SentenceTransformer

    torch.set_num_threads(threads)
    e = EMBEDDERS[which]
    model = SentenceTransformer(e.name, revision=e.version, device="cpu", model_kwargs={"dtype": torch.bfloat16})
    model.max_seq_length = 256
    out = []
    for i in range(0, len(texts), 512):
        some = [(e.wish if wishes else e.song) + t for t in texts[i : i + 512]]
        out.append(model.encode(some, prompt="", batch_size=32, convert_to_numpy=True, show_progress_bar=False).astype(np.float32))
        log(f"{which}: {min(i + 512, len(texts)):,} of {len(texts):,}")
    return shortened(np.concatenate(out), e.size)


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
