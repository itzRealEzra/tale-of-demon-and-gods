# Spiritual root art

These source sheets and emblem crops were generated for the game's ink-wash Xianxia art direction, using the six images in `art-style` as visual references.

The orb, ink-wash, and radiance sheets each contain 16 transparent frames in a 4 × 4 grid, read left to right and top to bottom. The roll plays them in that order before fading in the rolled root emblem.

`root-emblems-cloud-flame-frost-mountain.png` contains four transparent emblems in a 2 × 2 grid. `root-emblems-heaven-star.png` contains two square emblems side by side. The build script extracts each image, pads it to a square, and exports the existing `showcase`, `icon`, and `chip` WebP slots.

Run `npm run build:root-art` to rebuild the emblems and the optimized runtime sheets in `public/assets/root-vfx/`.
