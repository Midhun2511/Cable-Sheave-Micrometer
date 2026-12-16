# Cable-Sheave Calibration Challenge (Phase 9: Level 1 – Beginner Calibration)

A single-screen 2D HTML5 Canvas educational puzzle game set across high-altitude mountain tramways. Phase 9 delivers the complete, playable **Level 1 – Beginner Calibration (`LVL-01`: Alpine Valley Crossing)** featuring a calm mountain tramway basin, one precision micrometer mechanism, one adjustable narrow bridge spanning a glacial gorge, a rolling steel marble with slope physics, live target calibration measurements, an interactive auto-advancing 5-step beginner tutorial, and a Summit Goal destination with full level completion & progression to Levels 2–5.

## Folder Structure

```text
.
├── .vscode/
│   └── extensions.json   # Recommends Live Server for quick browser preview
├── assets/
│   ├── audio/            # Reserved for external audio assets (Web Audio SFX built in)
│   └── images/           # Reserved for future sprites & UI icons
├── levels/
│   └── levels.js         # 5 level blueprints, environments, platforms, bridges & geometry utils
├── marble.js             # Rolling marble physics engine & catch-net support
├── bridge.js             # Adjustable bridge decks, span handles & calibration nodes
├── micrometer.js         # Precision micrometer dial (mouse drag, wheel, Shift+WASD)
├── switches.js           # Interactive switches (SW1 Damper, SW2 Laser, SW3 Catch Net) & Release Gate
├── index.html            # Entry HTML page with 16:9 stage, docks, quick keys modal & overlays
├── style.css             # Responsive stage, glassmorphic menus, compact docks & interaction glow
├── script.js             # Core engine loop, unified mouse/keyboard controller & renderer
└── README.md             # Setup and controls guide
```

## Running in VS Code

1. Open this folder (`c:\Users\HP\Desktop\2d game 3`) in **Visual Studio Code**.
2. Install the recommended **Live Server** extension (`ritwickdey.LiveServer`).
3. Open `index.html` and click **Go Live** in the bottom-right status bar (or right-click `index.html` and choose **Open with Live Server**).
4. Alternatively, right-click `index.html` and open it directly in Chrome, Edge, or Firefox — no build tools or local dependencies are required.

## Phase 9 Level 1 Highlights

- **Calm Mountain Tramway Environment (`LVL-01`)**: Morning Glacial Basin sky, snow-capped parallax peaks, pine clusters, mountain chalet, flowing glacial gorge stream, Base & Summit stations, passable central pylon `T1`, haul cable, and tram cabin.
- **Target Calibration Readout & Beginner Tutorial**: Top-center Target Measurement strip and interactive 5-step **Beginner Guide** (`Guide` toggle in top HUD) walk the player through widening Bridge `B1` (`220 px`), lowering the deck (`10.000 mm`), fine-tuning on the Micrometer (`±0.080 mm`), committing `B1-NODE` to `SAFE`, and launching the rolling marble.
- **Complete Playable End-to-End Flow**: Calibrating and committing `B1-NODE` unlocks the Release Gate (`G` / Gate click), sending the marble rolling down the approach ramp, across the calibrated bridge, through Pylon `T1`'s portal arch, and into the **Summit Goal** receiving bay to complete Level 1 and unlock Level 2.

## Controls (Phases 1–8)

### Mouse Click & Drag
- **Hover / Highlight**: Hovering interactive towers, bridge decks, bridge span handles, switches (`SW1`–`SW3`), the Marble Release Gate, or the Micrometer highlights the control, switches the cursor, and displays an action hint.
- **Drag Tower Saddle**: Drag vertically on any pylon saddle (`T1`–`T3`) to calibrate cable height.
- **Drag Bridge Deck / Anchors**: Drag vertically on a bridge deck to adjust height (`deckOffset`), or horizontally on its endpoint anchor handles to adjust bridge span width.
- **Operate Micrometer**: Drag horizontally across the micrometer dial (hold `Shift` for ±1 µm fine drag) or scroll the mouse wheel (`Shift+Wheel` for fine steps).
- **Interactive Switches & Gate**: Click or drag switch levers (`SW1` Sway Damper, `SW2` Guide Laser, `SW3` Catch Net) on the canvas or in the bottom Switches dock; click the Marble Release Gate when all calibration nodes are `SAFE`.

### Keyboard Controls (Conflict-Free)
- **`W` / `S` or `Up` / `Down`**: Adjust selected tower sheave saddle (or Hop/Brake marble when Drive Mode is ON).
- **`A` / `D` or `Left` / `Right`**: Cycle support towers (or Roll marble Left/Right when Drive Mode is ON).
- **`Shift` + `A` / `D` (or `Left` / `Right`)**: Micrometer coarse adjustment (±50 µm).
- **`Shift` + `W` / `S` (or `Up` / `Down`)**: Micrometer fine adjustment (±5 µm).
- **`Z`**: Reset micrometer to zero (`0.000 mm`).
- **`[` / `]`**: Cycle between bridges (`B1`–`B2`).
- **`-` / `=`**: Lower / raise selected bridge deck height.
- **`Q` / `E` & `T` / `Y`**: Narrow / widen bridge span & stiffen / loosen bridge.
- **`K`**: Commit bridge calibration reading to node (`SAFE` / `WARN` / `UNSAFE`).
- **`X` / `F`**: Cycle / toggle active interactive switch (`SW1`–`SW3`).
- **`G`**: Release marble onto the calibrated bridge (only when all nodes are `SAFE`).
- **`J` / `L` / `I` / `B` / `M`**: Roll marble left / right, hop, reset marble, or toggle Drive Mode.
- **`R`**: Restart the active level (works during Gameplay, Pause, and Level Complete).
- **`Enter`**: Dispatch the tram once all towers are aligned and all bridge calibration nodes are `SAFE`.
- **`1` – `5`**: Switch between unlocked level sectors.
- **`?` or `F1`**: Toggle the in-game Keyboard & Mouse Controls cheatsheet.
- **`Space`, `P`, or `Esc`**: Pause / Resume (`Esc` also navigates back from subscreens).
- **`C` / `H`**: Toggle Collision Bounds overlay / System Telemetry HUD.
