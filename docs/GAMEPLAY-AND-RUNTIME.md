---
title: Gameplay and runtime
tags: [tale, project/gameplay, project/architecture]
---
# Gameplay and runtime

[[OVERVIEW]] · [[ARTWORK-AND-UI]] · [[VFX-AND-ANIMATION]] · [[QA-AND-RELEASE]]

| Screen | What the player does | Ownership / invariants |
| --- | --- | --- |
| Startup / Welcome | Wait for real asset loading, then tap Continue. | `public/index.html`, `public/welcome-boot.js`, `public/gameplay-asset-manifest.js`. No audio on boot. Missing or stalled resources get bounded recovery; they must not leave a permanent blank screen. |
| Creation | Name the cultivator, choose a Path and presentation. | `public/app.js` owns form and live controls. Orthodox, Unorthodox and Demonic paths each have a female and male variant; retain all six character/pose mappings. |
| Spiritual Roots | Roll or reroll for free, see one result at a time, then Keep Root. | Weighted pool is shared across paths: Azure Cloud 40%, Vermilion Flame 30%, Frost Moon 18%, Golden Mountain 9%, Fivefold Heaven 2.5%, Primordial Star 0.5%. Animation must not choose or replace the result. |
| Valley | Swipe the map or use Left/Right, Home, End, and C when the map has focus. Open the Inner Hall by tapping its painted silhouette or its ink-wash label, or by activating the keyboard-focused Hall button. | The Hall uses one clipped native button registered to the scene and Back restores the camera. During drag the input is clamped per sample; the app commits the latest position once per frame and moves the map by translation. Smaller decorative flocks share the map camera. Only sky and mist have separate offsets. Reduced motion shows a still flock and leaves manual panning available. The bottom Settings, Center, and Inner Hall shortcuts and both Market entries are removed from the Valley. The underlying shop and its economy remain in code, but there is no Market entry here. Settings remain available in the Inner Hall. |
| Inner Hall | Cultivate, read current and required Qi on the unboxed brush meter, and attempt breakthrough. | `public/cultivation-engine.js` owns success, Qi and progression. `public/app.js` coordinates UI, wallet and the score. Renderers consume the result, **never** roll a second outcome or award loot. The meter fills only to the threshold but its visible and accessible text report actual stored Qi, including any surplus. |

## Progression the artwork must respect

Mortal → Qi Refinement → Foundation Establishment → Core Formation → Nascent Soul. The engine distinguishes a major realm entry from a minor stage advance within one realm. Do not make a minor advance look like a different realm. The first major breakthrough from Mortal costs 25 Qi, succeeds at 100%, enters Qi Refinement I and awards one Spirit Stone. Its terms read `100% Success` with no failure clause. Later attempts keep the engine's existing odds and 20% failure cost; their terms read `<chance>% Success / Fail: −<loss> Qi`. Read costs and odds from the engine; don't copy them into visual code.

## Runtime boundaries

- `public/` is deployable; `artwork/`, `gemini/`, `docs/` and `scripts/` are source, reference, documentation and tooling. New assets used at runtime must exist on the shipped side, not just in an art archive.
- `public/hall-actor.js` and `public/vendor/three/` handle the painted Hall character; `public/ink-painted-actor.css` handles placement. The static/reduced-motion fallback must respect the same body and floor anchors.
- `public/root-ritual.js` supplies shared presentation timing; Root Studio and Hall have separate painters. The Hall adapter in `public/hall-graphics-ritual.js` owns its layers and lifecycle. `public/hall-breakthrough-graphics.js` owns the frame artwork. `public/breakthrough-palettes.js` relates the visible realm to pigment.
- Serve `public/` at an HTTP origin for browser replays. A `file://` preview is not a reliable module, preload, or touch test.
