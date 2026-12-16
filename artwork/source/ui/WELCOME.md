# Welcome UI art

The welcome artwork is original to this project. Its cool jade enamel, white mist, and cloud engravings continue the game's existing palette. The builder uses custom contours and Pillow. The images contain no lettering.

Run `python artwork/source/ui/build_welcome.py` from the project root with Pillow installed.

| Export in `public/assets/ui/` | Size | Placement and safe area |
| --- | --- | --- |
| `welcome-frame.webp` | 960 × 270 | Title plaque. Center the live heading in the middle 72% of the width and 64% of the height. |
| `welcome-notes.webp` | 780 × 500 | Patch notes frame. Keep text at least 8% inside each edge. |
| `welcome-button.webp` | 620 × 126 | Jade button face. Center the live label in the middle 68% of the width. |

All three WebPs use transparent outer corners. The static art is independent of hover, focus, pressed and disabled states so those states can be applied consistently to the HTML controls.
