#!/usr/bin/env python3
"""Build game portraits, path banners, scene assets, and the selected game icon."""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps


ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "artwork" / "source"
LEGACY_ASSET_DIR = ROOT / "artwork" / "archive" / "legacy-public" / "assets"
REFRESH_DIR = SOURCE_DIR / "visual-refresh"
PORTRAIT_SOURCE_DIR = REFRESH_DIR / "characters"
PORTRAIT_DIR = ROOT / "public" / "assets" / "cultivators"
PATH_CARD_SOURCE_DIR = ROOT / "artwork" / "source"
LEGACY_ASSET_DIR = ROOT / "artwork" / "archive" / "legacy-public" / "assets" / "path-cards"
PATH_CARD_DIR = LEGACY_ASSET_DIR / "paths"
PATH_BANNER_SOURCE_DIR = REFRESH_DIR / "path-banners"
PATH_BANNER_DIR = LEGACY_ASSET_DIR / "paths"
UI_SOURCE_DIR = REFRESH_DIR / "ui"
UI_ASSET_DIR = ROOT / "public" / "assets" / "ui"
LEGACY_UI_ASSET_DIR = LEGACY_ASSET_DIR / "ui"
MAIN_GAME_SOURCE_DIR = ROOT / "art-style"
MARKET_PLAQUE_SOURCE_DIR = SOURCE_DIR / "main-game"
MARKET_PLAQUE_DIR = ROOT / "public" / "assets" / "rework" / "world"
MARKET_PLAQUE_SOURCE_SIZE = (887, 1774)
MARKET_PLAQUE_OUTPUT_SIZE = (316, 800)
HUD_SOURCE_DIR = UI_SOURCE_DIR / "hud"
PREVIEW_DIR = ROOT / "artwork" / "previews"
PATH_CARDS = ("orthodox-card", "demonic-card", "unorthodox-card")
PATH_BANNERS = ("orthodox-banner", "demonic-banner", "unorthodox-banner")
UI_ASSETS = {
    "cultivation-scene": ((1672, 941), (1440, 810)),
}
MAIN_GAME_ASSETS = {
    "main-world": ("exec-288e8c1c-25dd-44f1-bb02-8425c8dd6532.png", (1672, 941), (1440, 810)),
    "world-plaque": ("empty_plaque.png", (765, 2057), (384, 1032)),
}
HUD_ASSETS = {
    "main-top-hud": ("main-top-hud.png", "bar"),
    "main-bottom-hud": ("main-bottom-hud.png", "bar"),
    "cultivate-icon": ("cultivate-icon.png", "icon"),
    "spirit-stone-icon": ("spirit-stone-icon.png", "icon"),
}
VARIANTS = (
    ("orthodox-male", "Orthodox · Male"),
    ("demonic-male", "Demonic · Male"),
    ("unorthodox-male", "Unorthodox · Male"),
    ("orthodox-female", "Orthodox · Female"),
    ("demonic-female", "Demonic · Female"),
    ("unorthodox-female", "Unorthodox · Female"),
)


def font(size: int) -> ImageFont.ImageFont:
    try:
        return ImageFont.truetype("arial.ttf", size)
    except OSError:
        return ImageFont.load_default()


def export_portraits() -> list[tuple[str, Image.Image]]:
    PORTRAIT_DIR.mkdir(parents=True, exist_ok=True)
    images: list[tuple[str, Image.Image]] = []
    for stem, _ in VARIANTS:
        source_path = PORTRAIT_SOURCE_DIR / f"{stem}.png"
        if not source_path.is_file():
            raise FileNotFoundError(f"Missing generated source image: {source_path}")
        with Image.open(source_path) as opened:
            source = opened.convert("RGBA")
        if source.size != (1024, 1536):
            raise ValueError(f"{source_path.name} must be 1024x1536; got {source.size}")
        if source.getchannel("A").getextrema()[0] != 0:
            raise ValueError(f"{source_path.name} must retain transparent background")

        portrait = source
        portrait.save(PORTRAIT_DIR / f"{stem}.webp", "WEBP", quality=95, method=4, exact=True)
        images.append((stem, portrait))
    return images


def export_path_cards() -> None:
    PATH_CARD_DIR.mkdir(parents=True, exist_ok=True)
    for stem in PATH_CARDS:
        source_path = PATH_CARD_SOURCE_DIR / f"{stem}.png"
        if not source_path.is_file():
            raise FileNotFoundError(f"Missing path card source image: {source_path}")
        with Image.open(source_path) as opened:
            if opened.size != (1536, 1024):
                raise ValueError(f"{source_path.name} must be 1536x1024; got {opened.size}")
            card = opened.convert("RGB")
        optimized = card.resize((768, 512), Image.Resampling.LANCZOS)
        optimized.save(PATH_CARD_DIR / f"{stem}.webp", "WEBP", quality=86, method=6)


def export_path_banners() -> None:
    PATH_BANNER_DIR.mkdir(parents=True, exist_ok=True)
    for stem in PATH_BANNERS:
        source_path = PATH_BANNER_SOURCE_DIR / f"{stem}.png"
        if not source_path.is_file():
            raise FileNotFoundError(f"Missing path banner source image: {source_path}")
        with Image.open(source_path) as opened:
            if opened.size != (1024, 1536):
                raise ValueError(f"{source_path.name} must be 1024x1536; got {opened.size}")
            banner = opened.convert("RGBA")
        alpha = banner.getchannel("A")
        if alpha.getextrema()[0] != 0 or alpha.getextrema()[1] < 200:
            raise ValueError(f"{source_path.name} must contain a visible banner and transparent exterior")
        optimized = banner.resize((512, 768), Image.Resampling.LANCZOS)
        optimized.save(PATH_BANNER_DIR / f"{stem}.webp", "WEBP", lossless=True, method=6, exact=True)


def export_ui_assets() -> None:
    LEGACY_UI_ASSET_DIR.mkdir(parents=True, exist_ok=True)
    for stem, (source_size, output_size) in UI_ASSETS.items():
        source_path = UI_SOURCE_DIR / f"{stem}.png"
        if not source_path.is_file():
            raise FileNotFoundError(f"Missing generated UI asset: {source_path}")
        with Image.open(source_path) as opened:
            if opened.size != source_size:
                raise ValueError(f"{source_path.name} must be {source_size[0]}x{source_size[1]}; got {opened.size}")
            asset = opened.convert("RGBA")
        if stem != "cultivation-scene":
            alpha = asset.getchannel("A")
            if alpha.getextrema()[0] != 0 or alpha.getextrema()[1] < 200:
                raise ValueError(f"{source_path.name} must contain visible art and transparent exterior")
        optimized = asset.resize(output_size, Image.Resampling.LANCZOS)
        optimized.save(LEGACY_UI_ASSET_DIR / f"{stem}.webp", "WEBP", quality=88, method=6)


def export_main_game_assets() -> None:
    LEGACY_UI_ASSET_DIR.mkdir(parents=True, exist_ok=True)
    for stem, (filename, expected_size, output_size) in MAIN_GAME_ASSETS.items():
        source_path = MAIN_GAME_SOURCE_DIR / filename
        if not source_path.is_file():
            raise FileNotFoundError(f"Missing main-game source image: {source_path}")
        with Image.open(source_path) as opened:
            if opened.size != expected_size:
                raise ValueError(f"{source_path.name} must be {expected_size[0]}x{expected_size[1]}; got {opened.size}")
            asset = opened.convert("RGBA" if "A" in opened.getbands() else "RGB")
        if stem == "world-plaque":
            alpha = asset.getchannel("A")
            if alpha.getextrema()[0] != 0 or alpha.getextrema()[1] < 200:
                raise ValueError(f"{source_path.name} must keep its transparent exterior")
        optimized = asset.resize(output_size, Image.Resampling.LANCZOS)
        output_path = LEGACY_UI_ASSET_DIR / f"{stem}.webp"
        if stem == "world-plaque":
            optimized.save(output_path, "WEBP", lossless=True, method=6, exact=True)
        else:
            optimized.save(output_path, "WEBP", quality=90, method=6)
    export_generated_hud_assets()
    export_market_plaque()


def export_market_plaque() -> None:
    source_path = MARKET_PLAQUE_SOURCE_DIR / "market-plaque.png"
    if not source_path.is_file():
        raise FileNotFoundError(f"Missing Market plaque source image: {source_path}")
    with Image.open(source_path) as opened:
        if opened.size != MARKET_PLAQUE_SOURCE_SIZE:
            raise ValueError(f"{source_path.name} must be {MARKET_PLAQUE_SOURCE_SIZE[0]}x{MARKET_PLAQUE_SOURCE_SIZE[1]}; got {opened.size}")
        asset = opened.convert("RGBA")
    alpha = asset.getchannel("A")
    if alpha.getextrema()[0] != 0 or alpha.getextrema()[1] < 200:
        raise ValueError(f"{source_path.name} must contain a visible plaque on a transparent exterior")
    visible = alpha.point(lambda value: 255 if value > 4 else 0)
    bounds = visible.getbbox()
    if bounds is None:
        raise ValueError(f"{source_path.name} contains no visible plaque")
    plaque = asset.crop(bounds)
    width, height = MARKET_PLAQUE_OUTPUT_SIZE
    inset = 5
    plaque = ImageOps.contain(plaque, (width - inset * 2, height - inset * 2), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", MARKET_PLAQUE_OUTPUT_SIZE, (0, 0, 0, 0))
    canvas.alpha_composite(plaque, ((width - plaque.width) // 2, (height - plaque.height) // 2))
    MARKET_PLAQUE_DIR.mkdir(parents=True, exist_ok=True)
    canvas.save(MARKET_PLAQUE_DIR / "market-plaque.webp", "WEBP", lossless=True, method=6, exact=True)


def crop_visible_alpha(image: Image.Image, padding: int) -> Image.Image:
    alpha = image.getchannel("A")
    visible = alpha.point(lambda value: 255 if value > 12 else 0)
    bounds = visible.getbbox()
    if bounds is None:
        raise ValueError("Generated HUD art has no visible pixels")
    left = max(0, bounds[0] - padding)
    top = max(0, bounds[1] - padding)
    right = min(image.width, bounds[2] + padding)
    bottom = min(image.height, bounds[3] + padding)
    return image.crop((left, top, right, bottom))


def export_generated_hud_assets() -> None:
    UI_ASSET_DIR.mkdir(parents=True, exist_ok=True)
    for stem, (filename, kind) in HUD_ASSETS.items():
        source_path = HUD_SOURCE_DIR / filename
        if not source_path.is_file():
            raise FileNotFoundError(f"Missing generated HUD source image: {source_path}")
        with Image.open(source_path) as opened:
            if "A" not in opened.getbands():
                raise ValueError(f"{source_path.name} must contain transparency")
            source = opened.convert("RGBA")
        padding = round(max(source.size) * (0.008 if kind == "bar" else 0.035))
        cropped = crop_visible_alpha(source, padding)
        if kind == "bar":
            target_width = min(2000, cropped.width)
            target_height = max(1, round(cropped.height * target_width / cropped.width))
            output = cropped.resize((target_width, target_height), Image.Resampling.LANCZOS)
        else:
            output = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
            fitted = cropped.copy()
            fitted.thumbnail((432, 432), Image.Resampling.LANCZOS)
            output.alpha_composite(fitted, ((512 - fitted.width) // 2, (512 - fitted.height) // 2))
        destination = UI_ASSET_DIR if kind == "bar" else LEGACY_UI_ASSET_DIR
        destination.mkdir(parents=True, exist_ok=True)
        output.save(destination / f"{stem}.webp", "WEBP", lossless=True, method=6, exact=True)


def build_contact_sheet(images: list[tuple[str, Image.Image]]) -> None:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    cell_width, cell_height, gap, margin = 320, 418, 18, 20
    sheet = Image.new(
        "RGB",
        (margin * 2 + cell_width * 3 + gap * 2, margin * 2 + cell_height * 2 + gap),
        "#e9eeec",
    )
    draw = ImageDraw.Draw(sheet)
    label_font = font(15)
    for index, (stem, portrait) in enumerate(images):
        row, column = divmod(index, 3)
        x = margin + column * (cell_width + gap)
        y = margin + row * (cell_height + gap)
        draw.rounded_rectangle((x, y, x + cell_width, y + cell_height), radius=5, fill="#f9fbfa", outline="#aeb7b3", width=1)
        draw.text((x + 13, y + 10), dict(VARIANTS)[stem], fill="#343a38", font=label_font)
        preview = portrait.copy()
        preview.thumbnail((cell_width - 36, cell_height - 52), Image.Resampling.LANCZOS)
        sheet.paste(preview, (x + (cell_width - preview.width) // 2, y + 42), preview)
    sheet.save(PREVIEW_DIR / "cultivator-family.png", optimize=True)


def build_favicon() -> None:
    source_path = ROOT / "tmpcmcq81qu.png"
    if not source_path.is_file():
        raise FileNotFoundError(f"Missing user-selected game icon: {source_path}")
    with Image.open(source_path) as opened:
        image = ImageOps.fit(opened.convert("RGBA"), (512, 512), method=Image.Resampling.LANCZOS)
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    icon_dir = UI_ASSET_DIR
    icon_dir.mkdir(parents=True, exist_ok=True)
    image.resize((180, 180), Image.Resampling.LANCZOS).save(icon_dir / "game-icon-180.png", optimize=True)
    image.resize((128, 128), Image.Resampling.LANCZOS).save(PREVIEW_DIR / "favicon-preview.png", optimize=True)
    image.save(ROOT / "public" / "favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])


def main() -> None:
    if sys.argv[1:] == ["--portraits-only"]:
        images = export_portraits()
        build_contact_sheet(images)
        print(f"Exported {len(images)} full-resolution transparent cultivator portraits.")
        print("Built artwork/previews/cultivator-family.png.")
        return
    if sys.argv[1:] == ["--path-cards-only"]:
        export_path_cards()
        print(f"Exported {len(PATH_CARDS)} path card backgrounds.")
        return
    if sys.argv[1:] == ["--path-banners-only"]:
        export_path_banners()
        print(f"Exported {len(PATH_BANNERS)} vertical path banners.")
        return
    if sys.argv[1:] == ["--ui-assets-only"]:
        export_ui_assets()
        print(f"Exported {len(UI_ASSETS)} game scene assets.")
        return
    if sys.argv[1:] == ["--main-game-only"]:
        export_main_game_assets()
        print(f"Exported {len(MAIN_GAME_ASSETS) + len(HUD_ASSETS) + 1} main-game and HUD assets, including the Market plaque.")
        return
    if sys.argv[1:] == ["--market-plaque-only"]:
        export_market_plaque()
        print("Exported the transparent Market plaque sprite.")
        return
    if sys.argv[1:]:
        raise SystemExit("usage: build_art.py [--portraits-only | --path-cards-only | --path-banners-only | --ui-assets-only | --main-game-only | --market-plaque-only]")

    images = export_portraits()
    export_path_cards()
    export_path_banners()
    export_ui_assets()
    build_contact_sheet(images)
    build_favicon()
    print(f"Exported {len(images)} transparent cultivator portraits.")
    print(f"Exported {len(PATH_CARDS)} path card backgrounds.")
    print(f"Exported {len(PATH_BANNERS)} vertical path banners.")
    print(f"Exported {len(UI_ASSETS)} scene UI assets.")
    print("Built artwork/previews/cultivator-family.png, public/favicon.ico, and the iOS game icon.")


if __name__ == "__main__":
    main()
