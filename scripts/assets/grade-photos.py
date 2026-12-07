"""One-off dev tool (not run in CI): grades the six section photos into the Cyberpunk palette.

Usage: py -3 scripts/assets/grade-photos.py <raw-dir> <out-dir>
Reads <raw-dir>/<name>.jpg and writes <out-dir>/<name>.webp, 800 px wide, under 200 KB.

The grade is a gradient map on luminance, using the Cyberpunk tokens in
src/styles/cyberpunk-tokens.css: void (--cp-void) in the shadows, the structure
red (--cp-structure = --cp-signal-red) through the midtones, and electric cyan
(--cp-electric-cyan) in the highlights. Highlights are held back so text on the
scrim stays at 4.5:1 or better.
"""
import sys
from pathlib import Path
from PIL import Image, ImageOps

NAMES = ["identity", "archive", "loadout", "personnel", "credentials", "comms"]
VOID = (0x05, 0x06, 0x08)  # --cp-void
STRUCTURE = (0xFF, 0x30, 0x4F)  # --cp-structure
CYAN = (0x00, 0xF0, 0xFF)  # --cp-electric-cyan
# Stops on the luminance axis (0-255) and how strongly each color is held back (0-1).
STOPS = [(0, VOID, 1.0), (110, STRUCTURE, 0.30), (255, CYAN, 0.55)]
WIDTH = 800
LIMIT = 200 * 1024


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def lut():
    colors = [(pos, mix(VOID, c, k)) for pos, c, k in STOPS]
    table = []
    for v in range(256):
        for (p0, c0), (p1, c1) in zip(colors, colors[1:]):
            if p0 <= v <= p1:
                table.append(tuple(round(x) for x in mix(c0, c1, (v - p0) / (p1 - p0))))
                break
    return table


def grade(src, dest):
    im = ImageOps.autocontrast(ImageOps.grayscale(Image.open(src)), cutoff=1)
    im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
    table = lut()
    out = im.convert("RGB").point([c[i] for i in range(3) for c in table])
    for quality in (80, 70, 60, 50, 40):
        out.save(dest, "WEBP", quality=quality, method=6)
        if dest.stat().st_size <= LIMIT:
            break
    print(f"{dest.name}: {out.size[0]}x{out.size[1]}, {dest.stat().st_size} bytes")


if __name__ == "__main__":
    raw, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    for name in NAMES:
        grade(raw / f"{name}.jpg", out / f"{name}.webp")
