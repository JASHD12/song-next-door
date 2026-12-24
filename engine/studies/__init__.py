"""Small tests behind docs/ML-PLAN.md. They read only the files of the website, so they run without data/."""

from __future__ import annotations

import json
from pathlib import Path

from nextsong.examples import load
from nextsong.incoming import Places
from nextsong.rank import Shop

SITE = Path(__file__).resolve().parents[2] / "site/public/data"


def website() -> tuple[Shop, Places]:
    """The songs, their lists of next songs and the names, from the newest shipped files."""
    version = json.loads((SITE / "version.json").read_text(encoding="utf8"))["version"]
    shop, _, places = load(SITE / version)
    print(f"data version {version}, {shop.shipped:,} songs")
    return shop, places
