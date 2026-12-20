---
title: VFX, animation and sound
aliases: [Breakthrough score]
tags: [tale, art/vfx, animation, audio]
---
# VFX, animation and sound

[[OVERVIEW]] · [[ARTWORK-AND-UI]] · [[QA-AND-RELEASE]]

## Breakthrough score

This is the **current creative direction**, replacing the floating carved plates as the lead image. The Dantian, not the face, seat, screen center or HUD, is the origin. Read this sequence left to right. Success and failure share the charge; until the real outcome is revealed the player must not be able to infer it from the visuals.

| Beat | What the player should see | What must not happen |
| --- | --- | --- |
| 1. Charge | The lower-abdomen Dantian glows. Fast local glints travel across a stable, readable core in the **current** realm color. | No screen-wide white flash, blue Mortal pearl, or target hue leaking into the charge. |
| 2. Draw in | A low carpet of overlapping smoke lobes sweeps from the outer scene **inward**. The lobes narrow and curl as they enter the Dantian, leaving open space behind. | No stationary smoke sticker, thin radial lines, random confetti or outward suction. Keep the face and HUD legible. |
| 3. Success only | Space fractures at the Dantian; branches spread unevenly with clear dark gaps and bright, narrow fracture lips. A **separate, later** energy front expands from that same center. | Do not combine the intake and the outgoing wave into one ambiguous ring. No stock video, green key backdrop, or simulated damage to the Hall. |
| 4. Resolve | On a successful **realm change**, the settled Dantian takes the new realm color **after** the release wave. First major: graphite/silver Mortal → green Qi Refinement. A minor success stays in its existing realm. | The painter does not advance a realm, change odds, spend Qi or grant a stone. |
| Failure branch | In place of the success fracture and wave, the smoke loses its shape and dissipates. The Dantian settles in the source realm. | No victory burst, no new realm color, no lingering carpet or success reward. |

### Implemented art: `hall-dantian-1`

- The smoke carpet is original, layered ink: broad lobes taper into the lower-abdomen anchor without replacing the Hall painting or moving the seated character.
- The success fracture is custom and irregular. The outward wave keeps the **source** palette even after the new Dantian pearl becomes visible; it is not a second realm change or a global tint. Failure thins the smoke back into the scene without the fracture or release wave.
- The painting is rendered with the game's own graphics; the reference still and clip are not shipped assets.

### Reference register

- [Smoke carpet artwork reference](https://i.pinimg.com/736x/f7/87/64/f787649c19d3d8782fa0b3bd3cf77c66.jpg): static art, not timing. Its dark throat and overlapping broad, tapered lobes give the vortex its depth. Translate its silhouette and fine rim glints into floor perspective using this game's **realm palette**, not the reference's white background or blue/violet colors.
- [Glass-break motion reference, Shutterstock clip 3570391589](https://www.shutterstock.com/video/clip-3570391589-glass-breaking-green-screen-%7C-broken-break): visual reference for the idea of a spatial fracture, not a licensed source asset. Author the crack geometry and timing for this scene. Keep both external works out of the runtime asset manifest.
- The former Overmortal-inspired motion and `f4b85b3` Meridian Seal are historical experiments. Their useful principle is that the outcomes read differently even without text or a color cue; they are not a mandate to leave the seal on screen.

## Other animation systems

- **Spiritual Roots:** source of truth is `gemini/root-reroll-animation/reroll_vfx_studio.html`. The supplied sanctuary stage, cloud-scroll vortex, ink burst and original root images occupy one full-screen composition on phone. Ship the visual effects and studio-generated vortex swell / root-specific chime, not a second settings interface. Muting suppresses sound. The established manual Skip uses the reveal chime; reduced motion stays quiet.
- **Dantian / actor:** the active Hall character uses a Canvas2D painting and the same registration in the static reduced-motion fallback. The periodic seated chest movement is 48% of its previous horizontal and vertical amplitude while idle or cultivating. The breathing cadence, standing animation, separate sleeve and hair motion, breakthrough recoil, robe-to-floor contact, and lower-abdomen Dantian anchor are unchanged.
- **Layering and time:** room → rear effect → seated character → controlled foreground → HUD. Keep bright detail confined to the art, not the whole viewport. The Hall adapter's frame clock is authoritative; synchronize phase, material changes and cleanup to that clock, not a separate free-running CSS animation. Exit/re-entry must cancel the former attempt's visuals.
- **Sound and accessibility:** use the existing game audio controller, trusted-input unlock, Settings mute and reduced-motion path. Audio loads are not permission to play. Never make visual completion, a delayed asset or a sound callback determine a game result.
