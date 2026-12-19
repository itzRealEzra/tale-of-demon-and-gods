# Living ink VFX

The Root altar and Inner Hall use transparent Canvas 2D paintings. The three
local drawing modules are loaded on the route to their scene, not on Welcome.
No runtime atlas, video, or remote asset is required to draw these effects.

| Surface | Artist | Registration |
| --- | --- | --- |
| Root reveal | `public/root-ink-vfx.js` | One distinct composition per actual root ID, fixed altar center |
| Breakthrough | `public/breakthrough-solar.js` | Pressure pearl, discharge or failed collapse at the six measured lower-belly anchors |
| Ambient Dantian | `public/dantian-ink-vfx.js` | Smooth 3.2-second closed loop; one painted still for reduced motion |

`public/root-ritual.js` dispatches normalized elapsed time, not discrete sprite
indices. Returning from a hidden tab resumes the visible elapsed time rather
than jumping to a new frame. Character and mat never move. Transparent canvas,
CSS fallback, realm colors and reduced-motion handling are decorative:
progression, resource accounting, RNG and focus remain in the game. A lost
canvas or missing drawing module cannot block a roll or cost extra qi.

## Inner Hall breakthrough cinema

The Hall stages a full ceremony on its existing fixed set. Ambient light and
intertitles on the Hall follow the same normalized clock as the transparent
Dantian-origin painting. Under reduced motion, or if the painter is unavailable,
the actual result is presented without a timed wait. There is no camera,
character or mat transform. Back remains usable.

- Major success: 7.8 seconds; ledger and destination revealed at 78%.
- Minor success: 4.2 seconds; reveal at 75%.
- Failure: 4.8 seconds; reveal at 75%, with no realm change.

The painter reads the actual source and earned destination from the settled
attempt, not a guessed next level. Mortal uses silver-gray, Qi Refinement
leaf green, and Foundation Establishment lapis. Only a successful inter-realm
ascension changes palettes. The Hall's dormant atmospheric elements do not
load a painter or color library on Welcome.

## Static chamber lighting

One small transparent WebP supplies the Hall's baked lighting, not animation
frames. The browser selects one of 18 fixed backdrop grades using the actual
displayed realm and ceremony beat. The image is warmed only on Valley entry
with motion enabled, never on Welcome. If it cannot load, the painted Hall,
real-time Dantian and breakthrough, captions, and game state still work.

The three columns are Mortal, Qi Refinement, and Foundation Establishment;
six rows are gather, pressure, release, settle, failure, and minor release.
Each 144×256 plate has a four-pixel extruded guard against filtering neighboring
tiles. Keep that geometry in sync with the stylesheet when re-baking.
To regenerate, run `python scripts/build-hall-grades.py` with Pillow and WebP.
The exact published bytes were verified with Pillow 12.3.0 and libwebp 1.6.0.
Use `--output path.webp` to compare without overwriting the checked-in art.

## Verification

```sh
npm run check
node --test scripts/test-cultivation.cjs scripts/test-divine-ink.mjs
```

Verify changing frame cadence in a real browser, not just the number of
requestAnimationFrame callbacks. Hardware, display, composition and viewport
affect delivered frame rate; no fixed FPS is assumed.

## Archived raster art

The earlier WebP sheets and stills remain in `artwork/archive/legacy-public/assets/solar-ink/` as
original project art, not active dependencies. For their alpha, unique-frame,
60-exposure timing and loop seam audit, run `python scripts/test-solar-art.py`
with Pillow installed.
