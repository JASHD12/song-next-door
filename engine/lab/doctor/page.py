"""One page for the owner: every case with what stands there, what should stand there, the proof, the doubt, and three answers.

It is one local file and asks nobody anything. The answers stay in the browser until the owner saves them as a file.
"""

from __future__ import annotations

import html
import json
from collections.abc import Iterable

from .writer import Proposal

GROUP = 10
NAMES = {
    "recording": "Wrong recording",
    "year": "Wrong year",
    "film": "Wrong film",
    "double": "Twice in the list",
    "language": "Wrong language",
    "cover": "Year of the old song",
    "singer": "One singer or two",
}
ASKED = {
    "recording": "Is another recording right?",
    "year": "Is the other year right?",
    "film": "Is the film wrong?",
    "double": "Are these the same recording?",
    "language": "Is the other language right?",
    "cover": "Is the later year right?",
    "singer": "Are these one person?",
}
_ORDER = {"recording": 0, "language": 1, "cover": 2, "double": 3, "film": 4, "singer": 5, "year": 6}

STYLE = """
:root{color-scheme:light dark;--ink:#1d1b1a;--soft:#5d5753;--back:#faf7f4;--card:#fff;--line:#d9d1ca;--strong:#8a2f1f;--on:#fff}
@media (prefers-color-scheme:dark){:root{--ink:#f3eeea;--soft:#b9b0a9;--back:#171514;--card:#221f1d;--line:#453f3b;--strong:#f0a08e;--on:#171514}}
*{box-sizing:border-box}body{margin:0;background:var(--back);color:var(--ink);font:17px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
main{max-width:44rem;margin:auto;padding:1rem 1rem 9rem}
h1{font-size:1.6rem;line-height:1.2}h2{margin:2.5rem 0 .5rem;font-size:1.25rem}h3{margin:0 0 .5rem;font-size:1.1rem}
article{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:1rem;margin:1rem 0}
dl{margin:0}dt{color:var(--soft);font-size:.9rem;margin-top:.6rem}dd{margin:0}
ul{margin:.2rem 0;padding-left:1.2rem}a{color:var(--strong)}li a{display:block;line-height:44px}
a.listen{display:inline-block;padding:.65rem 0;min-height:48px}.kind{color:var(--soft);font-size:.9rem;margin:0}
fieldset{border:0;padding:0;margin:1rem 0 0}legend{font-weight:600;padding:0 0 .4rem}.answers{display:flex;gap:.5rem}
.answers label{flex:1;position:relative}.answers input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}
.answers span{display:flex;align-items:center;justify-content:center;min-height:48px;border:2px solid var(--line);border-radius:10px;padding:.3rem;text-align:center}
.answers input:checked+span{background:var(--strong);border-color:var(--strong);color:var(--on);font-weight:700}.answers input:checked+span::before{content:"\\2713\\00a0"}
.answers input:focus-visible+span,button:focus-visible,a:focus-visible{outline:3px solid var(--ink);outline-offset:2px}
footer{position:fixed;inset:auto 0 0;background:var(--card);border-top:1px solid var(--line);padding:.6rem 1rem}
footer div{max-width:44rem;margin:auto;display:flex;gap:.8rem;align-items:center;justify-content:space-between}
button{min-height:48px;padding:0 1.1rem;border:0;border-radius:10px;background:var(--strong);color:var(--on);font:inherit;font-weight:600;cursor:pointer}
"""

SCRIPT = """
const made=document.body.dataset.made,key="doctor-"+made,all=document.querySelectorAll("article");
let kept={};try{kept=JSON.parse(localStorage.getItem(key)||"{}")}catch{}
const count=()=>{const n=Object.keys(kept).filter(id=>document.getElementById(id)).length;document.getElementById("count").textContent=n+" of "+all.length+" answered"};
for(const a of all){const v=kept[a.id];if(["yes","no","unsure"].includes(v))a.querySelector(`input[value=${v}]`).checked=true}
document.addEventListener("change",e=>{const a=e.target.closest("article");if(!a)return;kept[a.id]=e.target.value;try{localStorage.setItem(key,JSON.stringify(kept))}catch{}
count()});
document.getElementById("save").addEventListener("click",()=>{const answers={};for(const a of all){const i=a.querySelector("input:checked");if(i)answers[a.id]=i.value}
const link=document.createElement("a");link.href=URL.createObjectURL(new Blob([JSON.stringify({made,answers},null,1)],{type:"application/json"}));
link.download="doctor-answers.json";document.body.append(link);link.click();link.remove()});
count();
"""


def ordered(proposals: Iterable[Proposal]) -> list[Proposal]:
    """Recordings first, and in every kind the likely ones before the others."""
    return sorted(proposals, key=lambda p: (_ORDER[p.kind], p.word != "likely", not p.line, p.row))


def _link(url: str, text: str, kind: str = "") -> str:
    if not url.startswith("https://"):
        raise ValueError(f"not a safe address: {url}")
    mark = f' class="{kind}"' if kind else ""
    return f'<a{mark} href="{html.escape(url, quote=True)}" target="_blank" rel="noopener noreferrer">{html.escape(text)}</a>'


def _case(n: int, p: Proposal) -> str:
    e = html.escape
    proof = "".join(f"<li>{e(x.text)}{_link(x.link, 'Look at the source') if x.link else ''}</li>" for x in p.proof)
    now = f"<dd>{e(p.now)}</dd>" + (f"<dd>{_link(p.listen_now, 'Listen to what stands there now', 'listen')}</dd>" if p.listen_now else "")
    then = f"<dd>{e(p.then)}</dd>" + (f"<dd>{_link(p.listen_then, 'Listen to the other one', 'listen')}</dd>" if p.listen_then else "")
    choices = "".join(
        f'<label><input type="radio" name="a-{p.id}" value="{value}"><span>{text}</span></label>'
        for value, text in (("yes", "Yes"), ("no", "No, leave it"), ("unsure", "Not sure"))
    )
    how = "We think this is likely." if p.word == "likely" else "This is only a suspicion."
    return f"""<article id="{p.id}"><h3>{n}. {e(p.title)}</h3><p class="kind">{e(p.singer)}. {NAMES[p.kind]}. {how}</p>
<dl><dt>What stands there now</dt>{now}<dt>What it should be</dt>{then}
<dt>Why we think so</dt><dd><ul>{proof}</ul></dd><dt>What speaks against it</dt><dd>{e(p.doubt[:1].upper() + p.doubt[1:])}.</dd></dl>
<fieldset><legend>{ASKED[p.kind]}</legend><div class="answers">{choices}</div></fieldset></article>"""


def page(proposals: list[Proposal], made: str) -> str:
    """made: the version of the list of songs that the cases belong to."""
    some, parts, n = ordered(proposals), [], 0
    groups = [some[i : i + GROUP] for i in range(0, len(some), GROUP)]
    for g, group in enumerate(groups, 1):
        cards = []
        for p in group:
            n += 1
            cards.append(_case(n, p))
        parts.append(f"<h2>Group {g} of {len(groups)}</h2>" + "\n".join(cards))
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<meta name="referrer" content="no-referrer"><title>Songs to check</title><style>{STYLE}</style></head>
<body data-made="{html.escape(made, quote=True)}"><main><h1>{len(some)} songs to check</h1>
<p>Some songs in the list may lead to the wrong recording or show the wrong year. Listen to both, look at the proof,
 and choose an answer. <strong>Nothing changes before you say yes.</strong></p>
<p>You can stop at any time. The most likely cases come first, in groups of {GROUP}. This browser remembers your answers.
When you are done for today, press “Save my answers” and give the file to the agent.</p>
<p>“Not sure” is a good answer. Then the song stays as it is.</p>
{"".join(parts)}</main>
<footer><div><span id="count" role="status"></span><button id="save" type="button">Save my answers</button></div></footer>
<script>{SCRIPT}</script></body></html>
"""


def cases_file(proposals: list[Proposal], made: str) -> str:
    """What the tool needs to understand the answers later."""
    keep = ("id", "kind", "word", "row", "title", "singer", "file", "line", "instead", "old", "number", "year")
    return json.dumps({"made": made, "cases": [{k: getattr(p, k) for k in keep} for p in ordered(proposals)]}, ensure_ascii=False, indent=1)
