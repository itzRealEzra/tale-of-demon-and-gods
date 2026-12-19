# Root Reroll Animation

Ink-wash and backlit Chinese shadow-puppetry VFX for the **Spiritual Roots** reroll flow in *Tale of Demon and Gods*.

## Files

- `reroll_vfx_studio.html` — Self-contained interactive preview with all 9 assets inlined (no server required).
- `root-reroll-vfx.html` — Integration template referencing local files under `./assets/`.
- `assets/roots/*.webp` — 6 transparent RGBA WebP Spirit Root artworks (`420×420`), rendered via `source-over` at 100% opacity.
- `assets/vfx/sanctuary_stage.jpg` — 16:9 backlit sanctuary background (`960×540`).
- `assets/vfx/cloud_vortex.jpg` — Twin counter-rotating cloud-scroll vortex sprite (`600×600`), black-level crushed + radially feathered.
- `assets/vfx/ink_burst.jpg` — Dual staggered ink-burst shockwave sprite (`600×600`), black-level crushed + radially feathered.

## Controls (in preview studio)

- **Space** — Trigger roll / reroll
- **1–6** — Switch displayed Spirit Root directly
- **M** — Mute / unmute pentatonic audio
- **Skip roll animation** — Jumps directly to the reveal state

## Live-game integration

Run `npm run build:root-reroll-assets` to validate the six transparent root artworks and three VFX images, then mirror them into `public/assets/root-reroll/`. The live game uses its existing roll pool, one-at-a-time input lock, history, Keep Root action, and skip setting; `public/root-ink-vfx.js` animates the cloud vortex and ink burst at 24 fps over 2.85 seconds. The 16:9 sanctuary stays contained behind the seal, root art uses its transparent alpha normally, and only the two VFX overlays use `screen`. Keep the overlay corners pure black and leave the removed mountain VFX layer out.
