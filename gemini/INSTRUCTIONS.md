# Gemini Assets & Animation Instructions

This folder stores generated visual assets, VFX modules, and integration manifests created with Gemini for **Tale of Demon and Gods** (`https://itzrealezra.github.io/tale-of-demon-and-gods/`).

## Directory Layout

- `manifest.json` — Machine-readable inventory of modules, timeline phases, asset paths, dimensions, compositing modes, and Spiritual Root pool metadata.
- `INSTRUCTIONS.md` — Integration and maintenance guidelines (this file).
- `root-reroll-animation/` — Root Reroll VFX pack (9 active assets, standalone preview, and relative-path integration template).

## Integrating the Root Reroll Animation

1. Read `manifest.json` first to verify active asset paths, exact dimensions, and compositing modes.
2. Preview the animation directly by opening `root-reroll-animation/reroll_vfx_studio.html` in a browser (all 9 assets are inlined as data URIs).
3. For live game integration, use `root-reroll-animation/root-reroll-vfx.html` as your reference implementation—it loads external files from `./assets/roots/*.webp` and `./assets/vfx/*.jpg`.
4. Hook the game's `Spiritual Roots` flow to the animation timeline (`2.85s` total):
   - **Action buttons:** `Roll Root` transitions into `Reroll Root` and `Keep Root`.
   - **During roll:** Disable/dim action buttons and show `Gathering qi...` on the plaque.
   - **Skip toggle:** Respect the existing `Skip roll animation` setting by jumping directly to the reveal state.
   - **Roll counter & history:** Increment the live roll counter and append each result to Roll History.

## Rendering & Asset Rules (Do Not Violate)

- **Spirit Root opacity must be 100% (`1.0`).** All 6 Spirit Root files in `assets/roots/` are transparent RGBA WebP images. Draw them with normal `source-over` compositing and a subtle drop shadow—never switch them back to `screen` blending, or dark details will wash out against the backlit sanctuary.
- **Keep VFX sprite corners pure black `(0, 0, 0)`.** Both `cloud_vortex.jpg` and `ink_burst.jpg` are black-level crushed and radially feathered so `screen` blending produces zero visible rectangular "smoke square" edges. If regenerating or replacing these sprites, repeat black-level crushing and radial edge feathering before committing.
- **Do not re-add the mountain layer.** `gold_mountains` was explicitly removed from the roll animation by design.
- **Verify placeholder root metadata.** Only *Azure Cloud Root* and *Frost Moon Root* have been rolled live to confirm exact rarity/element/quote text. The remaining four roots carry verified names and shared-pool odds, with placeholder rarity/element/quote text noted in `manifest.json`.

## Adding Future Modules

When adding a new Gemini-generated feature or VFX module:
1. Create a kebab-case subfolder inside `gemini/` (e.g., `gemini/breakthrough-animation/`).
2. Store external assets under `assets/` inside that module folder and register every file in `gemini/manifest.json`.
3. Update the repository root `GEMINI.md` directory map and key constraints if the new module introduces shared conventions.
