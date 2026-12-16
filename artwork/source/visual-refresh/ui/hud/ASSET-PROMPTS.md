# Main HUD Asset Provenance

Generated 2026-12-17 with the built-in OpenAI image-generation tool. No external image or licensed pack was used. The existing `public/assets/ui/main-world.webp` and `public/assets/ui/world-plaque.webp` informed the project's ink-wash, charcoal-jade, and muted-copper style.

The PNGs in this folder are the unmodified generated sources. `python scripts/build_art.py --main-game-only` crops transparent padding, preserves alpha, and writes the optimized runtime WebP files to `public/assets/ui/`.

## Prompt set

- `main-top-hud.png`: Wide shallow top HUD frame; dark charcoal-jade lacquer center kept blank for live text; soft mountain-and-cloud ink at the ends; restrained aged-copper edge; transparent outside; no text or icons.
- `main-bottom-hud.png`: Matching wide shallow lower frame; blank center with an integrated circular medallion cradle for the Cultivate control; transparent outside; no text or icons.
- `cultivate-icon.png`: Centered luminous pale-jade Qi pearl wrapped in flowing ink-wash ribbons; calm, legible at small HUD size; transparent outside; no tile, frame, letters, or scenery.
- `spirit-stone-icon.png`: Single polished celadon Spirit Stone shard with a luminous vein and tiny copper carving; compact distinct silhouette; transparent outside; no coin, text, frame, or scenery.
