"""What the page shows, as plain HTML, and one turn of the demo. No Gradio and no torch in here, so the tests need neither.

Names of songs and people, wishes and answers of a model are outside text: everything goes through `escape`.
"""

from __future__ import annotations

import time
from collections.abc import Callable, Iterator
from dataclasses import asdict
from html import escape

from pupil.job.train import form

from .finder import LISTS, SITE, Found, Shelf, clean

MOST_WISH = 300  # letters, as on the site
Ask = Callable[[str, bool], str]  # wish, trained? -> what the model wrote
LABELS = {
    "kind": "Kind of wish", "speech": "Written in", "singers": "Singers", "composers": "Music by", "films": "Films", "like": "Starts from the song", "by": "That song is by",
    "same": "Shares with it", "title": "This very song",
    "from": "From year", "to": "Until year", "languages": "Language of the songs", "moods": "Moods", "words": "Words in the title",
    "notSingers": "Without singers", "notFilms": "Without films", "notLanguages": "Without languages", "known": "How well known", "clean": "Nothing explicit",
    "original": "No remix or cover", "taste": "A feeling decides",
}  # fmt: skip
SPEECH = {"en": "English", "hi": "Hindi", "hinglish": "Hinglish"}
KIND = {"songs": "songs", "unclear": "unclear, one has to ask back", "other": "not a wish for songs"}
KNOWN = {"well": "well known", "less": "less known"}
# Ours, not from the exam: tests/test_space.py lets pupil/leak.py compare them
EXAMPLES = [
    "Tamil songs with music by Ilaiyaraaja from the 80s",
    "something like Kabira, but not sung by Arijit Singh",
    "अलका याग्निक के नब्बे के दशक के गाने",
    "शादी के लिए पंजाबी गाने",
    "film Rockstar ke gaane jo Mohit Chauhan ne gaaye",
    "barish wale gaane, purane",
]
ABOUT = (
    "This is a study, not a product. A small AI model with 1.7 billion parameters reads your wish and fills in a search form. It writes no answer and picks no songs: "
    "our own search does that, from open facts. The model makes mistakes, in Hindi and in wishes with several steps more often than elsewhere."
)
PRIVACY = "We store and log nothing that you write. The page runs on machines of Hugging Face, whose own privacy rules count there too. Please write no private things."


def tidy(wish: object) -> str:
    """One line without signs that nobody sees, cut like on the site."""
    text = wish if isinstance(wish, str) else ""
    return " ".join("".join(c if c.isprintable() or c in "\u200c\u200d" else " " for c in text).split())[:MOST_WISH].strip()


def value(field: str, x: object, names: dict[str, str]) -> str:
    if x is True:
        return "yes"
    if field == "speech":
        return SPEECH.get(str(x), str(x))
    if field == "kind":
        return KIND.get(str(x), str(x))
    if field == "known":
        return KNOWN.get(str(x), str(x))
    some = x if isinstance(x, list) else [x]
    return ", ".join(names.get(str(one), str(one)) if field in ("languages", "notLanguages") else str(one) for one in some)


def form_html(title: str, note: str, said: str | None, names: dict[str, str], other: dict | None = None, seconds: float | None = None) -> str:
    """One form as a table. said None: still at work. other: the form beside it; what differs is marked."""
    head = f"<h3>{escape(title)}</h3><p class='small'>{escape(note)}</p>"
    if said is None:
        return f"<section class='form'>{head}<p class='wait'>The model is writing …</p></section>"
    plan = clean(form(said))
    if plan is None:
        body = "<p class='none'>What it wrote is no form.</p>"
    else:
        rows = []
        for field in LABELS:
            if field not in plan:
                continue
            differs = other is not None and other.get(field) != plan[field]
            if field in LISTS and other is not None:
                differs = sorted(other.get(field, [])) != sorted(plan[field])
            mark = "<span class='mark'>differs</span>" if differs else ""
            rows.append(f"<tr><th scope='row'>{LABELS[field]}</th><td>{escape(value(field, plan[field], names))} {mark}</td></tr>")
        missing = [LABELS[f] for f in LABELS if other and f in other and f not in plan]
        body = f"<table>{''.join(rows)}</table>" + (f"<p class='small'>Only in the other form: {', '.join(missing)}</p>" if missing else "")
    took = f"<p class='small'>{seconds:.1f} seconds</p>" if seconds is not None else ""
    return f"<section class='form'>{head}{body}<details><summary>As the model wrote it</summary><pre>{escape(said)}</pre></details>{took}</section>"


def _reason(r) -> str:
    source = f"<a href='{escape(r.link)}' target='_blank' rel='noopener noreferrer'>{escape(r.source)}</a>" if r.link else escape(r.source)
    return f"<li>{escape(r.says)}{f' <span class=small>({source})</span>' if source else ''}</li>"


def songs_html(found: Found) -> str:
    out = ["<section class='songs'><h3>What our search finds for the trained model's form</h3>"]
    if found.note:
        out.append(f"<p class='none'>{escape(found.note)}</p>")
    if found.songs:
        many = f"{found.fit:,} of {found.looked:,} songs surely fit. " if found.fit > len(found.songs) else ""
        out.append(f"<p class='small'>{many}The best known, or the closest, come first.</p><ol>")
        for s in found.songs:
            facts = [", ".join(s.singers), f"music by {', '.join(s.music)}" if s.music else "", s.film, str(s.year or ""), s.language]
            why = "".join(map(_reason, s.reasons))
            out.append(
                f"<li><strong>{escape(s.title)}</strong><div class='small'>{escape(' · '.join(x for x in facts if x))}</div><ul>{why}</ul>"
                f"<a class='go' href='{escape(s.link)}' target='_blank' rel='noopener noreferrer'>Find it on Song Next Door</a></li>"
            )
        out.append("</ol>")
    gaps = [f"{n:,} songs have no known {what.removesuffix('s')}" for what, n in found.left_out.items()]
    if gaps:
        out.append(f"<p class='small'>Left out, because our open facts have gaps: {escape(', '.join(gaps))}.</p>")
    out += [f"<p class='small'>Not checked here: {escape(x)}.</p>" for x in found.unchecked]
    return "".join([*out, "</section>"])


AFTER = ("After training", "Gets one sentence of explanation")
BEFORE = ("Before training", "The same model as its makers gave it out. It gets our long explanation with three examples")


def turn(ask: Ask, shelf: Shelf, wish: object, both: bool = True, clock: Callable[[], float] = time.perf_counter) -> Iterator[tuple[str, str, str]]:
    """The two forms and the songs, as they come. The trained model goes first: the songs need only its form."""
    text = tidy(wish)
    if not text:
        yield "", "", "<p class='none'>Please write a wish first.</p>"
        return

    def told(trained: bool) -> tuple[str, float] | None:
        """None: something went wrong. The log gets the kind of the error and never the wish."""
        began = clock()
        try:
            return ask(text, trained), clock() - began
        except Exception as e:
            print(f"the model gave no answer: {type(e).__name__}", flush=True)
            return None

    names, trouble = shelf.names, "<p class='none'>The model could not answer just now. If the free time for today is used up, it works again tomorrow.</p>"
    left = form_html(*BEFORE, None, names) if both else ""
    yield left, form_html(*AFTER, None, names), ""
    if (after := told(True)) is None:
        yield "", "", trouble
        return
    mine = clean(form(after[0]))
    right, songs = form_html(*AFTER, after[0], names, None, after[1]), songs_html(shelf.find(mine))
    yield left, right, songs
    if not both:
        return
    if (before := told(False)) is None:
        yield trouble, right, songs
        return
    theirs = clean(form(before[0]))
    yield form_html(*BEFORE, before[0], names, mine, before[1]), form_html(*AFTER, after[0], names, theirs, after[1]), songs


def tool(ask: Ask, shelf: Shelf, wish: str) -> dict:
    """The answer for other programs: only plain facts, and names stay data."""
    text = tidy(wish)
    if not text:
        return {"form": None, "songs": [], "note": "Send a wish of 1 to 300 letters."}
    try:
        plan = clean(form(ask(text, True)))
    except Exception as e:
        print(f"the model gave no answer: {type(e).__name__}", flush=True)
        return {"form": None, "songs": [], "note": "The model could not answer just now."}
    found = shelf.find(plan)
    songs = [
        {k: v for k, v in asdict(s).items() if k not in ("row", "reasons") and v}
        | {"reasons": [" ".join(filter(None, (r.says, f"({r.source})" * bool(r.source)))) for r in s.reasons]}
        for s in found.songs
    ]
    return {
        "form": plan,
        "songs": songs,
        "songs_that_fit": found.fit,
        "note": found.note,
        "not_checked": found.unchecked,
        "made_by": f"a small AI model wrote the form, our own search found the songs. {SITE}",
    }
