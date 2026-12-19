# Legacy spiritual-root VFX sources

This folder retains the earlier root-seal atlas and generated roll-animation cels for reference. The current game no longer loads or builds those animation sheets. Its reroll sequence is drawn from scratch with Canvas 2D paths, gradients, speed-line fans, halftone dots, and tapered ink currents in `public/root-ink-vfx.js`.

`npm run build:root-art` now reads `artwork/source/spiritual-roots/root-emblem-atlas-r1.png` and exports only the six root seals to `public/assets/roots/` as 512 px showcase, 192 px icon, and 64 px chip variants. It does not create animation images or sprites. Breakthrough art uses its separate renderer.
