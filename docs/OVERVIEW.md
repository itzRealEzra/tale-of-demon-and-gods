---
title: Tale of Demon and Gods — project state
aliases: [Tale project home]
tags: [tale, project/state]
updated: 2026-12-20
---
# Tale of Demon and Gods

Start here when returning to the project. Open this **docs** folder as an Obsidian vault, or open the whole repository and find this note. The notes work without community plugins. File paths written in code are relative to the repository root.

## What is playable?

A portrait-first browser cultivation game: **Welcome → Character Creation → Spiritual Roots → Valley → Inner Hall**. Choose a character and Path, roll until keeping one root, enter the Hall, cultivate Qi and attempt breakthroughs. The Valley leads to the Inner Hall through a marker on the pavilion steps. The old Market entries are gone; the shop and its economy remain in code. Cultivation and character progress are session-only; a browser reload starts over.

| Question | Read |
| --- | --- |
| Which files own a screen, a purchase or a realm change? | [[GAMEPLAY-AND-RUNTIME]] |
| Which art belongs in the game? What makes the cultivator look grounded? | [[ARTWORK-AND-UI]] |
| What should gather, fracture or change color? Which sounds accompany it? | [[VFX-AND-ANIMATION]] |
| How do we prove an effect actually works, and tell a local build from a live one? | [[QA-AND-RELEASE]] |

## State as of 2026-12-20

- **2.5D character update (`tutorial-2d-2`):** the refreshed art uses the Tutorial for concepts rather than facial likeness. All six meditation poses now face forward, and the three men have calmer original faces in both poses. The approved standing women stay unchanged. Canvas2D animates the painted art; reduced motion keeps the same pose still. The earlier mesh prototype is not in the active character pipeline. See [[ARTWORK-AND-UI]] and [[QA-AND-RELEASE#Release ledger]].
- **Valley and Hall update (`valley-opt-1`):** the painted Hall and its ink-wash label are one entrance. The map pans by translation and smaller, intermittent crane flocks share its camera. Reduced motion shows a still flock without disabling panning. The Hall retains Settings and its unboxed Qi meter. The first Mortal → Qi Refinement breakthrough costs 25 Qi and is guaranteed; later attempts keep their own odds.
- **Breakthrough baseline (`hall-divine-polish-1`):** four separate streams twist together visually near the Dantian without joining; the Hall dims at intake’s end and relights after the verdict. Only major success adds the fracture, eight-petal floor seal, outward shell and new realm color. See [[VFX-AND-ANIMATION#Breakthrough score]] and [[QA-AND-RELEASE#Release ledger]].
- **Previous local baseline:** `f4b85b3` introduced the carved Meridian Seal after `0d3b138` introduced a rising success and a falling failure. These are historical art studies, not the specification for the new effect.
- **Minor breakthrough update (`hall-minor-rite-1`):** on a successful minor attempt, two inward brush strokes gather into a knot at the Dantian. The realm stays the same; the earlier major and failure effects are unchanged.
- **Last verified public baselines recorded here:** GitHub Pages `ef876d4` (Hall vortex, dimming, and major polish) and Cloudflare `9f18d7f` (realm colors and touch-border fix). The [[QA-AND-RELEASE#Release ledger]] distinguishes the minor animation’s preflight from a verified deployment.

## Maintaining this memory

When a feature changes, update the owning note and the state here in the **same change**. Write what changed, why, which player-visible check passed and what is not yet verified. For a release, record the actual served build and the platform: never infer “live” from an uploaded patch, local commit or successful build alone. The existing design notes are retained as history; precedence and superseded details are listed in [[ARTWORK-AND-UI#Older notebooks]].
