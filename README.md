# Cable-Sheave Calibration Challenge (Phase 3: Mountain Tramway Environment)

A single-screen 2D HTML5 Canvas educational puzzle game set across high-altitude mountain tramways. Phase 3 expands the world with distinct 5-level alpine environment themes, multi-layer parallax mountain depth, suspended platforms, narrow suspension bridges, dynamic weather particles, offscreen canvas caching, and standardized collision descriptors for all world objects.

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
├── index.html            # Entry HTML page with 16:9 stage & screen overlays
├── style.css             # Responsive stage, glassmorphic menus, hover & click effects
├── script.js             # Engine loop, multi-layer cached renderer, collision API & UI state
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

## Controls (Phase 1 & 2 Preserved + Phase 3)

- **Mouse Move / Click**: Inspect pointer coordinates, select a support tower (`T1`–`T3`), or drag its sheave saddle vertically.
- **`1` – `5` (or `L1`–`L5` buttons)**: Switch between unlocked level sectors.
- **`A` / `D` or `Left` / `Right`**: Cycle through support towers in the active level.
- **`W` / `S` or `Up` / `Down` (or `▲`/`▼` dock buttons)**: Adjust the selected tower's sheave saddle height toward the target guide band.
- **`Enter` (or `Dispatch Tram` button)**: Dispatch the tram once all towers are aligned to complete the sector and unlock the next level.
- **`Space`, `P`, or `Esc`**: Open / resume the Pause Menu (`Esc` also navigates back from subscreens).
- **`C`**: Toggle live Collision Bounds Overlay.
- **`R`**: Reset the active level state.
- **`H`**: Toggle the on-canvas System Telemetry panel.
