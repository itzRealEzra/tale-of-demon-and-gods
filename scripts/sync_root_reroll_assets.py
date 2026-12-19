"""Validate and copy the Gemini root-reroll pack into the Pages asset tree."""

from __future__ import annotations

import shutil
import sys
from pathlib import Path

from PIL import Image


ROOTS = (
    "azure_cloud.webp",
    "vermilion_flame.webp",
    "frost_moon.webp",
    "golden_mountain.webp",
    "fivefold_heaven.webp",
    "primordial_star.webp",
)
ASSETS = {
    **{f"roots/{name}": ((420, 420), "RGBA", "WEBP", False) for name in ROOTS},
    "vfx/sanctuary_stage.jpg": ((960, 540), "RGB", "JPEG", False),
    "vfx/cloud_vortex.jpg": ((600, 600), "RGB", "JPEG", True),
    "vfx/ink_burst.jpg": ((600, 600), "RGB", "JPEG", True),
}


def validate(source: Path, size: tuple[int, int], mode: str, image_format: str, black_corners: bool) -> None:
    if not source.is_file():
        raise FileNotFoundError(f"Missing source asset: {source}")

    with Image.open(source) as image:
        image.load()
        if image.size != size or image.mode != mode or image.format != image_format:
            raise ValueError(
                f"{source.name}: expected {image_format} {mode} {size}, "
                f"got {image.format} {image.mode} {image.size}"
            )
        if mode == "RGBA":
            alpha = image.getchannel("A")
            corners = (
                alpha.getpixel((0, 0)),
                alpha.getpixel((image.width - 1, 0)),
                alpha.getpixel((0, image.height - 1)),
                alpha.getpixel((image.width - 1, image.height - 1)),
            )
            if any(value != 0 for value in corners):
                raise ValueError(f"{source.name}: root artwork corners must be transparent")
        if black_corners:
            corners = (
                image.getpixel((0, 0)),
                image.getpixel((image.width - 1, 0)),
                image.getpixel((0, image.height - 1)),
                image.getpixel((image.width - 1, image.height - 1)),
            )
            if any(pixel != (0, 0, 0) for pixel in corners):
                raise ValueError(f"{source.name}: screen-blended VFX corners must be pure black")


def build(project: Path) -> int:
    source_root = project / "gemini" / "root-reroll-animation" / "assets"
    output_root = project / "public" / "assets" / "root-reroll"
    copies = []
    for relative, (size, mode, image_format, black_corners) in ASSETS.items():
        source = source_root / relative
        destination = output_root / relative
        validate(source, size, mode, image_format, black_corners)
        copies.append((relative, source, destination))

    for relative, source, destination in copies:
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, destination)
        print(f"Copied {relative}")
    return 0


def main() -> int:
    project = Path(__file__).resolve().parents[1]
    try:
        return build(project)
    except (OSError, ValueError) as error:
        print(f"Root-reroll asset sync failed: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
