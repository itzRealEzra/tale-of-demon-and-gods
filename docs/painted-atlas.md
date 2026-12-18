# The painted atlas

The opening, Valley and Inner Hall share pale mineral washes, quiet contours, lacquered wood and touches of copper. Leave the light in the skies and the space around the player. Use the project reference material for composition and proportion, not as a texture atlas or a source of published pixels.

All current scene art lives under `public/assets/rework/`. Keep names lowercase so development on Windows and publication on GitHub Pages resolve the same files. Build navigation, focus, labels, hit targets and safe-area spacing with HTML/CSS; the visible painted assets are raster images. Keep browser app icons, licensed fonts, sound and historical source art in their existing homes.

| Family | Registration and use |
| --- | --- |
| `opening/` | Welcome, character creation and root reveal each have a landscape plate and a separately composed `-tall` portrait plate. UI and headings are live, not baked into these paintings. |
| `ui/` | Transparent command, navigation, title seal, plinth, divider, spirit stone and root relic. Reuse the shared skin without making controls smaller than their touch targets. |
| `characters/` | Three Paths x two characters. For every identity: `-0` to `-7` clockwise from front, plus `-sit`. Turntables are 512 x 768; all seated paintings use 576 x 648. Measure the Dantian on each final painting, not the viewport. |
| `sigils/` | Six spiritual roots and three Path signs. Keep symbols materially distinct in silhouette as well as hue. Rarity odds, family IDs and text stay in game data. |
| `effects/` | Four transparent painted pigment motifs and their lazy-loading helper. Only the effect canvas animates; the selected character, camera and labels remain fixed. |
| `world/` | Registered Valley terrain, removable academy architecture and two transparent foreground layers, separately painted Hall vista and open-window chamber, rush mat and Hall HUD. Desktop has a fixed panorama; on iOS, one camera pans all world-space layers together. |

Do not put temporary generation sheets, test captures, upscaling intermediates, source references or browser recordings in `public/`. Retain source archives, art references, future structure cutouts, fonts, build inputs and test fixtures unless their owner and consumers are known. When a whole runtime family is superseded, check generated names, documentation and script paths as well as literal URL references before removing it.

## Validate

- `python scripts/test-painted-atlas.py`: decode the original runtime paintings, verify registration and transparency, and resolve local asset paths with case-sensitive spelling.
- `node --test scripts/test-cultivation.cjs scripts/test-divine-ink.mjs scripts/test-game-audio.mjs`: verify game arithmetic, ceremony timing and audio independently of artwork.
- Browser: play Welcome -> character -> root -> Valley -> Inner Hall on desktop landscape and portrait iOS WebKit. Verify labels/focus, one primary Continue, turntable wrap, unobscured buttons, the Valley camera, all six seated Dantian registrations and the completed major/minor/failure ceremonies. A simulated phone is not physical-device testing.
