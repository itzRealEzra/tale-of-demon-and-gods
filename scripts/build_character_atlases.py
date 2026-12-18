"""Build front-facing standing and meditation cutouts from generated atlases."""

from pathlib import Path

from PIL import Image, ImageOps


PROJECT = Path(__file__).resolve().parents[1]
SOURCE = PROJECT / "artwork" / "source" / "character-variants"
STANDING_OUTPUT = PROJECT / "public" / "assets" / "cultivators"
SEATED_OUTPUT = PROJECT / "public" / "assets" / "rework" / "characters"
PATHS = ("orthodox", "demonic", "unorthodox")
CELL_COLUMNS = 3
CELL_ROWS = 2
ATLAS_FILES = {
    "standing": "character-front-standing-r2.png",
    "seated": "character-front-seated-r2.png",
    "female_standing": "female-standing-front-r2.png",
    "female_seated": "female-seated-front-r2.png",
}
STANDING_SIZE = (1024, 1536)
SEATED_SIZE = (576, 648)


def open_atlas(name: str, rows: int = CELL_ROWS) -> Image.Image:
    image = Image.open(SOURCE / ATLAS_FILES[name]).convert("RGBA")
    if image.width % CELL_COLUMNS or image.height % rows:
        raise ValueError(f"{name} atlas is not an exact 3 x {rows} grid: {image.size}")
    return image


def extract_cell(
    atlas: Image.Image,
    column: int,
    row: int,
    rows: int = CELL_ROWS,
) -> Image.Image:
    cell_width = atlas.width // CELL_COLUMNS
    cell_height = atlas.height // rows
    bounds = (
        column * cell_width,
        row * cell_height,
        (column + 1) * cell_width,
        (row + 1) * cell_height,
    )
    cell = atlas.crop(bounds)
    # Generated contact sheets can leave faint background alpha at the outer edge.
    if cell.width > 24 and cell.height > 24:
        cell = cell.crop((8, 8, cell.width - 8, cell.height - 8))
    alpha = cell.getchannel("A").point(lambda value: 0 if value < 16 else value)
    cell.putalpha(alpha)
    visible = alpha.point(lambda value: 255 if value > 20 else 0).getbbox()
    if visible is None:
        raise ValueError(f"Empty character sprite at row {row}, column {column}")
    return cell.crop(visible)


def fit_sprite(sprite: Image.Image, size: tuple[int, int], safe: tuple[int, int]) -> Image.Image:
    canvas = Image.new("RGBA", size, (0, 0, 0, 0))
    fitted = ImageOps.contain(sprite, safe, method=Image.Resampling.LANCZOS)
    x = (size[0] - fitted.width) // 2
    y = (size[1] - fitted.height) // 2
    canvas.alpha_composite(fitted, (x, y))
    return canvas


def save_sprite(sprite: Image.Image, output: Path) -> None:
    output.parent.mkdir(parents=True, exist_ok=True)
    sprite.save(output, "WEBP", quality=94, method=4, exact=True)


def build() -> None:
    standing = open_atlas("standing")
    seated = open_atlas("seated")
    female_standing = open_atlas("female_standing", rows=1)
    female_seated = open_atlas("female_seated", rows=1)

    for column, path in enumerate(PATHS):
        male_standing = extract_cell(standing, column, 0)
        male_seated = extract_cell(seated, column, 0)
        female_portrait = extract_cell(female_standing, column, 0, rows=1)
        female_meditation = extract_cell(female_seated, column, 0, rows=1)

        for gender, portrait, meditation in (
            ("male", male_standing, male_seated),
            ("female", female_portrait, female_meditation),
        ):
            save_sprite(
                fit_sprite(portrait, STANDING_SIZE, (920, 1450)),
                STANDING_OUTPUT / f"{path}-{gender}.webp",
            )
            save_sprite(
                fit_sprite(meditation, SEATED_SIZE, (548, 610)),
                SEATED_OUTPUT / f"{path}-{gender}-sit.webp",
            )


if __name__ == "__main__":
    build()
