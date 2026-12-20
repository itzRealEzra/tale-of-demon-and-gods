---
title: Verification and release ledger
tags: [tale, qa, release]
---
# Verification and release ledger

[[OVERVIEW]] · [[GAMEPLAY-AND-RUNTIME]] · [[ARTWORK-AND-UI]] · [[VFX-AND-ANIMATION]]

## How to review an update

1. Pin the exact build or diff. Run a baseline using the same identity, portrait camera, viewport, DPR, input mode, RNG fixture and phase used for the candidate. Call a fixture a fixture; do not call emulator results physical iPhone tests.
2. Traverse the real controls: Welcome → Creation → Roll/Reroll → Keep → Valley → Inner Hall → Cultivate → Breakthrough. Check a successful major, a failure, a minor when available, and Back/re-entry mid-effect. The result is awarded once; old graphics never restart. Keyboard focus remains visible and no decorative layer captures taps.
3. For the current score, capture **distant origins while the Dantian is dark, four separate streams crossing the Hall, their direct final pull into the Dantian, and the pearl lighting at absorption**. For major success, capture **crack, separate outward shell, then the new realm color**; also capture a **minor success settling in the same realm** and **failure fading to still**. Match the initial frames for both outcomes at the same wall-clock time. Check that no ink bridge, ring, or sheet connects the streams before absorption. Check that the resting Dantian glow returns when the effect is cleared. Only major success may crack space, release the outward shell, or change the realm color. Minor success settles in the same realm; on failure, the glow fades without any release. Verify that the absorbed ink does not reappear on any branch.

   For Hall VFX polish, apply the Effekseer VFX skill’s staged shape, motion, and timing review to actual Canvas2D game frames. On `hall-major-crack-1` (painter `06b32d`), seeded replays through the real game controls passed for major success, minor success and major failure at 390 × 844 CSS px in iPhone portrait Chromium emulation; a narrow 320 × 740 major replay also passed without clipping. The independent Canvas2D frame review and 66 focused tests passed. Physical iPhone Safari was not tested. No Godot export or Effekseer runtime dependency was added.
4. Inspect full iPhone portrait (390 × 844 CSS px), narrow portrait (320 × 740) and a short viewport with browser bars. Check that effects clear the face/HUD, do not crop at a rectangle, and leave controls inside safe areas. Verify normal and reduced motion. Use 1:1 native crops to look for seams; do not substitute a zoomed art board for a phone-size pass.
5. Run the deterministic regressions from the repository root:

```sh
npm run check
node --test scripts/test-cultivation.cjs scripts/test-hall-graphics.mjs scripts/test-divine-ink.mjs scripts/test-game-audio.mjs scripts/test-welcome-boot.mjs
```

   For keyboard/touch navigation, `node scripts/test-panel-input.mjs` additionally requires Playwright Chromium. Check startup recovery after a missing/slow asset and verify that the first gesture, not preload, unlocks audio. Keep success/failure arithmetic in the cultivation tests and order/geometry/cleanup in the graphics tests.

6. Record: date; build; viewport and device/browser; fixture vs. normal route; checks passed; untested cases; result image/filmstrip or test location. Store proofs outside `public/`. For the Tale workflow use six independent review lanes when the requested models are available; give one integrator ownership of each edited file. A reviewer should score the visible result, not the artist's intentions.

## Release ledger

This is a record of **last verified states**, not a health check or permission to publish.

| Build | Where it was verified | What it established |
| --- | --- | --- |
| `d33bf09` | [GitHub Pages](https://itzrealezra.github.io/tale-of-demon-and-gods/) | Game-wide startup preload, newer Stone Hall and removal of unused public assets. |
| `9f18d7f` | [Cloudflare game](https://tale-of-demon-and-gods.artemizweather.workers.dev/) | Realm-based pigment and touch-border fix with keyboard focus retained. Last verified production destination is Cloudflare. |
| `0d3b138` → `f4b85b3` | Local portrait Chromium emulation; not deployed at the time of review | Upward success vs. falling failure, followed by the illustrated Meridian Seal. On `f4b85b3` 51 focused tests passed; both outcomes and reduced motion were exercised. The final look was not physically tested on iPhone Safari. |
| `46fa92d3…` / `hall-dantian-1` | Local seeded Chromium iPhone portrait replays; subsequently released at `7e70a6f` on GitHub Pages. | Exact artwork: success and failure at 390 × 844; success at 320 × 740; 51 focused tests. Success: F154 gray crack → F170 silver wave → F178 green pearl only; residual wave never turns green. Carpet contracted 136 → 65 → 30 px toward the Dantian. Controls stayed tappable, no portrait overflow, and the character stayed seated. First major test: 25 Qi and one Spirit Stone on success; 5 Qi and no stone on failure. The exact build also passed reduced motion and Back at F154 (before the pearl changes color): grounded return, one stone and no restarted playback after re-entry. Physical iPhone Safari not tested. |
| `7e70a6f` | GitHub Pages, release verified | [Build 50557601547](https://github.com/itzRealEzra/tale-of-demon-and-gods/actions/runs/50557601547) succeeded; Pages deployment 8696069704 served the matching Dantian build. The separate Cloudflare release stayed at `9f18d7f`. |
| `cultivator-mesh-1` | Historical local 3D prototype; superseded, never published | The original local Chromium review covered all six identities, standing and seated, plus reduced motion and forced WebGL context loss. These results are not evidence for the later 2.5D update. |
| `tutorial-2d-1` | Earlier local character revision, not published | First new Tutorial-inspired pairs with Canvas2D poses and independently registered art fallbacks. |
| `tutorial-2d-2` | GitHub Pages release candidate; check exact deployment | New original male faces (both poses), six frontal seated paintings and three byte-identical approved standing women. Check the revision URL, same-pose reduced motion, opaque floor contact and asset-local Dantian anchors. Older fallback art is not evidence of a successful v2 comparison. Physical iPhone Safari not verified. |

Before calling another build live, verify its actual production HTML and versioned app, Hall adapter and painter; compare served bytes to the intended release. Confirm both outcomes on the deployed code when possible. A successful local run, Git commit, or push to a **different** host is not a deployment verification.
