# Tale of Demon and Gods

An ink-wash Xianxia cultivation game. The current playable slice opens with the welcome panel, continues through character creation and path choice, then lets the player roll spiritual roots one at a time. Rerolls are free until one is kept for the current session.

Start with the [project overview](docs/OVERVIEW.md), the entry point for the project’s Obsidian notes on art, gameplay, VFX, QA, and release state.

## Run locally

1. Install Node.js and Python 3.10 or newer.
2. Run `npm install`.
3. Run `npm run dev` and open the local URL Wrangler prints.

Character data lives in browser memory. Reloading starts a new character.

## Publish to the web

Pushing to `main` runs the GitHub Actions workflow in `.github/workflows/pages.yml`. It publishes the static game from `public/` to GitHub Pages. For GitHub Free, the repository must be public. A project site uses `https://<owner>.github.io/tale-of-demon-and-gods/`.

To deploy the same static app to Cloudflare Workers, authenticate with `npx wrangler login` and run `npm run deploy`.

## Current art

The playable journey continues from root selection to the Valley and Inner Hall. [The painted atlas](docs/painted-atlas.md) describes the current raster families, registration rules and art checks.

The seated cultivator breathes more subtly while idle and while cultivating. See [Dantian and character motion](docs/VFX-AND-ANIMATION.md#other-animation-systems).

The Valley uses a new painted mountain map with one Inner Hall marker on the pavilion steps. Sky and mist still pan at different speeds. The red-crowned crane beats its wings and glides left across the painting; when you pan, it moves with the map. Reduced motion keeps the crane still at one point on the map, which can move out of view as you pan. Inside the Hall, an unboxed ink-brush meter shows progress and the actual Qi balance.

Four separate ink streams follow the hand sketch’s tapered curves in front of the cultivator. The upper-left stream bends around the face without breaking, and all four feed the Dantian until the supply runs out. A synchronized intake sound follows the flow. Only major success cracks space, releases an outward shell, and changes the realm. Minor success stays in the same realm; on failure, the Dantian glow fades. See the [breakthrough score](docs/VFX-AND-ANIMATION.md#breakthrough-score).

## Earlier art builds

The following tools rebuild archived source families, not the current gameplay paintings. Install Pillow with `python -m pip install -r requirements-art.txt` before running the Python art commands. Run `npm run build:art` to rebuild character, path, and shared UI source families; `npm run build:root-art` exports the earlier spiritual-root showcase, icon, and chip variants. Run `npm run build:root-reroll-assets` to validate and mirror the Gemini pack in `gemini/root-reroll-animation/` to `public/assets/root-reroll/`. The live root screen keeps the transparent root WebPs fully opaque when revealed, while the black-corner VFX JPEGs are composited with `screen` by `public/root-ink-vfx.js` at 24 fps over the 2.85-second ritual.

Run `npm run build:market-plaque` to rebuild the Valley Market plaque from `artwork/source/main-game/market-plaque.png`.

## Spiritual-root pool

All three paths use one shared weighted pool: Azure Cloud 40%, Vermilion Flame 30%, Frost Moon 18%, Golden Mountain 9%, Fivefold Heaven 2.5%, and Primordial Star 0.5%. Rerolls remain free and unlimited until a root is kept.
