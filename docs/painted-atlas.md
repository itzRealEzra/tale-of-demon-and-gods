# The painted atlas

The opening, Valley and Inner Hall share mountain washes, restrained contours and physically grounded lacquer-and-brass architecture. Dark plum panels carry cream type, brass primary commands use dark lettering, and the wider world keeps its own dusk and dawn pigments. Leave the light in the skies and the space around the player. Use the project reference material for composition and proportion, not as a texture atlas or a source of published pixels.

The current Valley artwork lives under `public/assets/valley/`. The table also records older source families under `public/assets/rework/`. Keep names lowercase so development on Windows and publication on GitHub Pages resolve the same files. Build navigation, focus, labels, hit targets and safe-area spacing with HTML/CSS. The Valley painting is raster art; the decorative crane is vector art. Keep browser app icons, licensed fonts, sound and historical source art in their existing homes.

| Family | Registration and use |
| --- | --- |
| `opening/` | Welcome, character creation and root reveal each have a landscape plate and a separately composed `-tall` portrait plate. UI and headings are live, not baked into these paintings. |
| `ui/` | Transparent command, navigation, title seal, plinth, divider, spirit stone and root relic. Reuse the shared skin without making controls smaller than their touch targets. |
| `characters/` | Three Paths x two characters. For every identity: `-0` to `-7` clockwise from front, plus `-sit`. Turntables are 512 x 768; all seated paintings use 576 x 648. Register feet at (256,751) on the standing plate and robes at (288,612) on the mat. The six lower-abdomen coordinates in app.js were measured separately in each 576×648 seated painting; do not substitute the viewport center. |
| `sigils/` | Six spiritual roots and three Path signs. Keep symbols materially distinct in silhouette as well as hue. Rarity odds, family IDs and text stay in game data. |
| `effects/` | The Dantian pigment motifs, six hand-composed root cel sequences and nine Hall sequences (major/minor/failure in three realm colors) load on demand. Each 208px cel is transparent at its edges; dual-cel interpolation follows real frame time, not a CSS sprite-step clock. Only the effect canvas animates; the selected character, camera and labels remain fixed. |
| `valley/` | For `valley-atlas-1`: `cloudstep-atlas.webp` is the original 1536 × 1024 Valley print. In `valley-opt-1`, one transparent button follows the painted Hall's silhouette and ink-wash label, and the map pans by translation. Sky and mist keep separate offsets. Smaller flocks use the original `atlas-crane.svg` wings on the same map; they fly in from beyond the right edge at varying intervals. Reduced motion holds a small flock of `atlas-crane-still.svg` birds at fixed map positions that still pan with the painting. |
| `world/` | Earlier layered Valley terrain and academy architecture, Hall vista and open-window chamber, rush mat and Hall HUD. Keep archived registrations distinct from the current Valley atlas. |

Do not put temporary generation sheets, test captures, upscaling intermediates, source references or browser recordings in `public/`. Retain source archives, art references, future structure cutouts, fonts, build inputs and test fixtures unless their owner and consumers are known. When a whole runtime family is superseded, check generated names, documentation and script paths as well as literal URL references before removing it.

## Validate

- `python scripts/test-painted-atlas.py`: decode the original runtime paintings, verify registration and transparency, and resolve local asset paths with case-sensitive spelling.
- `node --test scripts/test-cultivation.cjs scripts/test-divine-ink.mjs scripts/test-game-audio.mjs`: verify game arithmetic, ceremony timing and audio independently of artwork.
- Run `node --test scripts/test-valley-atlas.mjs` for current atlas structure, camera hooks, and Hall Qi behavior; verify actual swipes and keyboard controls in portrait Chromium. The older optional `scripts/test-panel-input.mjs` retains expectations for the previous Valley controls.
- Browser: play Welcome -> character -> root -> Valley -> Inner Hall on desktop landscape and portrait iOS WebKit. Verify labels/focus, one primary Continue, turntable wrap, unobscured buttons, the Valley camera, all six seated Dantian registrations and the completed major/minor/failure ceremonies. A simulated phone is not physical-device testing.
