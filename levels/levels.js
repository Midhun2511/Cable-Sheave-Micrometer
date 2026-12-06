/**
 * levels/levels.js
 * -----------------------------------------------------------------------------
 * Scalable data-driven level architecture for Cable-Sheave Calibration Challenge.
 * Preserves structured blueprints for 5 playable levels (Levels 1-5) using a
 * fixed 1280 x 720 logical coordinate system.
 *
 * Loaded as a standard browser script before script.js so the project runs both
 * on VS Code Live Server (http://) and directly via local file (file://).
 */

(function attachLevelCatalog(globalScope) {
  "use strict";

  /**
   * Computes the interpolated ground Y coordinate along a terrain polyline.
   * Ensures towers and stations always anchor cleanly to the mountain contour.
   *
   * @param {Array<{x: number, y: number}>} terrainPoints
   * @param {number} x
   * @returns {number}
   */
  function getTerrainYAt(terrainPoints, x) {
    if (!Array.isArray(terrainPoints) || terrainPoints.length === 0) {
      return 600;
    }
    if (x <= terrainPoints[0].x) {
      return terrainPoints[0].y;
    }
    const lastIndex = terrainPoints.length - 1;
    if (x >= terrainPoints[lastIndex].x) {
      return terrainPoints[lastIndex].y;
    }

    for (let i = 0; i < lastIndex; i += 1) {
      const p1 = terrainPoints[i];
      const p2 = terrainPoints[i + 1];
      if (x >= p1.x && x <= p2.x) {
        const span = p2.x - p1.x || 1;
        const ratio = (x - p1.x) / span;
        return p1.y + (p2.y - p1.y) * ratio;
      }
    }

    return terrainPoints[lastIndex].y;
  }

  /**
   * Five structured level blueprints designed for Phase 1 setup and ready for
   * Phase 2+ calibration physics, cable tensioning, and scoring logic.
   */
  const GAME_LEVELS = [
    {
      id: 1,
      code: "LVL-01",
      name: "Alpine Valley Crossing",
      subtitle: "Single-tower alignment over a calm glacial basin",
      difficulty: "Apprentice",
      parTimeSeconds: 45,
      environment: {
        skyTop: "#153254",
        skyMid: "#3c6e9c",
        skyBottom: "#c4dceb",
        sunColor: "rgba(255, 232, 184, 0.92)",
        farPeakColor: "#537291",
        midRidgeColor: "#28435b",
        terrainTopColor: "#465969",
        terrainBottomColor: "#1d2934",
        snowCapColor: "#eef5fa",
        windSpeedMs: 2.0,
        windDirection: 1,
        cloudTint: "rgba(255, 255, 255, 0.72)"
      },
      stations: {
        base: { x: 120, width: 112, height: 54, bullwheelRadius: 18, label: "BASE" },
        summit: { x: 1150, width: 108, height: 50, bullwheelRadius: 18, label: "SUMMIT" }
      },
      terrainPoints: [
        { x: 0, y: 545 },
        { x: 180, y: 545 },
        { x: 360, y: 595 },
        { x: 640, y: 615 },
        { x: 880, y: 495 },
        { x: 1080, y: 310 },
        { x: 1280, y: 295 }
      ],
      towers: [
        {
          id: "T1",
          x: 640,
          height: 225,
          sheaveCount: 3,
          sheaveRadius: 8,
          initialOffsetY: -12,
          targetOffsetY: 0,
          minOffsetY: -38,
          maxOffsetY: 38,
          toleranceY: 6
        }
      ],
      cable: {
        baseTensionKN: 48,
        minTensionKN: 30,
        maxTensionKN: 75,
        targetTensionKN: 50,
        sagFactor: 14,
        cabinMassKg: 1400
      },
      objectives: {
        maxDeflectionDeg: 8,
        description: "Align Tower T1 sheaves with the haul cable profile."
      }
    },
    {
      id: 2,
      code: "LVL-02",
      name: "Twin Ridge Ascent",
      subtitle: "Balance two support pylons across rolling pine ridges",
      difficulty: "Technician",
      parTimeSeconds: 60,
      environment: {
        skyTop: "#132c4a",
        skyMid: "#36658f",
        skyBottom: "#bad5e6",
        sunColor: "rgba(255, 224, 168, 0.9)",
        farPeakColor: "#4b6987",
        midRidgeColor: "#233c52",
        terrainTopColor: "#3f5363",
        terrainBottomColor: "#1a2530",
        snowCapColor: "#e8f2f9",
        windSpeedMs: 4.5,
        windDirection: 1,
        cloudTint: "rgba(250, 252, 255, 0.68)"
      },
      stations: {
        base: { x: 115, width: 112, height: 54, bullwheelRadius: 18, label: "BASE" },
        summit: { x: 1160, width: 108, height: 50, bullwheelRadius: 18, label: "SUMMIT" }
      },
      terrainPoints: [
        { x: 0, y: 565 },
        { x: 180, y: 565 },
        { x: 340, y: 520 },
        { x: 470, y: 485 },
        { x: 640, y: 565 },
        { x: 835, y: 435 },
        { x: 1020, y: 345 },
        { x: 1110, y: 268 },
        { x: 1280, y: 255 }
      ],
      towers: [
        {
          id: "T1",
          x: 470,
          height: 95,
          sheaveCount: 3,
          sheaveRadius: 8,
          initialOffsetY: 14,
          targetOffsetY: 0,
          minOffsetY: -36,
          maxOffsetY: 36,
          toleranceY: 5
        },
        {
          id: "T2",
          x: 835,
          height: 115,
          sheaveCount: 4,
          sheaveRadius: 8,
          initialOffsetY: -16,
          targetOffsetY: 0,
          minOffsetY: -36,
          maxOffsetY: 36,
          toleranceY: 5
        }
      ],
      cable: {
        baseTensionKN: 54,
        minTensionKN: 35,
        maxTensionKN: 85,
        targetTensionKN: 58,
        sagFactor: 13,
        cabinMassKg: 1650
      },
      objectives: {
        maxDeflectionDeg: 7,
        description: "Synchronize Twin Ridge roller batteries for smooth transition."
      }
    },
    {
      id: 3,
      code: "LVL-03",
      name: "Steep Granite Climb",
      subtitle: "High-incline tramway requiring elevated cable tension",
      difficulty: "Engineer",
      parTimeSeconds: 75,
      environment: {
        skyTop: "#1a2844",
        skyMid: "#475c82",
        skyBottom: "#d7c8cf",
        sunColor: "rgba(255, 206, 152, 0.88)",
        farPeakColor: "#575f7b",
        midRidgeColor: "#2d384f",
        terrainTopColor: "#4b5161",
        terrainBottomColor: "#1d212b",
        snowCapColor: "#f2edf2",
        windSpeedMs: 7.5,
        windDirection: -1,
        cloudTint: "rgba(255, 244, 240, 0.64)"
      },
      stations: {
        base: { x: 110, width: 112, height: 54, bullwheelRadius: 18, label: "BASE" },
        summit: { x: 1165, width: 108, height: 50, bullwheelRadius: 18, label: "SUMMIT" }
      },
      terrainPoints: [
        { x: 0, y: 595 },
        { x: 185, y: 595 },
        { x: 420, y: 535 },
        { x: 630, y: 455 },
        { x: 805, y: 375 },
        { x: 1010, y: 275 },
        { x: 1115, y: 212 },
        { x: 1280, y: 200 }
      ],
      towers: [
        {
          id: "T1",
          x: 420,
          height: 105,
          sheaveCount: 4,
          sheaveRadius: 7.5,
          initialOffsetY: -18,
          targetOffsetY: 0,
          minOffsetY: -34,
          maxOffsetY: 34,
          toleranceY: 4.5
        },
        {
          id: "T2",
          x: 805,
          height: 100,
          sheaveCount: 4,
          sheaveRadius: 7.5,
          initialOffsetY: 18,
          targetOffsetY: 0,
          minOffsetY: -34,
          maxOffsetY: 34,
          toleranceY: 4.5
        }
      ],
      cable: {
        baseTensionKN: 64,
        minTensionKN: 45,
        maxTensionKN: 95,
        targetTensionKN: 70,
        sagFactor: 11,
        cabinMassKg: 1850
      },
      objectives: {
        maxDeflectionDeg: 6,
        description: "Compensate for steep grade load across granite pylons."
      }
    },
    {
      id: 4,
      code: "LVL-04",
      name: "Deep Gorge Span",
      subtitle: "Three-tower calibration spanning a suspended canyon pylon",
      difficulty: "Senior Engineer",
      parTimeSeconds: 90,
      environment: {
        skyTop: "#10253b",
        skyMid: "#295477",
        skyBottom: "#9ec4d8",
        sunColor: "rgba(255, 229, 178, 0.86)",
        farPeakColor: "#425f7a",
        midRidgeColor: "#1f3548",
        terrainTopColor: "#394d5c",
        terrainBottomColor: "#141f28",
        snowCapColor: "#e6f1f8",
        windSpeedMs: 11.5,
        windDirection: 1,
        cloudTint: "rgba(240, 248, 255, 0.65)"
      },
      stations: {
        base: { x: 105, width: 112, height: 54, bullwheelRadius: 18, label: "BASE" },
        summit: { x: 1170, width: 108, height: 50, bullwheelRadius: 18, label: "SUMMIT" }
      },
      terrainPoints: [
        { x: 0, y: 525 },
        { x: 180, y: 525 },
        { x: 345, y: 495 },
        { x: 485, y: 655 },
        { x: 640, y: 675 },
        { x: 790, y: 625 },
        { x: 940, y: 395 },
        { x: 1115, y: 238 },
        { x: 1280, y: 225 }
      ],
      towers: [
        {
          id: "T1",
          x: 345,
          height: 105,
          sheaveCount: 4,
          sheaveRadius: 7.5,
          initialOffsetY: 12,
          targetOffsetY: 0,
          minOffsetY: -32,
          maxOffsetY: 32,
          toleranceY: 4
        },
        {
          id: "T2",
          x: 640,
          height: 340,
          sheaveCount: 5,
          sheaveRadius: 7,
          initialOffsetY: -22,
          targetOffsetY: 0,
          minOffsetY: -38,
          maxOffsetY: 38,
          toleranceY: 4
        },
        {
          id: "T3",
          x: 940,
          height: 120,
          sheaveCount: 4,
          sheaveRadius: 7.5,
          initialOffsetY: 15,
          targetOffsetY: 0,
          minOffsetY: -32,
          maxOffsetY: 32,
          toleranceY: 4
        }
      ],
      cable: {
        baseTensionKN: 72,
        minTensionKN: 50,
        maxTensionKN: 105,
        targetTensionKN: 78,
        sagFactor: 15,
        cabinMassKg: 2100
      },
      objectives: {
        maxDeflectionDeg: 5,
        description: "Stabilize the tall central canyon tower against gorge crosswinds."
      }
    },
    {
      id: 5,
      code: "LVL-05",
      name: "Summit Storm Calibration",
      subtitle: "Master precision alignment under high-altitude gale conditions",
      difficulty: "Master Calibrator",
      parTimeSeconds: 110,
      environment: {
        skyTop: "#0e1a2d",
        skyMid: "#233957",
        skyBottom: "#67819d",
        sunColor: "rgba(220, 232, 248, 0.55)",
        farPeakColor: "#33475e",
        midRidgeColor: "#1b2838",
        terrainTopColor: "#334150",
        terrainBottomColor: "#111720",
        snowCapColor: "#dbe8f4",
        windSpeedMs: 16.0,
        windDirection: -1,
        cloudTint: "rgba(210, 224, 240, 0.58)"
      },
      stations: {
        base: { x: 100, width: 112, height: 54, bullwheelRadius: 18, label: "BASE" },
        summit: { x: 1170, width: 108, height: 50, bullwheelRadius: 18, label: "SUMMIT" }
      },
      terrainPoints: [
        { x: 0, y: 605 },
        { x: 175, y: 605 },
        { x: 335, y: 535 },
        { x: 490, y: 575 },
        { x: 630, y: 455 },
        { x: 795, y: 485 },
        { x: 935, y: 320 },
        { x: 1110, y: 178 },
        { x: 1280, y: 168 }
      ],
      towers: [
        {
          id: "T1",
          x: 335,
          height: 100,
          sheaveCount: 5,
          sheaveRadius: 7,
          initialOffsetY: -20,
          targetOffsetY: 0,
          minOffsetY: -30,
          maxOffsetY: 30,
          toleranceY: 3.5
        },
        {
          id: "T2",
          x: 630,
          height: 110,
          sheaveCount: 5,
          sheaveRadius: 7,
          initialOffsetY: 20,
          targetOffsetY: 0,
          minOffsetY: -30,
          maxOffsetY: 30,
          toleranceY: 3.5
        },
        {
          id: "T3",
          x: 935,
          height: 95,
          sheaveCount: 5,
          sheaveRadius: 7,
          initialOffsetY: -18,
          targetOffsetY: 0,
          minOffsetY: -30,
          maxOffsetY: 30,
          toleranceY: 3.5
        }
      ],
      cable: {
        baseTensionKN: 82,
        minTensionKN: 60,
        maxTensionKN: 120,
        targetTensionKN: 90,
        sagFactor: 10,
        cabinMassKg: 2350
      },
      objectives: {
        maxDeflectionDeg: 4,
        description: "Hold tight tolerances across all three alpine storm towers."
      }
    }
  ];

  globalScope.GAME_LEVELS = GAME_LEVELS;
  globalScope.LevelUtils = {
    getTerrainYAt
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { GAME_LEVELS, getTerrainYAt };
  }
})(typeof window !== "undefined" ? window : globalThis);
