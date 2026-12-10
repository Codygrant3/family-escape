# Family Escape — 4-Saga Graphic Novel Action Platformer

A 20-level, 4-Saga 2D side-scrolling graphic-novel platformer starring the whole family: **Cody**, **Megan**, **Shep**, **Scooby**, **Brigitte**, and **Charlie**.

## Features
- **4 Connected Sagas (20 Levels) + Bonus Issue #5 Epilogue:**
  1. **Saga 1 (Levels 1–4) — Alien Invasion:** Suburban Twilight, UFO scouts scanning fault lines, Alien Mothership boss.
  2. **Saga 2 (Levels 5–10) — Geophysical Event:** Superstorm, crumbling overpass slabs, bursting hydrants, Pyroclastic Ash chase, Megatsunami surge, Rescue Camp.
  3. **Saga 3 (Levels 11–15) — AI Uprising:** AEGIS grid takeover, conveyor belts, timed laser gates, overhead factory crushers, Omega AI Mainframe Core boss.
  4. **Saga 4 (Levels 16–20) — The Apocalypse:** Dimensional Rift, floating obsidian monoliths, void meteors, Phase 2 Rift-Closing Abyssal Overlord finale, and **Issue #5: Dawn on Maple Street** Victory Epilogue.
- **Interactive Graphic Novel Reader & Radio Banter:** 5 comic issues with panel zooms, yellow narrator boxes, portrait speech bubbles, typewriter sound effects, silent per-Saga preloading, and non-intrusive 3-second mid-level radio callouts.
- **4-Bar Chord-Locked MIDI Sequencer:** Real-time Web Audio lookahead soundtrack with adaptive Tension, Danger, Overdrive, and pause low-pass filter stems.
- **Auto-Asset Manifest & Local Save Progress:** Loads automatically from `assets/asset-manifest.json` with exact 4×2 sprite mapping, character-sheet hero extraction, and `localStorage` save/continue progress.

## Controls
- **Move:** `A` / `D` or `←` / `→` (or on-screen mobile touch buttons)
- **Jump / Glide:** `W`, `↑`, or `Space`
- **Attack:** `J` or `Z`
- **Special / Overdrive:** `K`, `X`, or `Left Shift`
- **Pause:** `Esc` or Pause button
- **Comic Reader:** `←` / `→` / `Space` to step panels, `Enter` to launch level

## Running Locally
Zero build step required — serve with any static HTTP server:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080/` in your browser.
