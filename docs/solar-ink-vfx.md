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

## Verification

```sh
npm run check
node --test scripts/test-cultivation.cjs scripts/test-divine-ink.mjs
```

Verify changing frame cadence in a real browser, not just the number of
requestAnimationFrame callbacks. Hardware, display, composition and viewport
affect delivered frame rate; no fixed FPS is assumed.

## Archived raster art

The earlier WebP sheets and stills remain in `public/assets/solar-ink/` as
original project art, not active dependencies. For their alpha, unique-frame,
60-exposure timing and loop seam audit, run `python scripts/test-solar-art.py`
with Pillow installed.
