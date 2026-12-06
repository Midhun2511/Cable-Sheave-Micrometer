# Cable-Sheave Calibration Challenge (Phase 1: Project Setup)

A single-screen 2D HTML5 Canvas game foundation set across high-altitude mountain tramways. Phase 1 establishes the responsive viewport, `requestAnimationFrame` loop, state management, keyboard/mouse input pipeline, layered mountain tramway scenery, and a scalable 5-level architecture.

## Folder Structure

```text
.
├── .vscode/
│   └── extensions.json   # Recommends Live Server for quick browser preview
├── assets/
│   ├── audio/            # Reserved for future sound effects
│   └── images/           # Reserved for future sprites & UI icons
├── levels/
│   └── levels.js         # Blueprints for Levels 1-5 and terrain height utilities
├── index.html            # Entry HTML page with responsive 16:9 stage
├── style.css             # Responsive container and HUD overlay styles
├── script.js             # Game state, input listeners, game loop, and renderer
└── README.md             # Setup and controls guide
```

## Running in VS Code

1. Open this folder (`c:\Users\HP\Desktop\2d game 3`) in **Visual Studio Code**.
2. Install the recommended **Live Server** extension (`ritwickdey.LiveServer`).
3. Open `index.html` and click **Go Live** in the bottom-right status bar (or right-click `index.html` and choose **Open with Live Server**).
4. Alternatively, right-click `index.html` and open it directly in Chrome, Edge, or Firefox — no build tools or local dependencies are required.

## Phase 1 Controls

- **Mouse Move / Click**: Inspect pointer coordinates on the canvas and select a support tower (`T1`–`T3`).
- **`1` – `5` (or `L1`–`L5` buttons)**: Preview all 5 level terrain & tower layouts.
- **`A` / `D` or `Left` / `Right`**: Cycle through support towers in the active level.
- **`W` / `S` or `Up` / `Down`**: Test adjusting the selected tower's sheave saddle height.
- **`Space` or `P`**: Pause / resume the simulation loop.
- **`R`**: Reset the active level state.
- **`H`**: Toggle the on-canvas System Telemetry panel.
