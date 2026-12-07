# Cable-Sheave Calibration Challenge (Phase 8: Keyboard & Mouse Interaction)

A single-screen 2D HTML5 Canvas educational puzzle game set across high-altitude mountain tramways. Preserves Phases 1–7 (5 alpine biomes, offscreen parallax caching, rolling marble physics, adjustable bridges, micrometer thimble precision, and bridge calibration nodes) while adding full Phase 8 keyboard and mouse interaction, interactive world switches, interaction highlighting, conflict-free controls, and `R` level restart.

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

## Phase 3 Environment Highlights

- **5 Distinct Level Environments**: Morning Glacial Basin (`LVL-01`), Golden Pine Ridges (`LVL-02`), Alpenglow Granite Pass (`LVL-03`), Misty Deep Canyon (`LVL-04`), and High-Altitude Storm Gale (`LVL-05`).
- **Multi-Layer Parallax Depth & Offscreen Caching**: Distant sunlit peaks, mid-far ridges, drifting clouds, conifer ridges, atmospheric mist, and foreground terrain are cached into offscreen HiDPI layer buffers for smooth 60 FPS rendering.
- **Suspended Platforms & Narrow Bridges**: Grounded alpine suspension bridges and wind-swaying observation/maintenance platforms integrated across all five sectors.
- **Collision Compatibility**: Terrain polylines, terminal stations, towers, movable sheave saddles, suspended platforms, narrow bridges, boulders, beacons, cables, and the tram cabin all expose synchronized bounding boxes and geometry query helpers (`CableSheaveApp.collision`). Toggle visual collider bounds anytime with **`C`** or in **Settings**.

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
- **`Shift` + `A` / `D` (or `Left` / `Right`)**: Micrometer coarse adjustment (±10 µm).
- **`Shift` + `W` / `S` (or `Up` / `Down`)**: Micrometer fine adjustment (±1 µm).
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
