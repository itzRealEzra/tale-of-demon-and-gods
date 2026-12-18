# Spiritual root art rebuild

These four original image-generation outputs were made for this game's soft, misted Xianxia painting style. The six existing `art-style` images guided material, light and edge softness; no lettering or external insignia were used.

## Source assets

- `root-seals-six-atlas.png`: one transparent 3 × 2 atlas. The cells are Azure Cloud, Vermilion Flame, Frost Moon, Golden Mountain, Fivefold Heaven and Primordial Star, in row-major order. Prompt summary: six distinct, intricate spiritual-root relic seals; cloud jade, flame crystal, frost moonstone, mountain stone, five-element jade and a star prism; consistent size and painterly finish; no text; transparent outside each seal.
- `qi-pearl-frames-4x4.png`: 16 transparent animation cels, read left to right and top to bottom. Prompt summary: a luminous jade-white qi pearl gathering from a pinprick into a layered revolving sphere, with sparse motes and soft radiance; each cel centered; no background or lettering.
- `ink-wash-frames-4x4.png`: 16 transparent animation cels in the same order. Prompt summary: charcoal and silver brush-ink strokes gather into an expanding open-center vortex, with torn wash edges, fine dry-brush wisps and restrained motion; each cel centered; no background or lettering.
- `radiance-frames-4x4.png`: 16 transparent animation cels in the same order. Prompt summary: ivory and jade light opens from the pearl through fine radial rays, a soft halo and an elegant qi ring; gradual bloom, no hard flash; each cel centered; no background or lettering.

## Runtime build

Run `npm run build:root-art`. The build validates grid geometry, trims low-alpha noise, registers frame centers, removes green spill from the monochrome ink layer, then writes quality-95 WebP sprite atlases with transparency preserved to `public/assets/root-vfx/`. It crops the root seals into their existing runtime slots in `public/assets/roots/`: 512 px showcase, 192 px icon and 64 px chip. Source PNGs and alpha are retained for review.

The root roll layers pearl, ink wash and radiance over the same canvas origin. The final rolled seal fades in above the wash. Breakthrough art remains on its separate renderer and is not changed by this build.
