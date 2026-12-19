# Tale of Demon and Gods

An ink-wash Xianxia cultivation game. The current playable slice opens with the welcome panel, continues through character creation and path choice, then lets the player roll spiritual roots one at a time. Rerolls are free until one is kept for the current session.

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

## Earlier art builds

The following tools rebuild archived source families, not the current gameplay paintings. Run `python -m pip install -r requirements-art.txt` before `npm run build:art` to rebuild the character, path, and shared UI assets. Run `npm run build:root-art` to export the detailed spiritual-root emblems as showcase, icon, and chip variants. Root-reroll effects are drawn directly with Canvas 2D in `public/root-ink-vfx.js`; they use no image or sprite-sheet assets.

Run `npm run build:market-plaque` to rebuild the Valley Market plaque from `artwork/source/main-game/market-plaque.png`.

## Spiritual-root pool

All three paths use one shared weighted pool: Azure Cloud 40%, Vermilion Flame 30%, Frost Moon 18%, Golden Mountain 9%, Fivefold Heaven 2.5%, and Primordial Star 0.5%. Rerolls remain free and unlimited until a root is kept.
