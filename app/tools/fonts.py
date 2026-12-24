# Cuts the website's title font into three fixed ones, because a phone app cannot set how wide the letters are.
# pip install fonttools brotli, then: python3 app/tools/fonts.py
import shutil
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parents[2]
out = root / "app/assets/fonts"
out.mkdir(parents=True, exist_ok=True)
for width in (75, 100, 125):
    # The date in the file stays the website's, so that a second run gives the same files
    font = instantiateVariableFont(TTFont(root / "site/public/fonts/anek-latin.woff2", recalcTimestamp=False), {"wdth": width})
    font.flavor = None  # .ttf instead of .woff2, which phones cannot read
    for place in (1, 3, 4, 6):  # every file needs a name of its own
        font["name"].setName(f"Anek-{width}", place, 3, 1, 0x409)
    font.save(out / f"Anek-{width}.ttf")
shutil.copyfile(root / "site/public/fonts/OFL.txt", out / "OFL.txt")  # its licence wants to be beside it
