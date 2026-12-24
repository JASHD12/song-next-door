"""Reading our own JSON lines."""

from __future__ import annotations

import json
from pathlib import Path


def json_lines(file: Path) -> list[dict]:
    """One value per line. Not with splitlines(): that also cuts inside names that hold a rare line separator."""
    return [json.loads(row) for row in file.read_text(encoding="utf8").split("\n") if row]
