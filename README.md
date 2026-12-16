# Cable-Sheave Calibration Challenge (Phase 11: Level 3 – Crosswind Challenge)

A single-screen 2D HTML5 Canvas educational puzzle game set across high-altitude mountain tramways. Features complete playable sectors for **Level 1 – Beginner Calibration (`LVL-01`)**, **Level 2 – Mirror Switch Challenge (`LVL-02`)**, and **Level 3 – Crosswind Challenge (`LVL-03`: Gale-Swept Granite Ridge)** adding cyclical horizontal crosswind gusts, dynamic suspended cable sway, wind-perturbed bridge calibration, wind direction/strength & safe timing window indicators, and full win/lose states.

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
├── micrometer.js       # Dual precision micrometer dials (M1/M2; mouse drag, wheel, Shift+WASD)
├── mirrors.js            # Optical laser emitter, rotating +45° mirror panels, sensor & barrier
├── switches.js           # Interactive switches (utility & +45° mirror toggles) & Release Gate
├── wind.js               # Horizontal crosswind cycles, cable sway, bridge motion & timing HUD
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

## Phase 10 Level 2 Highlights (`LVL-02`: Mirror Switch Challenge)

- **Golden Pine Ridges Environment**: New mountain tramway sector with dual gorge bridges (`B1`: `200 px` @ `10.000 mm`, `B2`: `230 px` @ `12.000 mm`), an **Optical Emitter**, **Optical Sensor**, **Optical Barrier Gate**, and an **East Canyon Trench** requiring a timed marble hop (`I`).
- **Rotating Mirror Panels (`MP1`–`MP3`) & Exact `+45°` Switches**: Toggling `SW1`–`SW3` (canvas switch, dock pill, `F`, or `Toggle` button) rotates its connected mirror panel **exactly `+45°`** per activation, updating the panel visually with protractor ticks and live laser beam reflections (`MP1: 135°`, `MP2: 135°`, `MP3: 45°` energize the Optical Sensor and open the Optical Barrier).
- **Dual Micrometer Dock (`M1` & `M2`)**: Calibrating both `B1-NODE` (`M1`) and `B2-NODE` (`M2`) to `SAFE` unlocks marble release.
- **Complete Win & Lose System**: `LVL-02` tracks **3 crossing lives** and a **180-second timer**. Falling into a gorge/trench or hitting a closed optical barrier deducts 1 life; losing all 3 lives or letting time expire triggers the **Level Failed** modal with instant Retry (`R`). Reaching the Summit Goal with both bridges calibrated and the optical barrier open wins `LVL-02` and unlocks `LVL-03`.

## Phase 11 Level 3 Highlights (`LVL-03`: Crosswind Challenge)

- **Windy Alpine Environment & Cable Sway**: Cyclical crosswinds sweep across a storm-swept ridge, bowing suspended tram haul cables and swaying the tram cabin and bridge decks dynamically (`wind.js`).
- **Wind Indicators & Safe Timing Windows**: Live windsock/vane mast, animated canyon wind ribbons, top HUD (`CROSSWIND` + `TIMING WINDOW`), and a canvas wind banner show wind direction (`←`/`→`), speed (`m/s`), Beaufort bars, and **Safe Launch Window** countdowns.
- **Calibration Under Changing Wind**: Un-damped gusts oscillate bridge deck loads (`B1`: `224 px` @ `10.500 mm`, `B2`: `230 px` @ `12.000 mm`) until stabilized with **`SW1` Sway Damper (`F`)**, bridge stiffness (`T`), or calm wind phases.
- **Crosswind Marble Physics & Win/Lose**: Horizontal wind pushes rolling and airborne marbles (`-365 px/s²` headwind gale vs gentle `+44 px/s²` Safe Window tailwind). Launch during the green **SAFE WINDOW** and hop (`I`) across the Wind Chasm into `SUMMIT GOAL` to unlock `LVL-04` (`3` lives, `180s` timer).

## Controls (Phases 1–10)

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
- **`R`**: Restart the active level (works during Gameplay, Pause, Level Complete, and Level Failed).
- **`Enter`**: Dispatch the tram once all towers are aligned and all bridge calibration nodes are `SAFE`.
- **`1` – `5`**: Switch between unlocked level sectors.
- **`?` or `F1`**: Toggle the in-game Keyboard & Mouse Controls cheatsheet.
- **`Space`, `P`, or `Esc`**: Pause / Resume (`Esc` also navigates back from subscreens).
- **`C` / `H`**: Toggle Collision Bounds overlay / System Telemetry HUD.
