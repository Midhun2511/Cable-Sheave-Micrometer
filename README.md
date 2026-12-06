# Cable-Sheave Calibration Challenge (Phase 2: Main Menu & Navigation)

A single-screen 2D HTML5 Canvas educational puzzle game set across high-altitude mountain tramways. Phase 2 builds on the Phase 1 simulation foundation with an interactive Main Menu, JS state-driven screen navigation, 5 progressively unlocked mountain sectors, live background tramway scenery, hover/click audio-visual effects, Settings, Instructions, and a working Pause Menu.

## Folder Structure

```text
.
├── .vscode/
│   └── extensions.json   # Recommends Live Server for quick browser preview
├── assets/
│   ├── audio/            # Reserved for external audio assets (Web Audio SFX built in)
│   └── images/           # Reserved for future sprites & UI icons
├── levels/
│   └── levels.js         # Blueprints for Levels 1-5 and terrain height utilities
├── index.html            # Entry HTML page with 16:9 stage & screen overlays
├── style.css             # Responsive stage, glassmorphic menus, hover & click effects
├── script.js             # Screen state machine, level locking, engine loop & renderer
└── README.md             # Setup and controls guide
```

## Running in VS Code

1. Open this folder (`c:\Users\HP\Desktop\2d game 3`) in **Visual Studio Code**.
2. Install the recommended **Live Server** extension (`ritwickdey.LiveServer`).
3. Open `index.html` and click **Go Live** in the bottom-right status bar (or right-click `index.html` and choose **Open with Live Server**).
4. Alternatively, right-click `index.html` and open it directly in Chrome, Edge, or Firefox — no build tools or local dependencies are required.

## Phase 2 Screens & Navigation

- **Main Menu (`MAIN_MENU`)**: Displays **Cable-Sheave Calibration Challenge** over live animated mountain tramway scenery with **Play**, **Level Selection**, **Instructions**, **Settings**, and **Exit** buttons.
- **Level Selection (`LEVEL_SELECT`)**: Shows all **5 playable sectors** (`LVL-01` through `LVL-05`). Levels 2–5 stay **locked** until the preceding sector is completed.
- **Instructions (`INSTRUCTIONS`)**: Explains sheave calibration physics, controls, and color-coded alignment tolerances.
- **Settings (`SETTINGS`)**: Toggle UI/calibration sound effects, master volume, default Telemetry HUD, engineering crosshair, reduced motion, or reset saved progression.
- **Pause Menu (`PAUSED`)**: Press `Esc`, `Space`, `P`, or click `Pause`/`Menu` during gameplay to Resume, Restart Level, switch to Level Selection, view Instructions/Settings, or return to Main Menu.
- **Exit (`EXIT`)**: Cleanly transitions to a standby exit screen with a shortcut back to the Main Menu.

## Controls (Phase 1 Preserved + Phase 2 Additions)

- **Mouse Move / Click**: Inspect pointer coordinates on the canvas, select a support tower (`T1`–`T3`), or drag its sheave saddle vertically.
- **`1` – `5` (or `L1`–`L5` buttons)**: Switch between unlocked level layouts.
- **`A` / `D` or `Left` / `Right`**: Cycle through support towers in the active level.
- **`W` / `S` or `Up` / `Down` (or `▲`/`▼` dock buttons)**: Adjust the selected tower's sheave saddle height toward the target guide band.
- **`Enter` (or `Dispatch Tram` button)**: Once all towers are within tolerance, dispatch the tram to complete the sector and unlock the next level.
- **`Space`, `P`, or `Esc`**: Open / resume the Pause Menu (and `Esc` navigates back from subscreens).
- **`R`**: Reset the active level state.
- **`H`**: Toggle the on-canvas System Telemetry panel.
