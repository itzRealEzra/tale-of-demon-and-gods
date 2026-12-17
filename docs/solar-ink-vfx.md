# Solar ink VFX

Runtime assets live in `public/assets/solar-ink/`. They are transparent WebP
atlases, not videos or opaque plates. `public/root-ritual.js` is the grid
manifest and presentation clock; there is no progression or RNG code in it.

- **Root:** four painted scores with a fixed center. Ordinary can be Cloud,
  Flame or Frost; only their pigment treatment differs. Epic, Heavenly and
  Mythic have their own drawings. The emblem fades up in place.
- **Breakthrough:** silver Mortal qi gathers at the lower abdomen. The first
  successful major releases a translucent green-and-solar-gold front after
  the charge; a minor transition is shorter, and failure does not play the
  successful burst. The next major uses a green-to-bronze score.
- **Dantian:** 120 exposures in a two-second closed loop. The neutral gray
  and green versions each include a matching single-cell image used for
  reduced motion and while the animation decodes. The Meditation sprite is
  never animated. Its six measured anchors are in `public/app.js`.
- **Playback:** output cells are sampled on a 60-per-second scene clock.
  Adjacent cels blend by elapsed real time on `requestAnimationFrame`.
  Actual presentation depends on the browser and device. Transparent art is
  centered once; there is no animated canvas transform or full-frame wash.

## Verification

```sh
npm run check
node --test scripts/test-cultivation.cjs scripts/test-divine-ink.mjs
python scripts/test-solar-art.py
```

The last command needs Pillow (see `requirements-art.txt`). It checks each
shipped cell, including alpha gutters, transparent unused tiles, distinct
optical frames and the loop-to-still registration. It does not benchmark
hardware frame rate.
