---
title: Artwork, assets and UI
tags: [tale, art, ui]
---
# Artwork, assets and UI

[[OVERVIEW]] · [[GAMEPLAY-AND-RUNTIME]] · [[VFX-AND-ANIMATION]] · [[QA-AND-RELEASE]]

## Recognizable project look

The Welcome painting is the style reference: ink wash, mountain haze, painted timber and stone, readable paper/light lettering and restrained brass accents. Reuse its light, edges and scale, not its layout. The Inner Hall keeps its prior HUD character; **green belongs to Qi Refinement, not to a jade recolor of the whole HUD**. The Hall is not the Root sanctuary. Backgrounds fill the portrait without stretching; controls, results and menus remain live accessible elements, not text painted into the background.

| Family | Runtime / provenance | Keep |
| --- | --- | --- |
| Welcome / Creation | `public/assets/gemini/rain-gate-welcome.webp`, `public/assets/rework/opening/` | Original portrait composition on phone, live titles and a single Continue. |
| Valley | `public/assets/valley/cloudstep-atlas.webp` (1536 × 1024; 333 KiB): original painted cliffs, raised plateaus, mist, and a central pavilion. The reference guides composition only; its names, buildings, and pixels are not copied. The original red-crowned crane is `public/assets/valley/atlas-crane.svg` (`crane-wingbeat-1`). Its near and far wings articulate separately at the shoulders, with a pause for gliding. In `crane-world-1`, outer CSS moves the whole bird left along a route measured against the painting, not the viewport. | `public/ink-valley-atlas.css` keeps the single Inner Hall marker registered to the pavilion steps. The crane shares the map’s camera with the pavilion and Hall marker; only sky and mist have separate camera offsets. Scenic layers never capture taps. Reduced motion stops decorative offsets and flight and selects `public/assets/valley/atlas-crane-still.svg` at a fixed point on the painting. Do not bring back the bottom shortcut rail. |
| Stone Hall | `public/assets/gemini/rain-ink-environments/inner-hall-stone-chamber.webp` and `inner-hall-stone-chamber-wide.webp` in the same folder | The current enclosed chamber has continuous stone support; do not superimpose a separate rush mat on the new painting. The older Hall and mat remain possible fallback assets. |
| Characters (fresh local 2.5D art) | `public/assets/characters/tutorial-2_5d/`, `public/character-tutorial-anchors.js`, and `public/hall-actor.js` | Six matching standing and seated pairs. The Tutorial images inform robes, fabric and silhouette, not the men’s exact facial likeness. The second pass redraws each man with a calmer, original face in both poses and all six seated figures facing forward; the three approved standing women are unchanged. Creation uses the standing pose; the Hall uses the cross-legged pose. Canvas2D provides slight movement without rendering 3D models or using pixels from the reference pictures. |
| HUD, controls and sigils | `public/assets/gemini/rain-ink-ui/`, `public/assets/rework/ui/`, `public/assets/rework/sigils/`, `public/assets/ui/` | Legible labels, unblocked actions and safe areas on iPhone. Keep keyboard focus visible; don't paint an unwanted border on tap. Sound belongs inside Settings. The Inner Hall Qi meter uses an unboxed, realm-colored brush stroke from `public/ink-qi-meter.css`, with the readable count above the fill. |
| Root sanctuary / roots / VFX | Source `gemini/root-reroll-animation/`; runtime `public/assets/root-reroll/{roots,vfx}/` | Use the supplied studio animation, root images and audio cues. No studio controls imported. |
| Source and retired art | `artwork/source/` and `artwork/archive/legacy-public/` | Preserve provenance; do not ship reference boards, proofs or disconnected source sheets as gameplay assets. An archived asset is not a live dependency. |

## Character workflow

Keep each painted identity coherent across both poses. For meditation, keep face, shoulders and torso forward, the seated silhouette balanced, and the hands still. Pose correction is not an excuse to overwrite the approved standing women. The earlier `ink-characters-recast/` paintings are not the new art. The new transparent WebPs are 512 × 768 for standing and 576 × 648 for seated, and their landmarks are stored in native output pixels. Measure opaque support for each seated painting rather than copying the old coordinates. The two previously delivered standing concept PNGs remain separate source art, not runtime sprites.

The motion layer is Canvas2D. Keep the robe hem registered to the stone support and retain the pose-specific Dantian anchor; animation should not lift or slide the seated figure. The original painting remains the visible static alternative for reduced motion or unavailable Canvas2D, with earlier painted generations tried in order only if the new image fails. The normal Welcome preload includes all 12 new assets, not the three older generations. The mesh experiment is historical source only, not part of the active character pipeline.

## Blend and scale checks

Freeze the same camera, viewport, actor identity, pose **and animation time** for both frames. At phone size first: the face, hands, anchor, floor contact and HUD must read. At 1:1 next: look for bright fringe under the robe, drifting shadow, doubled ground, seams around the art or abruptly ending transparent layers. Verify both animated Canvas2D and static painted paths. For newly introduced URLs, compare final case, extension and cache query against the startup manifest and actual browser requests. A fallback that loads only after an error is still in use.

## Older notebooks

- [[painted-atlas]] records registration, original art families and validation tools. Its original cel sequences are not the current Hall renderer.
- [[painted-scenes-and-sound]] documents camera, gesture and audio decisions. Its open-window room and rush mat describe the previous chamber, not the current Stone Hall.
- [[art-direction-brief]] documents an earlier character treatment, not a mandate to replace today's art.
- [[solar-ink-vfx]] records an older effect score. Use [[VFX-AND-ANIMATION]] for the current Hall direction.
