"""Build the six spiritual-root seals and their showcase, icon, and chip variants."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageOps


PROJECT = Path(__file__).resolve().parents[1]
ROOT_SOURCE = PROJECT / "artwork" / "source" / "spiritual-roots"
ROOT_OUTPUT = PROJECT / "artwork" / "archive" / "legacy-public" / "assets" / "roots"
ROOTS = ("cloud", "flame", "frost", "mountain", "heaven", "star")
ROOT_SIZES = {"showcase": 512, "icon": 192, "chip": 64}


def root_crop(source: Image.Image, bounds: tuple[int, int, int, int]) -> Image.Image:
    emblem = source.crop(bounds).convert("RGBA")
    alpha = emblem.getchannel("A")
    visible = alpha.point(lambda value: 255 if value > 18 else 0).getbbox()
    if visible is None:
        raise ValueError("A generated root seal contains no visible pixels")
    emblem = emblem.crop(visible)
    canvas = Image.new("RGBA", (ROOT_SIZES["showcase"],) * 2, (0, 0, 0, 0))
    fitted = ImageOps.contain(emblem, (448, 448), method=Image.Resampling.LANCZOS)
    canvas.alpha_composite(fitted, ((canvas.width - fitted.width) // 2, (canvas.height - fitted.height) // 2))
    return canvas


def write_root(stem: str, source: Image.Image) -> None:
    ROOT_OUTPUT.mkdir(parents=True, exist_ok=True)
    ROOT_SOURCE.mkdir(parents=True, exist_ok=True)
    source.save(ROOT_SOURCE / f"{stem}-emblem-rebuild.png", compress_level=3)
    for variant, size in ROOT_SIZES.items():
        asset = source.resize((size, size), Image.Resampling.LANCZOS)
        asset.save(ROOT_OUTPUT / f"{stem}-{variant}.webp", lossless=True, method=6, exact=True)


def build_emblems() -> None:
    atlas_path = ROOT_SOURCE / "root-emblem-atlas-r1.png"
    atlas = Image.open(atlas_path).convert("RGBA")
    if atlas.width % 3 or atlas.height % 2:
        raise ValueError(f"Root seal atlas must be a 3 x 2 grid: {atlas.size}")
    for index, stem in enumerate(ROOTS):
        row, column = divmod(index, 3)
        bounds = (
            round(atlas.width * column / 3),
            round(atlas.height * row / 2),
            round(atlas.width * (column + 1) / 3),
            round(atlas.height * (row + 1) / 2),
        )
        write_root(stem, root_crop(atlas, bounds))


def build_preview() -> None:
    preview = Image.new("RGBA", (6 * 224, 224), (244, 247, 245, 255))
    draw = ImageDraw.Draw(preview)
    for index, stem in enumerate(ROOTS):
        icon = Image.open(ROOT_OUTPUT / f"{stem}-icon.webp").convert("RGBA")
        icon.thumbnail((184, 184), Image.Resampling.LANCZOS)
        x = index * 224 + (224 - icon.width) // 2
        y = (224 - icon.height) // 2
        preview.alpha_composite(icon, (x, y))
        draw.rectangle((index * 224, 0, index * 224 + 1, 223), fill=(205, 213, 209, 255))
    preview.convert("RGB").save(PROJECT / "artwork" / "previews" / "spiritual-root-family-generated.jpg", quality=94)


def build() -> None:
    (PROJECT / "artwork" / "previews").mkdir(parents=True, exist_ok=True)
    build_emblems()
    build_preview()


if __name__ == "__main__":
    build()
