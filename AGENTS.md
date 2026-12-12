---
description: Canonical art, roster, control, and deployment guardrails for Family Escape.
---

# Family Escape — Project Guardrails

1. **Art & Character Lock:** Never use the photorealistic turnaround sheets in
   `assets/references/characters/` for in-game sprites or UI portraits. Maintain
   the hand-inked indie comic aesthetic everywhere.
2. **Canonical 6-Hero Roster:** Always preserve exact names and spelling:
   **Cody**, **Megan**, **Shep**, **Scooby**, **Brigitte** (never "Bridget"),
   and **Charlie**.
3. **Xbox Controller Mapping Lock:** Keep P1 gameplay controls locked to
   `A` = Jump, `X` = Attack (Hold = Charged Shot), `B` = Special, `Y` / `LB+RB`
   = Family Overdrive, `LB`/`RB` = Tag-Team Swap, and preserve `.gp-focus` D-Pad
   navigation across all modals.
4. **Preserved Core Feel:** Retain unified center-based hitboxes (`+24px` medkit
   padding, `+35+bonusHeal` HP heal), calibrated 2.5D perspective, live
   `canvas.clientWidth × clientHeight` iOS Safari landscape sync, and un-trappable
   disaster chasers (`BLASTED FREE` recoil + checkpoint pullback).
5. **Release & Verification Hygiene:** Before pushing to `origin main`, run
   `node --check` on all modified JS files, bump `CACHE_NAME` in `sw.js` if
   shell files changed, verify live at `http://127.0.0.1:8080/` with cache
   busting, and visually inspect the host-verified screenshot.
