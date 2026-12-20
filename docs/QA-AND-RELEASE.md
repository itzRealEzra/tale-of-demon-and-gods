---
title: Verification and release ledger
tags: [tale, qa, release]
---
# Verification and release ledger

[[OVERVIEW]] · [[GAMEPLAY-AND-RUNTIME]] · [[ARTWORK-AND-UI]] · [[VFX-AND-ANIMATION]]

## How to review an update

1. Pin the exact build or diff. Run a baseline using the same identity, portrait camera, viewport, DPR, input mode, RNG fixture and phase used for the candidate. Call a fixture a fixture; do not call emulator results physical iPhone tests.
2. Traverse the real controls: Welcome → Creation → Roll/Reroll → Keep → Valley → Inner Hall → Cultivate → Breakthrough. Check a successful major, a failure, a minor when available, and Back/re-entry mid-effect. The result is awarded once; old graphics never restart. Keyboard focus remains visible and no decorative layer captures taps.

   In the Valley, verify one Hall entrance on the pavilion steps and no bottom Settings/Center/Inner Hall rail or Market shortcuts. Replay swipe and keyboard navigation (Left/Right, Home, End, and C), check focus, and enter the Hall and return with Back to confirm camera restoration. Sky, mist, and crane must not intercept input. Compare the loaded crane's wing silhouette relative to its torso, not just its travel across the screen. Confirm that reduced motion chooses the still SVG both from cold start and on a live preference change, stops decorative movement, and leaves navigation usable. Verify the unboxed Hall Qi updates while cultivating, caps the meter at its threshold, and still reports any surplus in visible and accessible text.

   **Valley atlas and Qi meter preflight:** real-control tests passed in portrait Chromium emulation at 390 × 844 and 320 × 740 CSS px, including camera restoration, Hall entry, Back, Settings, and Cultivate taking Qi from 0 to 12 to 25. A separate seeded Stage IV check displayed 1,194 / 120 while fill and accessible numeric progress stayed capped. Desktop 1280 × 760 keyboard entry, Escape to return focus to the marker, and Hall re-entry passed.

   **`crane-wingbeat-1` release candidate (app `a3f313ea`, animated SVG `ad37aea0`, still SVG `fbd4e810`):** the real Welcome → Creation → Spiritual Roots → Valley → Inner Hall → Back route passed in Chromium iPhone portrait emulation. With the host flight transform held for matched native crops at DPR 3, the wing silhouette changed by 2,204 pixels at 320 × 740 and 2,962 at 390 × 844; the crown stayed in place. Live reduced-motion toggles selected the static artwork, and 918 ms and 902 ms native capture pairs respectively had no RGB differences. A separate cold reduced-motion run at 320 × 740 selected the still asset and played through the Valley and Hall; its crane crops 952 ms apart were identical. Normal mode resumed the animated asset without a page reload. The syntax check and all 78 focused Node tests passed. No physical iPhone Safari test or new deployment is implied by this preflight.

3. Capture the four separate curved streams from their distant origins through continuous intake and tail drain. The upper-left stream should bend around the face without splitting, all ink should be gone before the verdict, and the sound should follow the visible flow. Match success and failure before their reveal. Afterward, only major success may crack space, release an outward shell, or change the realm color. Minor success settles in the same realm; failure fades without a release. Check that the resting Dantian glow returns and the intake does not restart when leaving or re-entering the Hall.

   For Hall VFX polish, apply the Effekseer VFX skill’s staged shape, motion, and timing review to actual Canvas2D game frames. On `hall-major-crack-1` (painter `06b32d`), seeded replays through the real game controls passed for major success, minor success and major failure at 390 × 844 CSS px in iPhone portrait Chromium emulation; a narrow 320 × 740 major replay also passed without clipping. The independent Canvas2D frame review and 66 focused tests passed. Physical iPhone Safari was not tested. No Godot export or Effekseer runtime dependency was added.

   For the `hall-front-stream-3` candidate (painter `f5ade43f`), 74 focused Node tests passed. A Chromium renderer-only sweep across six seated characters, two portrait sizes, and major/minor timelines covered 24 cases: all 3,144 intake slots and the sampled post-reveal frames had zero foreground alpha over the face plus 2 CSS px. All 120 key samples retained four separate, continuous streams outside the Dantian pearl. Seeded major-success replays through real game controls passed at both portrait sizes (DPR 3), with one trusted intake and one Spirit Stone per attempt. At 320 × 740, all 172 rendered slots kept the padded face clear, 5,700 face pixels matched in two on/off comparisons, and all 12 matched post-reveal layer captures agreed with the preceding build. Physical iPhone Safari was not tested.

4. Inspect full iPhone portrait (390 × 844 CSS px), narrow portrait (320 × 740), and a short viewport with browser bars. Use native canvas pixels to check for visible foreground ink over the robe, zero rear intake, and zero alpha over the padded face, including ears. The HUD must remain unobscured and interactive. Check reduced motion, trusted audio onset, mute, and cleanup on leaving or hiding the Hall.
5. Run the deterministic regressions from the repository root:

```sh
npm run check
node --test scripts/test-cultivation.cjs scripts/test-divine-ink.mjs scripts/test-game-audio.mjs scripts/test-hall-graphics.mjs scripts/test-welcome-boot.mjs scripts/test-painted-actor-2d.mjs scripts/test-tutorial-actors.mjs scripts/test-valley-atlas.mjs
```

   Use `node --test scripts/test-valley-atlas.mjs` for the current atlas, input hooks, Qi semantics, and crane source selection; replay actual gestures in Chromium. The older optional `scripts/test-panel-input.mjs` still expects the previous Valley controls. Check startup recovery after a missing/slow asset and verify that the first gesture, not preload, unlocks audio. Keep success/failure arithmetic in the cultivation tests and order/geometry/cleanup in the graphics tests.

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
| `7f2ba72` / `hall-major-crack-1` | GitHub Pages, release verified | [Build 50585990172](https://github.com/itzRealEzra/tale-of-demon-and-gods/actions/runs/50585990172) succeeded; Pages deployment `8699549514` served the verified major-only fracture and direct-absorption update. Cloudflare was not changed. |
| `4853244` / `hall-front-stream-3` | GitHub Pages, release verified | [Build 50589303256](https://github.com/itzRealEzra/tale-of-demon-and-gods/actions/runs/50589303256) succeeded; Pages deployment `8699944673` served the verified foreground ink streams, facial clearance and synchronized intake audio. Cloudflare was not changed. |

Before calling another build live, verify its actual production HTML and versioned app, Hall adapter and painter; compare served bytes to the intended release. For a Valley release, also compare the atlas CSS, the map painting and both crane SVGs and verify normal and reduced-motion playback. Confirm both outcomes on the deployed code when possible. A successful local run, Git commit, or push to a **different** host is not a deployment verification.
