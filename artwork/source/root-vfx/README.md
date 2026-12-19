# Legacy spiritual-root VFX sources

This folder retains the earlier root-seal atlas and generated roll-animation cels for reference. The current game does not load or build those sheets. Its Spiritual Roots screen uses the separate Gemini pack under `gemini/root-reroll-animation/`, mirrored to `public/assets/root-reroll/`. `public/root-ink-vfx.js` composites the two black-keyed VFX overlays; the root artworks remain separate transparent WebP images so the revealed seals stay fully opaque.

`npm run build:root-art` reads `artwork/source/spiritual-roots/root-emblem-atlas-r1.png` and exports the earlier six root seals to `artwork/archive/legacy-public/assets/roots/` as 512 px showcase, 192 px icon, and 64 px chip variants. It does not create animation images or sprites. Breakthrough art uses its separate renderer.
