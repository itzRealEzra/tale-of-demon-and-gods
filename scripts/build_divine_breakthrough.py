"""Export the 24-cel transparent breakthrough aura atlas as WebP."""

from pathlib import Path

from PIL import Image


PROJECT = Path(__file__).resolve().parents[1]
SOURCE = PROJECT / "artwork" / "source" / "breakthrough-vfx" / "divine-qi-loop-6x4.png"
OUTPUT = PROJECT / "artwork" / "archive" / "legacy-public" / "assets" / "rework" / "effects" / "divine-qi-loop.webp"
COLS, ROWS = 6, 4


def build() -> None:
    sheet = Image.open(SOURCE).convert("RGBA")
    if sheet.width % COLS or sheet.height % ROWS:
        raise ValueError(f"Expected an exact {COLS} x {ROWS} atlas, got {sheet.size}")
    alpha = sheet.getchannel("A")
    # Image generation can leave a faint veil over nominally empty corners.
    # Removing only near-zero alpha prevents a visible rectangle on the Hall.
    sheet.putalpha(alpha.point(lambda value: 0 if value <= 8 else value))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUTPUT, "WEBP", lossless=True, method=6, exact=True)


if __name__ == "__main__":
    build()
