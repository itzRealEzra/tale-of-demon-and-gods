"""Build the six spiritual-root seals and the layered roll sprite atlas."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageOps


PROJECT = Path(__file__).resolve().parents[1]
SOURCE = PROJECT / "artwork" / "source" / "root-vfx"
ROOT_SOURCE = PROJECT / "artwork" / "source" / "spiritual-roots"
ROOT_OUTPUT = PROJECT / "public" / "assets" / "roots"
VFX_OUTPUT = PROJECT / "public" / "assets" / "root-vfx"
ROOTS = ("cloud", "flame", "frost", "mountain", "heaven", "star")
FRAME_SIZE = 512
ROOT_SIZES = {"showcase": 512, "icon": 192, "chip": 64}
SPRITES = {
    "qi-orb-sheet": ("qi-pearl-frames-4x4.png", False),
    "ink-wash-sheet": ("ink-wash-frames-4x4.png", True),
    "radiance-sheet": ("radiance-frames-4x4.png", False),
}


def centered_frame(frame: Image.Image) -> Image.Image:
    frame = frame.convert("RGBA")
    alpha = frame.getchannel("A")
    alpha = alpha.point(lambda value: 0 if value < 7 else value)
    frame.putalpha(alpha)
    visible = alpha.point(lambda value: 255 if value > 20 else 0).getbbox()
    if visible is None:
        raise ValueError("A generated animation cel contains no visible pixels")

    center_x = (visible[0] + visible[2]) / 2
    center_y = (visible[1] + visible[3]) / 2
    dx = round(frame.width / 2 - center_x)
    dy = round(frame.height / 2 - center_y)
    dx = max(-frame.width // 12, min(frame.width // 12, dx))
    dy = max(-frame.height // 12, min(frame.height // 12, dy))
    registered = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    registered.alpha_composite(frame, (dx, dy))
    return registered


def remove_neon_fringe(frame: Image.Image) -> Image.Image:
    """Neutralize green keying spill in the monochrome ink wash cels."""
    rgba = frame.convert("RGBA")
    alpha = rgba.getchannel("A")
    gray = ImageOps.grayscale(rgba)
    neutral = ImageOps.colorize(gray, black="#29312f", white="#f1f3ea").convert("RGBA")
    neutral.putalpha(alpha)
    return neutral


def frame_sheet(path: Path, monochrome: bool) -> Image.Image:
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
            frame = centered_frame(source.crop((left, top, right, bottom)))
            if monochrome:
                frame = remove_neon_fringe(frame)
            frame = ImageOps.fit(frame, (FRAME_SIZE, FRAME_SIZE), method=Image.Resampling.LANCZOS)
            sheet.alpha_composite(frame, (column * FRAME_SIZE, row * FRAME_SIZE))
    return sheet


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


def build_sheets() -> None:
    VFX_OUTPUT.mkdir(parents=True, exist_ok=True)
    for output, (filename, monochrome) in SPRITES.items():
        sheet = frame_sheet(SOURCE / filename, monochrome)
        sheet.save(VFX_OUTPUT / f"{output}.webp", quality=95, method=4, exact=True)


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
    build_sheets()
    build_preview()


if __name__ == "__main__":
    build()
