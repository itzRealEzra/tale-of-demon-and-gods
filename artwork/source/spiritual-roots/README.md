# Spiritual root illustrations

These are original illustrations authored for this project. `build.py` draws the original artwork and exports transparent WebP files to `artwork/archive/legacy-public/assets/roots/`. Run `python artwork/source/spiritual-roots/build.py` from the project root with Pillow installed.

Each stem exports the same illustration at three sizes. Showcase art is 384 × 384, result icons are 128 × 128, and HUD chips are 48 × 48. All artworks use a centered pivot, a transparent margin, and the same set of fine orbital and particle details.

| Root | Asset stem | Motif and palette |
| --- | --- | --- |
| Azure Cloud Root | `cloud` | Curling cloud in slate blue and cyan |
| Vermilion Flame Root | `flame` | Embers and flame in vermilion and coral |
| Frost Moon Root | `frost` | Ice crystal cluster in indigo and pale blue |
| Golden Mountain Root | `mountain` | Layered summit in bronze and ivory |
| Fivefold Heaven Root | `heaven` | Five petal seal in jade and mineral tones |
| Primordial Star Root | `star` | Cut star in ink violet and lavender |

Append `-showcase.webp`, `-icon.webp`, or `-chip.webp` to each stem. The generator also writes the family contact sheet to `artwork/previews/spiritual-root-family.png`.
