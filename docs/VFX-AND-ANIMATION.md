---
title: VFX, animation and sound
aliases: [Breakthrough score]
tags: [tale, art/vfx, animation, audio]
---
# VFX, animation and sound

[[OVERVIEW]] · [[ARTWORK-AND-UI]] · [[QA-AND-RELEASE]]

## Breakthrough score

The `hall-major-crack-1` effect is original Canvas2D graphics. Its center is the active cultivator's lower-abdomen Dantian. It leaves the Hall, grounded character, and HUD in place and uses no sprites, clouds, dragons, or pixels from the references.

| Beat | What the player sees |
| --- | --- |
| 1. Arrive | Four separate wet ink streams start in distant diagonal areas of the Hall, with a clear open span between the ink and the cultivator. The waist stays dark during that opening. |
| 2. Absorb | Each stream follows its own curved route, then pulls directly into the waist on its final approach. The streams keep their gaps and disappear into the Dantian before the result, without a connecting ring or sheet. The Dantian lights in the **current** realm pigment as the ink reaches it. The same lead-in plays before either outcome in each attempt class. |
| 3. Major success only | A spatial fracture opens at the Dantian after absorption; a separate segmented shell follows and expands outward in the **source** realm pigment. |
| 4. Settle | On major success, only the late Dantian pearl takes the new realm color. First major: graphite/silver Mortal to green Qi Refinement. On minor success, the Dantian settles locally in the current realm, with no fracture or outward shell. |
| Failure | The Dantian glow fades in the source realm. The absorbed ink does not return. There is no fracture, outward shell, or destination color. |

### Implemented art: `hall-major-crack-1`

Both outcomes use the same clock for each attempt class: 7,800 ms with the reveal gate at 78% for a major, or 4,200 ms at 75% for a minor. `public/root-ritual.js` provides timing; `public/hall-graphics-ritual.js` owns layers and cleanup, hiding the resting Dantian glow only while the Canvas2D effect is mounted and restoring it on teardown; `public/hall-breakthrough-graphics.js` draws the original ink streams and release graphics. The visuals do not decide odds, change Qi, advance a realm, or grant rewards.

### Reference register

- The hand sketch guides the stable central pearl and four inward paths. The concept artwork guides material contrast and pacing only. Neither is a shipped asset.
- [Smoke carpet still](https://i.pinimg.com/736x/f7/87/64/f787649c19d3d8782fa0b3bd3cf77c66.jpg) and [glass-break clip](https://www.shutterstock.com/video/clip-3570391589-glass-breaking-green-screen-%7C-broken-break) guide the brush texture and the fracture, respectively; no pixels from either are shipped.
- The Overmortal-inspired motion and `f4b85b3` Meridian Seal are earlier studies. Keep their useful distinction between success and failure, not their artwork.

## Other animation systems

- **Spiritual Roots:** source of truth is `gemini/root-reroll-animation/reroll_vfx_studio.html`. The supplied sanctuary stage, cloud-scroll vortex, ink burst and original root images occupy one full-screen composition on phone. Ship the visual effects and studio-generated vortex swell / root-specific chime, not a second settings interface. Muting suppresses sound. The established manual Skip uses the reveal chime; reduced motion stays quiet.
- **Dantian / actor:** the active Hall character uses a Canvas2D painting and the same registration in the static reduced-motion fallback. The periodic seated chest movement is 48% of its previous horizontal and vertical amplitude while idle or cultivating. The breathing cadence, standing animation, separate sleeve and hair motion, breakthrough recoil, robe-to-floor contact, and lower-abdomen Dantian anchor are unchanged.
- **Layering and time:** room → rear effect → seated character → controlled foreground → HUD. Keep bright detail confined to the art, not the whole viewport. The Hall adapter's frame clock is authoritative; synchronize phase, material changes and cleanup to that clock, not a separate free-running CSS animation. Exit/re-entry must cancel the former attempt's visuals.
- **Sound and accessibility:** use the existing game audio controller, trusted-input unlock, Settings mute and reduced-motion path. Audio loads are not permission to play. Never make visual completion, a delayed asset or a sound callback determine a game result.
