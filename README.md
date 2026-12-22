# OBELISK : SANDS OF TIME

A cinematic 2D action-puzzle platformer built with HTML5 Canvas, CSS, and JavaScript.

## Features
- **Five Playable Levels**:
  1. **Sunlit Threshold** — Sandstone platforms, 2-second unstable tiles, rotating gears, and stroboscope controls.
  2. **The Rotating Chambers** — Multi-tiered temple chamber with varied gear speeds, narrow boarding gaps, and checkpoints.
  3. **Eroding Desert** — Dynamic desert wind system (`CALM`, `MODERATE`, `STRONG`), warning/linked unstable tiles, and 3 ancient symbol objectives.
  4. **Crimson Sirocco** — Massive sandstone monoliths, ancient bridges, 4 gear obstacles, and an ordered 3-obelisk network.
  5. **Heart of the Obelisk** — Final monolith court with twin guardian monoliths, strong winds, and a 3-stage obelisk sequence puzzle.
- **Cinematic 2D Graphics**: Layered sandstone dunes, atmospheric lighting, volumetric sunbeams, drifting sand particles, and procedural character animations (no pixel art).
- **Web Audio API**: Synthesized ambient desert drone and interactive chimes for obelisk activations and unlocks.

## Controls
- **Move Left / Right**: `A` / `D` or `ArrowLeft` / `ArrowRight`
- **Jump**: `W`, `ArrowUp`, or `Space`
- **Activate Obelisk Stroboscope**: `E` or `F` (when near a station)
- **Pause / Resume**: `P`, `Esc`, or the on-screen **PAUSE** button
- **Retry Level (Game Over)**: `R`

## How to Run
Open `index.html` directly in any modern web browser, or serve the project folder with any static HTTP server.

## Project Structure
- `index.html` — Single-screen HTML5 canvas host
- `style.css` — Responsive full-viewport styling
- `js/config.js` — Game configuration and all 5 level layouts
- `js/states.js` — `StateManager`, `PlatformManager`, `WindSystem`, and Web Audio feedback
- `js/player.js` — `Player` physics, collisions, and procedural 2D animations
- `js/renderer.js` — `DesertRenderer` for environments, gears, obelisks, menus, and HUD
- `js/main.js` — `Game` loop and keyboard/mouse input handling
