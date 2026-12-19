"""Verify live and historical raster artwork and local style URLs; requires Pillow."""
from __future__ import annotations

import re
from collections import Counter
from hashlib import sha256
from itertools import product
from pathlib import Path

from PIL import Image

PUBLIC = Path(__file__).resolve().parents[1] / "public"
ART = PUBLIC / "assets" / "rework"
ARCHIVE = PUBLIC.parent / "artwork" / "archive" / "legacy-public"
ROOTS = "cloud flame frost mountain heaven star".split()
PATHS = "orthodox demonic unorthodox".split()
# Measured last visible row for the shipped seated fallbacks, which are
# registered per variant by the Hall rather than sharing one turntable row.
LEGACY_SEATED_HEMS = {
    ("orthodox", "female"): 608, ("orthodox", "male"): 597,
    ("demonic", "female"): 603, ("demonic", "male"): 598,
    ("unorthodox", "female"): 605, ("unorthodox", "male"): 600,
}
WORLD = "valley-basin valley-structures valley-shoulder valley-threshold valley-rail far-peaks chamber-wide chamber-tall rush-mat hall-back hall-seal qi-frame qi-fill cultivate-button breakthrough-button".split()
UI = "sheet command back close history settings notes turn-left turn-right divider plinth root-relic title-seal spirit-stone".split()


def case_path(path: Path, *, allow_archive: bool = False) -> Path:
    """Reject case-only spelling errors, and archive only historical inputs."""
    relative = path.relative_to(PUBLIC)
    for root in (PUBLIC, ARCHIVE) if allow_archive else (PUBLIC,):
        here = root
        for part in relative.parts:
            if not here.is_dir() or part not in {child.name for child in here.iterdir()}:
                break
            here /= part
        else:
            return here
    raise AssertionError(f"Missing or incorrectly cased: {relative}")


def verify(name: str, size=None, alpha=False):
    path = case_path(ART / (name + ".webp"), allow_archive=True)
    with Image.open(path) as im:
        im.load()
        assert im.format == "WEBP", name
        if size:
            assert im.size == size, (name, im.size, size)
        if alpha:
            assert "A" in im.getbands(), (name, "alpha channel missing")
            a = im.getchannel("A")
            lo, hi = a.getextrema()
            assert lo < 8 and hi > 215, (name, "not a transparent painted layer", (lo, hi))
        return im.size, sha256(path.read_bytes()).hexdigest()


def main():
    members = []
    for screen, suffix in product(("welcome", "character", "roots"), ("", "-tall")):
        name = "opening/" + screen + suffix
        (w, h), digest = verify(name)
        assert (w < h if suffix else w > h) and min(w, h) >= 640, (name, w, h)
        members.append((name, digest))
    standing_heights = []
    for path, gender, pose in product(PATHS, ("female", "male"), (*range(8), "sit")):
        name = f"characters/{path}-{gender}-{pose}"
        _, digest = verify(name, (576, 648) if pose == "sit" else (512, 768), alpha=True)
        members.append((name, digest))
        with Image.open(case_path(ART / (name+".webp"), allow_archive=True)) as im:
            left,top,right,bottom=im.getchannel("A").point(lambda alpha: 255 if alpha>=64 else 0).getbbox()
            assert left>0 and right<im.width, (name,"cropped silhouette")
            hem = LEGACY_SEATED_HEMS[path, gender] if pose == "sit" else 751
            assert abs(bottom-1 - hem)<=2, (name,"lost ground contact",bottom,hem)
            if pose!="sit": standing_heights.append(bottom-top)
    assert max(standing_heights)-min(standing_heights)<=4, "Turntable changes character scale between frames"
    for name in (*("root-" + r for r in ROOTS), *("path-" + p for p in PATHS)):
        ident = "sigils/" + name
        (w, h), digest = verify(ident, alpha=True)
        assert w == h, (ident, w, h)
        members.append((ident, digest))
    for name in UI:
        ident = "ui/" + name
        (w, h), digest = verify(ident, alpha=name != "command")
        if name == "spirit-stone":
            assert w == h
        members.append((ident, digest))
    for name in WORLD:
        ident = "world/" + name
        size = (1920, 1080) if name in {"valley-basin", "valley-structures", "valley-shoulder", "valley-threshold", "chamber-wide", "far-peaks"} else None
        _, digest = verify(ident, size=size, alpha=name in {"valley-structures", "valley-shoulder", "valley-threshold", "chamber-wide", "chamber-tall", "rush-mat"})
        members.append((ident, digest))
    for name in ("silk-current", "prism-glint", "suspended-facets", "pearl-petals"):
        ident = "effects/" + name
        _, digest = verify(ident, alpha=True)
        members.append((ident, digest))
    assert case_path(ART / "effects" / "pigment.js").is_file()
    # Separately painted, registered cells: no rectangular backing or edge
    # bleed into adjacent frames, and real visual changes across a sequence.
    cell = 208
    sequences = [("root-"+n, 6, 36) for n in ROOTS] + [
        (k+"-"+realm, 8, count) for k, count in (("major",60),("minor",38),("failure",40))
        for realm in ("mortal","refinement","foundation")]
    for series, cols, count in sequences:
        ident = "effects/cel-sequences/" + series
        _, digest = verify(ident, (cols*cell, (count+cols-1)//cols*cell), alpha=True)
        members.append((ident,digest))
        with Image.open(case_path(ART / (ident+".webp"), allow_archive=True)) as im:
            alpha=im.getchannel("A"); frames=set()
            for i in range(count):
                x,y=(i%cols)*cell,(i//cols)*cell
                a=alpha.crop((x,y,x+cell,y+cell))
                assert a.getpixel((0,0))<12 and a.getpixel((cell-1,cell-1))<12, (series,i,"opaque cel corner")
                frames.add(sha256(a.tobytes()).digest())
            assert len(frames)>=int(count*.8), (series,"static or duplicate animation",len(frames),count)
    assert case_path(ART / "effects" / "ritual-cels.js", allow_archive=True).is_file()
    hashes = Counter(d for _, d in members)
    assert not [(n, d) for n, d in members if hashes[d] > 1], "Unexpected identical runtime artwork"
    for doc in ("index.html", "styles.css", "manifest.webmanifest"):
        text = (PUBLIC / doc).read_text(encoding="utf-8")
        for name in re.findall(r'["\'](?:\./)?(assets/[^"\'?#)]+)', text):
            assert case_path(PUBLIC / name).is_file(), (doc, name)
    print(f"Verified {len(members)} unique, decodable live or archived paintings; static asset URLs passed.")


if __name__ == "__main__":
    main()
