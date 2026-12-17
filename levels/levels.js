/**
 * levels/levels.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Level Definitions
 * Phase 12: LVL-04 expanded to Multi-Node Calibration (4 bridges, 2 micrometers,
 * 3 mirrors, 3 checkpoints, crosswind, chain gating, completion system).
 *
 * NOTE: This file contains ONE IIFE. The duplicate Phase-3 IIFE that used to
 * define `GAME_LEVELS` and a 2-argument `getTerrainYAt(terrainPoints, x)` has
 * been removed. `LevelUtils` below accepts BOTH signatures defensively.
 */

(function initializeLevels(globalScope) {
  "use strict";

  const LEVELS = {
    "LVL-01": {
      code: "LVL-01",
      name: "Alpine Valley Crossing",
      subtitle: "Single bridge · introductory calibration",
      biome: "alpine",
      difficulty: 1,
      stations: {
        base:   { x: 120,  width: 96, height: 46, groundY: 540 },
        summit: { x: 1120, width: 96, height: 46, groundY: 340 }
      },
      terrain: {
        type: "alpine",
        points: [
          { x: 0, y: 560 }, { x: 120, y: 540 }, { x: 320, y: 545 },
          { x: 640, y: 545 }, { x: 960, y: 520 }, { x: 1120, y: 340 },
          { x: 1280, y: 320 }
        ]
      },
      bridges: [
        {
          id: "B1", code: "B1",
          x1: 320, x2: 540, y1: 520, y2: 520,
          sag: 14, initialDeckOffset: 38, initialSpanExtra: 0,
          initialStiffness: 0.65, plankColor: "#8b5e34", railColor: "#94a3b8",
          swayPhase: 0.0
        }
      ],
      towers: [
        { id: "T1", x: 260, height: 140, groundY: 560, passableBase: true, archClearance: 64 }
      ],
      platforms: [],
      hazards: [],
      completion: {
        requireAllBridgesSafe: true,
        requireAllMirrorsAligned: false,
        requireAllCheckpoints: false,
        maxLives: 3, timeLimitSec: 180,
        goalX: 1120, goalY: 300,
        title: "Alpine Valley Crossing Calibrated!",
        unlockNext: "LVL-02"
      },
      tutorial: {
        badge: "BEGINNER GUIDE",
        steps: [
          { title: "Widen the Narrow Bridge", text: "Adjust Bridge B1 to match the target width (220 px)." },
          { title: "Set Deck Height", text: "Raise or lower the deck to the target micrometer height." },
          { title: "Commit the Node", text: "Press K or click the node chip to commit." },
          { title: "Release the Marble", text: "Press G to release the marble onto the bridge." },
          { title: "Reach the Summit", text: "Guide the marble to the summit station." }
        ]
      }
    },

    "LVL-02": {
      code: "LVL-02",
      name: "Twin Ridge Ascent",
      subtitle: "Two bridges · dual calibration",
      biome: "alpine",
      difficulty: 2,
      stations: {
        base:   { x: 110,  width: 96, height: 46, groundY: 540 },
        summit: { x: 1160, width: 96, height: 46, groundY: 320 }
      },
      terrain: {
        type: "alpine",
        points: [
          { x: 0, y: 560 }, { x: 110, y: 540 }, { x: 300, y: 545 },
          { x: 520, y: 560 }, { x: 760, y: 560 }, { x: 980, y: 520 },
          { x: 1160, y: 320 }, { x: 1280, y: 300 }
        ]
      },
      bridges: [
        { id: "B1", code: "B1", x1: 300, x2: 500, y1: 520, y2: 520, sag: 14,
          initialDeckOffset: 36, initialSpanExtra: 0, initialStiffness: 0.65,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 0.0 },
        { id: "B2", code: "B2", x1: 760, x2: 990, y1: 500, y2: 500, sag: 16,
          initialDeckOffset: 42, initialSpanExtra: 0, initialStiffness: 0.58,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 1.2 }
      ],
      towers: [
        { id: "T1", x: 260, height: 140, groundY: 560, passableBase: true, archClearance: 64 },
        { id: "T2", x: 720, height: 150, groundY: 560, passableBase: true, archClearance: 64 }
      ],
      platforms: [
        { id: "P1", currentX: 620, currentY: 470, width: 80 }
      ],
      hazards: [],
      completion: {
        requireAllBridgesSafe: true,
        requireAllMirrorsAligned: false,
        requireAllCheckpoints: false,
        maxLives: 3, timeLimitSec: 200,
        goalX: 1160, goalY: 280,
        title: "Twin Ridge Ascent Calibrated!",
        unlockNext: "LVL-03"
      }
    },

    "LVL-03": {
      code: "LVL-03",
      name: "Windy Pass",
      subtitle: "Two bridges · crosswind",
      biome: "windy",
      difficulty: 3,
      stations: {
        base:   { x: 130,  width: 96, height: 46, groundY: 540 },
        summit: { x: 1160, width: 96, height: 46, groundY: 320 }
      },
      terrain: {
        type: "alpine",
        points: [
          { x: 0, y: 560 }, { x: 130, y: 540 }, { x: 320, y: 545 },
          { x: 560, y: 560 }, { x: 800, y: 560 }, { x: 1000, y: 520 },
          { x: 1160, y: 320 }, { x: 1280, y: 300 }
        ]
      },
      bridges: [
        { id: "B1", code: "B1", x1: 320, x2: 544, y1: 520, y2: 520, sag: 15,
          initialDeckOffset: 40, initialSpanExtra: 0, initialStiffness: 0.45,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 0.0 },
        { id: "B2", code: "B2", x1: 780, x2: 1010, y1: 500, y2: 500, sag: 17,
          initialDeckOffset: 44, initialSpanExtra: 0, initialStiffness: 0.45,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 1.4 }
      ],
      towers: [
        { id: "T1", x: 280, height: 140, groundY: 560, passableBase: true, archClearance: 64 },
        { id: "T2", x: 740, height: 150, groundY: 560, passableBase: true, archClearance: 64 }
      ],
      platforms: [
        { id: "P1", currentX: 650, currentY: 470, width: 90 }
      ],
      hazards: [],
      wind: {
        enabled: true, baseSpeed: 3.4, gustAmplitude: 1.6, gustPeriod: 6.0,
        accelX: -110,
        zones: [{ x1: 300, x2: 1000, accelX: -140, label: "Windy Pass" }],
        safeWindow: { period: 13, duration: 5.0, phase: 2.0 }
      },
      completion: {
        requireAllBridgesSafe: true,
        requireAllMirrorsAligned: false,
        requireAllCheckpoints: false,
        maxLives: 3, timeLimitSec: 220,
        goalX: 1160, goalY: 280,
        title: "Windy Pass Calibrated!",
        unlockNext: "LVL-04"
      }
    },

    /* ======================================================================
       PHASE 12 · LVL-04 · MULTI-NODE CALIBRATION
       ====================================================================== */
    "LVL-04": {
      code: "LVL-04",
      name: "Deep Canyon Catwalk",
      subtitle: "Multi-Node Calibration · 4 Bridges · 2 Micrometers · 3 Mirrors",
      biome: "canyon",
      difficulty: 4,
      phase: 12,

      stations: {
        base:   { x: 120,  width: 96, height: 46, groundY: 540 },
        summit: { x: 1160, width: 96, height: 46, groundY: 300 }
      },

      terrain: {
        type: "canyon",
        points: [
          { x: 0,    y: 560 }, { x: 120,  y: 540 }, { x: 220,  y: 545 },
          { x: 300,  y: 600 }, { x: 380,  y: 660 }, { x: 470,  y: 690 },
          { x: 560,  y: 660 }, { x: 620,  y: 590 }, { x: 660,  y: 540 },
          { x: 700,  y: 590 }, { x: 760,  y: 660 }, { x: 850,  y: 690 },
          { x: 940,  y: 640 }, { x: 1020, y: 540 }, { x: 1100, y: 420 },
          { x: 1160, y: 300 }, { x: 1280, y: 280 }
        ]
      },

      bridges: [
        {
          id: "B1", code: "B1",
          x1: 210, x2: 430, y1: 520, y2: 520, sag: 14,
          initialDeckOffset: 32, initialSpanExtra: 0, initialStiffness: 0.62,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 0.0,
          chainGroup: "WEST", chainOrder: 1
        },
        {
          id: "B2", code: "B2",
          x1: 470, x2: 640, y1: 530, y2: 530, sag: 16,
          initialDeckOffset: 40, initialSpanExtra: 0, initialStiffness: 0.55,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 1.1,
          chainGroup: "WEST", chainOrder: 2
        },
        {
          id: "B3", code: "B3",
          x1: 700, x2: 880, y1: 520, y2: 520, sag: 15,
          initialDeckOffset: 36, initialSpanExtra: 0, initialStiffness: 0.58,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 2.2,
          chainGroup: "EAST", chainOrder: 1
        },
        {
          id: "B4", code: "B4",
          x1: 920, x2: 1100, y1: 480, y2: 480, sag: 18,
          initialDeckOffset: 44, initialSpanExtra: 0, initialStiffness: 0.50,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 3.3,
          chainGroup: "EAST", chainOrder: 2
        }
      ],

      towers: [
        { id: "T1", x: 300, height: 150, groundY: 600, passableBase: true, archClearance: 70 },
        { id: "T2", x: 690, height: 170, groundY: 590, passableBase: true, archClearance: 70 },
        { id: "T3", x: 1000, height: 200, groundY: 520, passableBase: true, archClearance: 70 }
      ],

      checkpoints: [
        { id: "CP1", x: 440, y: 470, label: "West Ridge Gate" },
        { id: "CP2", x: 670, y: 470, label: "Central Spire Gate" },
        { id: "CP3", x: 900, y: 430, label: "East Span Gate" }
      ],

      micrometers: [
        { id: "M1", label: "West Chain Micrometer", chainGroup: "WEST", bridgeIds: ["B1", "B2"], stepMm: 0.005 },
        { id: "M2", label: "East Chain Micrometer", chainGroup: "EAST", bridgeIds: ["B3", "B4"], stepMm: 0.005 }
      ],

      mirrors: [
        { id: "MP1", x: 520, y: 360, baseAngle: 0, stepDeg: 45, targetDeg: 45,  switchId: "SW2" },
        { id: "MP2", x: 780, y: 340, baseAngle: 0, stepDeg: 45, targetDeg: 90,  switchId: "SW2" },
        { id: "MP3", x: 1040, y: 300, baseAngle: 0, stepDeg: 45, targetDeg: 135, switchId: "SW2" }
      ],

      barrier: {
        id: "OPT-BARRIER",
        x: 640,
        topY: 200,
        bottomY: 560,
        requiredMirrors: 3,
        label: "Optical Barrier — align MP1–MP3 (45°/90°/135°)"
      },

      wind: {
        enabled: true,
        baseSpeed: 3.6,
        gustAmplitude: 1.8,
        gustPeriod: 6.5,
        accelX: -145,
        zones: [
          { x1: 430, x2: 660, accelX: -185, label: "Central Canyon Gale" },
          { x1: 880, x2: 1080, accelX: -120, label: "East Ridge Crosswind" }
        ],
        safeWindow: { period: 14, duration: 5.2, phase: 3.0 }
      },

      hazards: [
        { id: "HZ1", x1: 560, x2: 620, killY: 660, label: "Canyon Chasm" },
        { id: "HZ2", x1: 820, x2: 880, killY: 670, label: "Spire Drop" }
      ],

      platforms: [
        { id: "P1", currentX: 660, currentY: 470, width: 70 },
        { id: "P2", currentX: 900, currentY: 430, width: 60 }
      ],

      completion: {
        requireAllBridgesSafe: true,
        requireAllMirrorsAligned: true,
        requireAllCheckpoints: true,
        maxLives: 3,
        timeLimitSec: 240,
        goalX: 1160,
        goalY: 260,
        title: "Deep Canyon Catwalk Calibrated!",
        unlockNext: "LVL-05"
      },

      tutorial: {
        badge: "PHASE 12 · MULTI-NODE",
        steps: [
          { title: "Calibrate Bridge B1", text: "Match B1 width and deck height to its target." },
          { title: "Calibrate Bridge B2", text: "B2 unlocks only after B1 is SAFE (WEST chain)." },
          { title: "Calibrate Bridge B3", text: "Match B3 to its target using Micrometer 2." },
          { title: "Calibrate Bridge B4", text: "B4 unlocks after B3 is SAFE (EAST chain)." },
          { title: "Align Mirrors", text: "Rotate MP1–MP3 to 45°/90°/135° to drop the Optical Barrier." },
          { title: "Release the Marble", text: "All 4 nodes SAFE + 3 mirrors aligned → release and reach the summit." }
        ]
      }
    },

    "LVL-05": {
      code: "LVL-05",
      name: "Storm Gale Trestle",
      subtitle: "Single bridge · storm survival",
      biome: "storm",
      difficulty: 5,
      stations: {
        base:   { x: 130,  width: 96, height: 46, groundY: 540 },
        summit: { x: 1160, width: 96, height: 46, groundY: 300 }
      },
      terrain: {
        type: "alpine",
        points: [
          { x: 0, y: 560 }, { x: 130, y: 540 }, { x: 320, y: 545 },
          { x: 560, y: 560 }, { x: 800, y: 560 }, { x: 1000, y: 520 },
          { x: 1160, y: 300 }, { x: 1280, y: 280 }
        ]
      },
      bridges: [
        { id: "B1", code: "B1", x1: 320, x2: 620, y1: 520, y2: 520, sag: 18,
          initialDeckOffset: 46, initialSpanExtra: 0, initialStiffness: 0.40,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 0.0 }
      ],
      towers: [
        { id: "T1", x: 280, height: 150, groundY: 560, passableBase: true, archClearance: 64 }
      ],
      platforms: [
        { id: "P1", currentX: 760, currentY: 460, width: 90 }
      ],
      hazards: [],
      wind: {
        enabled: true, baseSpeed: 4.2, gustAmplitude: 2.2, gustPeriod: 5.5,
        accelX: -160,
        zones: [{ x1: 300, x2: 800, accelX: -200, label: "Storm Gale" }],
        safeWindow: { period: 12, duration: 4.0, phase: 1.5 }
      },
      completion: {
        requireAllBridgesSafe: true,
        requireAllMirrorsAligned: false,
        requireAllCheckpoints: false,
        maxLives: 3, timeLimitSec: 240,
        goalX: 1160, goalY: 260,
        title: "Storm Gale Trestle Calibrated!",
        unlockNext: null
      }
    }
  };

  const ORDER = ["LVL-01", "LVL-02", "LVL-03", "LVL-04", "LVL-05"];

  // ---------------------------------------------------------------------------
  // LevelUtils — defensive, dual-signature helpers.
  //
  // getTerrainYAt(arg1, x):
  //   • If arg1 is a level object with .terrain.points  → use those points.
  //   • If arg1 is an array of {x,y}                    → use it directly.
  //   • If arg1 is a level code string                  → look up LEVELS[arg1].
  // getBridgeYAt(bridge, x):
  //   • Supports both {y1,y2,sag} and {fixedY1,fixedY2,sag} shapes.
  // ---------------------------------------------------------------------------
  function resolveTerrainPoints(arg1) {
    if (!arg1) return null;
    if (Array.isArray(arg1)) return arg1;
    if (typeof arg1 === "string") {
      const lvl = LEVELS[arg1];
      return lvl && lvl.terrain && Array.isArray(lvl.terrain.points) ? lvl.terrain.points : null;
    }
    if (arg1.terrain && Array.isArray(arg1.terrain.points)) return arg1.terrain.points;
    if (Array.isArray(arg1.terrainPoints)) return arg1.terrainPoints;
    return null;
  }

  function getTerrainYAt(arg1, x) {
    const pts = resolveTerrainPoints(arg1);
    if (!pts || pts.length === 0) return 560;
    if (x <= pts[0].x) return pts[0].y;
    const last = pts.length - 1;
    if (x >= pts[last].x) return pts[last].y;
    for (let i = 0; i < last; i += 1) {
      const a = pts[i], b = pts[i + 1];
      if (x >= a.x && x <= b.x) {
        const t = (x - a.x) / Math.max(1, b.x - a.x);
        return a.y + (b.y - a.y) * t;
      }
    }
    return pts[last].y;
  }

  function getBridgeYAt(bridge, x, swayOffsetY) {
    if (!bridge) return 560;
    const sway = typeof swayOffsetY === "number" ? swayOffsetY : 0;
    const x1 = bridge.x1;
    const x2 = bridge.x2;
    if (typeof x1 !== "number" || typeof x2 !== "number") return 560;
    const y1 = typeof bridge.y1 === "number" ? bridge.y1
             : (typeof bridge.fixedY1 === "number" ? bridge.fixedY1 : 560);
    const y2 = typeof bridge.y2 === "number" ? bridge.y2
             : (typeof bridge.fixedY2 === "number" ? bridge.fixedY2 : y1);
    if (x < x1 || x > x2) return Math.min(y1, y2);
    const t = Math.max(0, Math.min(1, (x - x1) / Math.max(1, x2 - x1)));
    const midY = (y1 + y2) * 0.5 + (bridge.sag || 0);
    return (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * midY + t * t * y2 + sway;
  }

  function getTerrainNormalAt(arg1, x) {
    const pts = resolveTerrainPoints(arg1);
    if (!pts || pts.length < 2) return { nx: 0, ny: -1, slopeAngle: 0 };
    const last = pts.length - 1;
    let p1 = pts[0], p2 = pts[1];
    if (x >= pts[last].x) { p1 = pts[last - 1]; p2 = pts[last]; }
    else {
      for (let i = 0; i < last; i += 1) {
        if (x >= pts[i].x && x <= pts[i + 1].x) { p1 = pts[i]; p2 = pts[i + 1]; break; }
      }
    }
    const dx = p2.x - p1.x || 1;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    return { nx: dy / len, ny: -dx / len, slopeAngle: Math.atan2(dy, dx) };
  }

  // ---------------------------------------------------------------------------
  // Exports
  // ---------------------------------------------------------------------------
  globalScope.LEVELS = LEVELS;
  globalScope.LEVEL_ORDER = ORDER;
  globalScope.LevelUtils = {
    getLevel(code) { return LEVELS[code] || LEVELS["LVL-01"]; },
    getTerrainYAt,
    getTerrainNormalAt,
    getBridgeYAt
  };

  // Back-compat: some older code paths may still read `GAME_LEVELS` as an array.
  // Provide a derived array view (does NOT overwrite LEVELS).
  globalScope.GAME_LEVELS = ORDER.map((code) => LEVELS[code]);

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      LEVELS, LEVEL_ORDER: ORDER,
      GAME_LEVELS: globalScope.GAME_LEVELS,
      LevelUtils: globalScope.LevelUtils
    };
  }
})(typeof window !== "undefined" ? window : globalThis);