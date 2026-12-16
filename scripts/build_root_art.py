"""Build transparent root emblems and layered reveal sprite sheets."""

from math import sin
from pathlib import Path

from PIL import Image, ImageChops, ImageOps


PROJECT = Path(__file__).resolve().parents[1]
SOURCE = PROJECT / "artwork" / "source" / "root-vfx"
ROOT_OUTPUT = PROJECT / "public" / "assets" / "roots"
VFX_OUTPUT = PROJECT / "public" / "assets" / "root-vfx"
ROOTS = ("cloud", "flame", "frost", "mountain", "heaven", "star")
FRAME_SIZE = 256
ROOT_SIZES = {"showcase": 512, "icon": 160, "chip": 48}


def soften_frame_edges(frame: Image.Image, index: int) -> Image.Image:
    alpha = frame.getchannel("A")
    mask = Image.new("L", frame.size, 0)
    pixels = mask.load()

    for y in range(FRAME_SIZE):
        for x in range(FRAME_SIZE):
            edge = min(x, y, FRAME_SIZE - 1 - x, FRAME_SIZE - 1 - y)
            if edge == 0:
                continue

            wobble = (
                4.0 * sin(x * 0.052 + index * 0.71)
                + 3.0 * sin(y * 0.061 - index * 0.37)
                + 2.0 * sin((x + y) * 0.031 + index * 1.13)
            )
            progress = max(0.0, min(1.0, (edge - 2.0 + wobble) / 34.0))
            softened = progress * progress * (3.0 - 2.0 * progress)
            pixels[x, y] = round(255 * softened)

    frame.putalpha(ImageChops.multiply(alpha, mask))
    return frame


def frame_sheet(path: Path) -> Image.Image:
    source = Image.open(path).convert("RGBA")
    if abs(source.width - source.height) > max(source.size) * 0.035:
        raise ValueError(f"Sprite sheet must be square: {path.name} is {source.size}")
    sheet = Image.new("RGBA", (FRAME_SIZE * 4, FRAME_SIZE * 4), (0, 0, 0, 0))
    for row in range(4):
        for column in range(4):
            left = round(source.width * column / 4)
            top = round(source.height * row / 4)
            right = round(source.width * (column + 1) / 4)
            bottom = round(source.height * (row + 1) / 4)
            frame = source.crop((left, top, right, bottom))
            frame = ImageOps.fit(frame, (FRAME_SIZE, FRAME_SIZE), method=Image.Resampling.LANCZOS)
            frame = soften_frame_edges(frame, row * 4 + column)
            sheet.alpha_composite(frame, (column * FRAME_SIZE, row * FRAME_SIZE))
    return sheet


def root_crop(path: Path, bounds: tuple[int, int, int, int]) -> Image.Image:
    source = Image.open(path).convert("RGBA").crop(bounds)
    alpha = source.getchannel("A")
    bbox = alpha.point(lambda value: 255 if value > 20 else 0).getbbox()
    if bbox is None:
        raise ValueError(f"No painted pixels found in {path.name}")
    source = source.crop(bbox)

    alpha = source.getchannel("A")
    source.putalpha(alpha.point(lambda value: 0 if value < 8 else value))

    emblem = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    fitted = ImageOps.contain(source, (850, 850), method=Image.Resampling.LANCZOS)
    emblem.alpha_composite(fitted, ((1024 - fitted.width) // 2, (1024 - fitted.height) // 2))
    return emblem


def write_root(stem: str, source: Image.Image) -> None:
    ROOT_OUTPUT.mkdir(parents=True, exist_ok=True)
    source.save(SOURCE / f"{stem}-emblem.png", compress_level=3)
    for variant, size in ROOT_SIZES.items():
        asset = source.resize((size, size), Image.Resampling.LANCZOS)
        asset.save(ROOT_OUTPUT / f"{stem}-{variant}.webp", quality=90, method=2)


def build_emblems() -> None:
    four = Image.open(SOURCE / "root-emblems-cloud-flame-frost-mountain.png").convert("RGBA")
    for index, stem in enumerate(ROOTS[:4]):
        row, column = divmod(index, 2)
        left = round(four.width * column / 2)
        top = round(four.height * row / 2)
        right = round(four.width * (column + 1) / 2)
        bottom = round(four.height * (row + 1) / 2)
        write_root(stem, root_crop(SOURCE / "root-emblems-cloud-flame-frost-mountain.png", (left, top, right, bottom)))

    pair_path = SOURCE / "root-emblems-heaven-star.png"
    pair = Image.open(pair_path).convert("RGBA")
    for column, stem in enumerate(ROOTS[4:]):
        bounds = (round(pair.width * column / 2), 0, round(pair.width * (column + 1) / 2), pair.height)
        write_root(stem, root_crop(pair_path, bounds))


def build_sheets() -> None:
    VFX_OUTPUT.mkdir(parents=True, exist_ok=True)
    sources = {
        "qi-orb-sheet": "qi-orb-sheet-generated.png",
        "ink-wash-sheet": "ink-wash-sheet-generated.png",
        "radiance-sheet": "radiance-sheet-generated.png",
    }
    for output, filename in sources.items():
        sheet = frame_sheet(SOURCE / filename)
        sheet.save(VFX_OUTPUT / f"{output}.webp", quality=90, method=2)


def build_preview() -> None:
    preview = Image.new("RGBA", (6 * 224, 224), (244, 247, 245, 255))
    for index, stem in enumerate(ROOTS):
        icon = Image.open(ROOT_OUTPUT / f"{stem}-icon.webp").convert("RGBA")
        icon.thumbnail((188, 188), Image.Resampling.LANCZOS)
        preview.alpha_composite(icon, (index * 224 + 18, 18))
    preview.convert("RGB").save(PROJECT / "artwork" / "previews" / "spiritual-root-family-generated.jpg", quality=92)


def build() -> None:
    (PROJECT / "artwork" / "previews").mkdir(parents=True, exist_ok=True)
    build_emblems()
    build_sheets()
    build_preview()


if __name__ == "__main__":
    build()
