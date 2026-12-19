# GEMINI.md — Tale of Demon and Gods

Repository guidance for Gemini and AI coding agents working on **Tale of Demon and Gods** (`https://itzrealezra.github.io/tale-of-demon-and-gods/`).

## Visual Theme & Direction

- **Genre:** Murim / Cultivation / Xianxia
- **Aesthetic:** Ink-wash brush style paired with a backlit Chinese shadow-puppetry sanctuary, dark burgundy-plum (`#1d0d13`) UI panels, antique gold (`#e6c17a`) fretwork borders, and hanging lanterns.
- **Game Screen Context:** The `Spiritual Roots` screen supports `Roll Root` → `Reroll Root` / `Keep Root`, shows `Gathering qi...` while rolling, and includes a live roll counter, `Roll History` modal, and `Roll Settings` (`Skip roll animation` + `Shared pool odds`).

## Repository Additions (`gemini/`)

All Gemini-generated VFX modules, visual assets, and integration specs live inside `gemini/`:

```text
.
├── GEMINI.md
└── gemini/
    ├── manifest.json                 # Machine-readable asset & timeline manifest
    ├── INSTRUCTIONS.md               # Integration rules & maintenance guide
    └── root-reroll-animation/
        ├── README.md                 # Module quickstart & controls
        ├── reroll_vfx_studio.html    # Standalone preview (all 9 assets inlined)
        ├── root-reroll-vfx.html      # Integration template (relative ./assets/ paths)
        └── assets/
            ├── roots/                # 6 transparent RGBA WebP Spirit Roots (420×420)
            └── vfx/                  # sanctuary_stage, cloud_vortex, ink_burst (JPEGs)
```

Read `gemini/INSTRUCTIONS.md` and `gemini/manifest.json` before modifying or integrating any assets under `gemini/`.

## Spiritual Roots Pool (Shared Pool Odds)

| Root | Odds | Status |
| --- | --- | --- |
| Azure Cloud Root | 40% | Verified (`COMMON ★`, `Wind · Water`) |
| Vermilion Flame Root | 30% | Name/odds verified; flavor metadata placeholder |
| Frost Moon Root | 18% | Verified (`RARE ★★★`, `Ice · Yin`) |
| Golden Mountain Root | 9% | Name/odds verified; flavor metadata placeholder |
| Fivefold Heaven Root | 2.5% | Name/odds verified; flavor metadata placeholder |
| Primordial Star Root | 0.5% | Name/odds verified; flavor metadata placeholder |

## Active VFX Guardrails

- **Spirit Root opacity:** Keep at **100%** using normal `source-over` compositing with the transparent RGBA WebP assets. Do not use `screen` blending on the roots.
- **No smoke square:** Any `screen`-blended VFX sprite (`cloud_vortex.jpg`, `ink_burst.jpg`) must have pure black `(0, 0, 0)` corners via black-level crushing and radial edge feathering.
- **No mountain layer:** The `gold_mountains` layer was intentionally removed from the roll animation—do not re-add it.
- **Respect user settings:** Wire the `Skip roll animation` checkbox to bypass the `2.85s` sequence and show the revealed root immediately.
