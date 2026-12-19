"""Run from anywhere: python scripts/test-solar-art.py (requires Pillow).
Checks the actual WebP bytes and authored grid, not CSS or an animated mock.
"""
from __future__ import annotations

import hashlib
import statistics
from pathlib import Path

from PIL import Image, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "artwork" / "archive" / "legacy-public" / "assets" / "solar-ink"
# Archive metadata for the retained cel sheets; the live client now draws
# continuously, without loading these sheets or needing their grid geometry.
SCORES = [
    dict(film=name, cols=cols, rows=rows, frames=frames, cell=cell, durationMs=duration)
    for name, cols, rows, frames, cell, duration in [
        ("root-ordinary", 12, 11, 132, 176, 2200),
        ("root-epic", 12, 12, 144, 176, 2400),
        ("root-heavenly", 15, 11, 165, 176, 2750),
        ("root-mythic", 14, 14, 183, 176, 3050),
        ("bt-minor", 10, 10, 96, 192, 1600),
        ("bt-major", 12, 12, 144, 192, 2400),
        ("bt-major-foundation", 12, 12, 144, 192, 2400),
        ("bt-failure", 10, 10, 84, 192, 1400),
        ("bt-failure-green", 10, 10, 84, 192, 1400),
        ("dantian-mortal", 12, 10, 120, 96, 2000),
        ("dantian-refinement", 12, 10, 120, 96, 2000),
    ]
]


def pixel_delta(a, b):
    return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 4


def check_score(s):
    name = s["film"]
    path = ASSETS / (name + ".webp")
    with Image.open(path) as atlas:
        assert atlas.format == "WEBP" and atlas.mode == "RGBA", f"{name}: needs real alpha"
        cols, rows, n, size = (s[k] for k in ("cols", "rows", "frames", "cell"))
        assert atlas.size == (size * cols, size * rows), (name, atlas.size)
        assert n * 1000 == s["durationMs"] * 60, f"{name}: cadence mismatch"
        hashes = set()
        small = []
        pad = max(2, size // 64)
        for i in range(cols * rows):
            x, y = (i % cols) * size, (i // cols) * size
            cel = atlas.crop((x, y, x+size, y+size))
            alpha = cel.getchannel("A")
            if i >= n:
                assert not alpha.getbbox(), f"{name}: unused tile {i} is not transparent"
                continue
            # Check every edge, not just the four corners of the atlas.
            for edge in [(0,0,size,pad),(0,size-pad,size,size),(0,0,pad,size),(size-pad,0,size,size)]:
                assert not alpha.crop(edge).getbbox(), f"{name}: painted tile edge at frame {i}"
            # Invisible RGB does not count as a different frame.
            pm = cel.convert("RGBa")
            hashes.add(hashlib.sha256(pm.tobytes()).digest())
            if name.startswith("dantian"):
                small.append(pm.resize((40,40),Image.Resampling.LANCZOS))
                if i == 0:
                    still = Image.open(ASSETS / (name+"-still.webp")).convert("RGBa")
                    assert still.size == cel.size and still.tobytes() == pm.tobytes(), f"{name}: still does not match cel zero"
        # Sentinel transparent first/last poses are artistically valid in a one-shot;
        # every other visible exposure must carry different optical information.
        assert len(hashes) >= n-1, f"{name}: {len(hashes)} optically unique cels / {n}"
        if small:
            assert len(hashes)==n
            around=[pixel_delta(a,b) for a,b in zip(small,small[1:])]
            seam=pixel_delta(small[-1],small[0])
            assert seam>0 and seam<max(.01,statistics.quantiles(around,n=10)[-1])*2.4, (name,seam)
        print(f"{name:23} {n:3} cells @ 60/s; {len(hashes)} unique; all edges clear")


if __name__ == "__main__":
    for spec in SCORES:
        check_score(spec)
