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
- **Valley atlas, crane and Hall Qi (`valley-atlas-1`, `crane-wingbeat-1`, `crane-world-1`):** the Cloudstep atlas replaces the shortcut rail with one in-world Inner Hall entrance. Sky and mist have separate camera offsets; the red-crowned crane flies across the painting and pans with it. Reduced motion stops the flight and shows the still crane at a fixed point on the map without disabling panning. The Hall retains Settings and shows Qi in an unboxed brush meter.
- **Breakthrough update (`hall-front-stream-3`):** four separate wet-ink streams travel from distant parts of the Hall in front of the cultivator. The upper-left stream curves around the face, and the four streams drain into the Dantian in sync with the intake sound. Only a major success cracks space and sends an outward shell before changing the realm color. See [[VFX-AND-ANIMATION#Breakthrough score]] and [[QA-AND-RELEASE#Release ledger]].
- **Previous local baseline:** `f4b85b3` introduced the carved Meridian Seal after `0d3b138` introduced a rising success and a falling failure. These are historical art studies, not the specification for the new effect.
- **Last verified public releases before this source update:** GitHub Pages `ae6aac2` (Valley atlas, Hall Qi meter and crane wingbeats) and Cloudflare `9f18d7f` (realm colors and touch-border fix). The [[QA-AND-RELEASE#Release ledger]] distinguishes candidate testing from a verified deployment.

## Maintaining this memory

When a feature changes, update the owning note and the state here in the **same change**. Write what changed, why, which player-visible check passed and what is not yet verified. For a release, record the actual served build and the platform: never infer “live” from an uploaded patch, local commit or successful build alone. The existing design notes are retained as history; precedence and superseded details are listed in [[ARTWORK-AND-UI#Older notebooks]].
