/**
 * levels/levels.js
 * -----------------------------------------------------------------------------
 * Scalable data-driven level architecture for Cable-Sheave Calibration Challenge.
 * Phase 3 adds distinct multi-layer mountain environment configurations,
 * suspended platforms, narrow bridges, weather/atmosphere, and terrain/bridge
 * geometry utilities compatible with collision detection.
 *
 * Logical coordinate system: fixed 1280 x 720.
 * Loaded as a standard browser script before script.js so the project runs both
 * on VS Code Live Server (http://) and directly via local file (file://).
 */

(function attachLevelCatalog(globalScope) {
  "use strict";

  /**
   * Computes the interpolated ground Y coordinate along a terrain polyline.
   * Ensures towers, stations, bridges, and colliders anchor cleanly to terrain.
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
   * Computes the outward unit surface normal along a terrain polyline at x.
   * Useful for slope collision detection and prop alignment.
   *
   * @param {Array<{x: number, y: number}>} terrainPoints
   * @param {number} x
   * @returns {{nx: number, ny: number, slopeAngle: number}}
   */
  function getTerrainNormalAt(terrainPoints, x) {
    if (!Array.isArray(terrainPoints) || terrainPoints.length < 2) {
      return { nx: 0, ny: -1, slopeAngle: 0 };
    }
    const lastIndex = terrainPoints.length - 1;
    let p1 = terrainPoints[0];
    let p2 = terrainPoints[1];

    if (x >= terrainPoints[lastIndex].x) {
      p1 = terrainPoints[lastIndex - 1];
      p2 = terrainPoints[lastIndex];
    } else {
      for (let i = 0; i < lastIndex; i += 1) {
        if (x >= terrainPoints[i].x && x <= terrainPoints[i + 1].x) {
          p1 = terrainPoints[i];
          p2 = terrainPoints[i + 1];
          break;
        }
      }
    }

    const dx = p2.x - p1.x || 1;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    return {
      nx: dy / len,
      ny: -dx / len,
      slopeAngle: Math.atan2(dy, dx)
    };
  }

  /**
   * Evaluates the Y coordinate along a narrow suspension bridge deck at x.
   *
   * @param {object} bridge Runtime bridge object containing x1, y1, x2, y2, sag
   * @param {number} x
   * @param {number} [swayOffsetY=0]
   * @returns {number|null} Deck Y coordinate or null if x is outside bridge span
   */
  function getBridgeYAt(bridge, x, swayOffsetY = 0) {
    if (!bridge || x < bridge.x1 || x > bridge.x2) {
      return null;
    }
    const span = bridge.x2 - bridge.x1 || 1;
    const t = Math.max(0, Math.min(1, (x - bridge.x1) / span));
    const linearY = bridge.y1 + (bridge.y2 - bridge.y1) * t;
    const sagOffset = 4 * t * (1 - t) * (bridge.sag || 0);
    return linearY + sagOffset + swayOffsetY;
  }

  /**
   * Five distinct level blueprints with dedicated mountain environment palettes,
   * multi-layer parallax ridges, suspended platforms, narrow bridges, and
   * collision-compatible geometry.
   */
  const GAME_LEVELS = [
    {
      id: 1,
      code: "LVL-01",
      name: "Alpine Valley Crossing",
      subtitle: "Beginner Calibration — Valley bridge & micrometer precision",
      difficulty: "Beginner",
      parTimeSeconds: 60,
      environment: {
        themeName: "Morning Glacial Basin",
        skyTop: "#143052",
        skyMid: "#3c72a3",
        skyBottom: "#cde3f0",
        horizonGlowColor: "rgba(255, 240, 210, 0.32)",
        sunX: 250,
        sunY: 145,
        sunRadius: 175,
        sunColor: "rgba(255, 236, 188, 0.94)",
        farPeakColor: "#537494",
        farPeakShadeColor: "#405c78",
        snowCapColor: "#f0f7fc",
        farPeaks: [
          { x: -40, y: 495 },
          { x: 135, y: 245 },
          { x: 295, y: 375 },
          { x: 470, y: 205 },
          { x: 645, y: 345 },
          { x: 830, y: 185 },
          { x: 1005, y: 325 },
          { x: 1185, y: 155 },
          { x: 1330, y: 310 }
        ],
        snowSummits: [
          { apexX: 135, apexY: 245, leftX: 82, leftY: 318, rightX: 185, rightY: 300 },
          { apexX: 470, apexY: 205, leftX: 405, leftY: 288, rightX: 525, rightY: 272 },
          { apexX: 830, apexY: 185, leftX: 760, leftY: 274, rightX: 890, rightY: 256 },
          { apexX: 1185, apexY: 155, leftX: 1110, leftY: 245, rightX: 1245, rightY: 230 }
        ],
        midFarRidgeColor: "#33526e",
        midFarRidge: [
          { x: 0, y: 465 },
          { x: 210, y: 355 },
          { x: 420, y: 410 },
          { x: 650, y: 330 },
          { x: 890, y: 385 },
          { x: 1110, y: 265 },
          { x: 1280, y: 280 }
        ],
        midRidgeColor: "#243e54",
        treeColor: "#1d3347",
        treeDensity: 26,
        midRidge: [
          { x: 0, y: 475 },
          { x: 190, y: 410 },
          { x: 375, y: 455 },
          { x: 560, y: 370 },
          { x: 760, y: 420 },
          { x: 965, y: 318 },
          { x: 1140, y: 272 },
          { x: 1280, y: 250 }
        ],
        terrainTopColor: "#4b6173",
        terrainBottomColor: "#1c2834",
        terrainRimColor: "rgba(232, 244, 252, 0.55)",
        rockAccentColor: "rgba(24, 37, 50, 0.45)",
        snowRimThickness: 3.5,
        mistColor: "rgba(218, 238, 250, 0.25)",
        mistY: 495,
        mistHeight: 115,
        weatherType: "clear",
        particleCount: 14,
        particleColor: "rgba(255, 255, 255, 0.45)",
        windSpeedMs: 1.8,
        windDirection: 1,
        cloudTint: "rgba(255, 255, 255, 0.78)",
        cloudShadowTint: "rgba(186, 210, 230, 0.45)",
        cloudCount: 4
      },
      stations: {
        base: { x: 105, width: 112, height: 54, bullwheelRadius: 18, label: "BASE" },
        summit: { x: 1170, width: 108, height: 50, bullwheelRadius: 18, label: "SUMMIT" }
      },
      terrainPoints: [
        { x: 0, y: 435 },
        { x: 175, y: 435 },
        { x: 225, y: 438 },
        { x: 380, y: 450 },
        { x: 408, y: 550 },
        { x: 490, y: 568 },
        { x: 572, y: 550 },
        { x: 600, y: 450 },
        { x: 760, y: 458 },
        { x: 945, y: 468 },
        { x: 1045, y: 468 },
        { x: 1070, y: 448 },
        { x: 1280, y: 440 }
      ],
      towers: [
        {
          id: "T1",
          x: 760,
          height: 165,
          sheaveCount: 3,
          sheaveRadius: 8,
          initialOffsetY: 0,
          targetOffsetY: 0,
          minOffsetY: -38,
          maxOffsetY: 38,
          toleranceY: 6,
          passableBase: true,
          archClearance: 48
        }
      ],
      bridges: [
        {
          id: "B1",
          code: "B1",
          kind: "narrow-bridge",
          x1: 392,
          fixedY1: 460,
          x2: 588,
          fixedY2: 460,
          sag: 8,
          initialDeckOffset: 16.35,
          plankCount: 14,
          postHeight: 18,
          swayAmplitude: 0.4,
          swayPhase: 0.2,
          deckColor: "#92623a",
          cableColor: "#cbd5e1",
          collidable: true
        }
      ],
      platforms: [],
      hazards: [
        {
          id: "GORGE-1",
          kind: "gorge-stream",
          x1: 385,
          x2: 595,
          killY: 522,
          label: "Glacial Gorge"
        }
      ],
      destination: {
        id: "GOAL-1",
        x: 995,
        x1: 955,
        x2: 1038,
        radius: 34,
        label: "SUMMIT GOAL"
      },
      sceneryProps: [
        { id: "STR-1", kind: "stream", x: 490, width: 136 },
        { id: "PINE-1", kind: "pine-cluster", x: 265, count: 3, scale: 0.85 },
        { id: "PINE-2", kind: "pine-cluster", x: 675, count: 3, scale: 0.9 },
        { id: "PINE-3", kind: "pine-cluster", x: 905, count: 3, scale: 0.85 },
        { id: "CHALET-1", kind: "chalet", x: 318, scale: 0.85 }
      ],
      cable: {
        baseTensionKN: 48,
        minTensionKN: 30,
        maxTensionKN: 75,
        targetTensionKN: 50,
        sagFactor: 10,
        cabinMassKg: 1400
      },
      tutorial: [
        {
          id: "span",
          stepNumber: 1,
          title: "Widen the Narrow Bridge",
          text: "Bridge B1 is too short for the gorge (196 px vs target 220 px). Press [E], click W+, or drag the bridge side handles outward until Width reaches 220 px (±4 px).",
          highlight: "bridge-span"
        },
        {
          id: "height",
          stepNumber: 2,
          title: "Lower the Bridge Deck",
          text: "Next, bring the deck near the dashed cyan guide (10.000 mm). Press [-], click ▼, or drag the bridge deck down until it is close to 10.0 mm.",
          highlight: "bridge-deck"
        },
        {
          id: "micrometer",
          stepNumber: 3,
          title: "Fine-Tune with the Micrometer",
          text: "Dial the Micrometer to 10.000 mm (±0.080 mm). Drag the thimble dial ↔, scroll the mouse wheel, or use Shift+W/S/A/D (or ◄/► buttons) until the dial turns GREEN.",
          highlight: "micrometer"
        },
        {
          id: "commit",
          stepNumber: 4,
          title: "Commit Calibration Node",
          text: "Target calibration matched! Press [K], click Commit [K], or click the B1-NODE chip above the bridge to lock calibration to SAFE.",
          highlight: "commit"
        },
        {
          id: "release",
          stepNumber: 5,
          title: "Release Marble to Destination",
          text: "Bridge SAFE! Press [G], click Release Marble, or click the green Gate on the track to launch the marble across Bridge B1 to the Summit Goal!",
          highlight: "marble"
        }
      ],
      objectives: {
        maxDeflectionDeg: 8,
        requireMarbleGoal: true,
        description: "Calibrate Bridge B1 to 220 px width and 10.000 mm height, commit SAFE, and roll the marble to the Summit Goal."
      }
    },
    {
      id: 2,
      code: "LVL-02",
      name: "Mirror Switch Challenge",
      subtitle: "Twin bridges, dual micrometers & 45° mirror relay",
      difficulty: "Technician",
      parTimeSeconds: 180,
      environment: {
        themeName: "Golden Pine Ridges",
        skyTop: "#132c4a",
        skyMid: "#34698f",
        skyBottom: "#cfe0d6",
        horizonGlowColor: "rgba(255, 224, 155, 0.28)",
        sunX: 390,
        sunY: 125,
        sunRadius: 165,
        sunColor: "rgba(255, 224, 156, 0.92)",
        farPeakColor: "#486882",
        farPeakShadeColor: "#375269",
        snowCapColor: "#ebf4fa",
        farPeaks: [
          { x: -30, y: 470 },
          { x: 110, y: 270 },
          { x: 265, y: 340 },
          { x: 430, y: 185 },
          { x: 615, y: 315 },
          { x: 785, y: 215 },
          { x: 965, y: 310 },
          { x: 1150, y: 170 },
          { x: 1320, y: 280 }
        ],
        snowSummits: [
          { apexX: 110, apexY: 270, leftX: 60, leftY: 332, rightX: 160, rightY: 320 },
          { apexX: 430, apexY: 185, leftX: 365, leftY: 268, rightX: 495, rightY: 256 },
          { apexX: 785, apexY: 215, leftX: 725, leftY: 286, rightX: 845, rightY: 278 },
          { apexX: 1150, apexY: 170, leftX: 1085, leftY: 248, rightX: 1215, rightY: 238 }
        ],
        midFarRidgeColor: "#2c4c61",
        midFarRidge: [
          { x: 0, y: 440 },
          { x: 240, y: 340 },
          { x: 480, y: 395 },
          { x: 710, y: 325 },
          { x: 950, y: 365 },
          { x: 1165, y: 255 },
          { x: 1280, y: 268 }
        ],
        midRidgeColor: "#203b49",
        treeColor: "#17303b",
        treeDensity: 20,
        midRidge: [
          { x: 0, y: 485 },
          { x: 220, y: 400 },
          { x: 430, y: 430 },
          { x: 640, y: 375 },
          { x: 865, y: 405 },
          { x: 1045, y: 295 },
          { x: 1280, y: 242 }
        ],
        terrainTopColor: "#3f5761",
        terrainBottomColor: "#17242b",
        terrainRimColor: "rgba(224, 240, 236, 0.48)",
        rockAccentColor: "rgba(21, 35, 42, 0.45)",
        snowRimThickness: 3,
        mistColor: "rgba(220, 236, 228, 0.22)",
        mistY: 470,
        mistHeight: 110,
        weatherType: "breeze",
        particleCount: 20,
        particleColor: "rgba(255, 246, 214, 0.42)",
        windSpeedMs: 3.6,
        windDirection: 1,
        cloudTint: "rgba(255, 252, 245, 0.74)",
        cloudShadowTint: "rgba(176, 198, 212, 0.42)",
        cloudCount: 5
      },
      stations: {
        base: { x: 95, width: 112, height: 54, bullwheelRadius: 18, label: "BASE" },
        summit: { x: 1185, width: 108, height: 50, bullwheelRadius: 18, label: "SUMMIT" }
      },
      terrainPoints: [
        { x: 0, y: 390 },
        { x: 165, y: 390 },
        { x: 290, y: 415 },
        { x: 325, y: 535 },
        { x: 390, y: 555 },
        { x: 455, y: 535 },
        { x: 490, y: 415 },
        { x: 545, y: 408 },
        { x: 610, y: 420 },
        { x: 690, y: 445 },
        { x: 730, y: 555 },
        { x: 805, y: 572 },
        { x: 880, y: 555 },
        { x: 920, y: 445 },
        { x: 950, y: 450 },
        { x: 960, y: 548 },
        { x: 988, y: 548 },
        { x: 998, y: 446 },
        { x: 1018, y: 456 },
        { x: 1095, y: 460 },
        { x: 1120, y: 438 },
        { x: 1280, y: 430 }
      ],
      towers: [
        {
          id: "T1",
          x: 545,
          height: 118,
          sheaveCount: 3,
          sheaveRadius: 8,
          initialOffsetY: 0,
          targetOffsetY: 0,
          minOffsetY: -36,
          maxOffsetY: 36,
          toleranceY: 5,
          passableBase: true,
          archClearance: 48
        },
        {
          id: "T2",
          x: 934,
          height: 132,
          sheaveCount: 4,
          sheaveRadius: 8,
          initialOffsetY: 0,
          targetOffsetY: 0,
          minOffsetY: -36,
          maxOffsetY: 36,
          toleranceY: 5,
          passableBase: true,
          archClearance: 48
        }
      ],
      bridges: [
        {
          id: "B1",
          code: "B1",
          kind: "narrow-bridge",
          x1: 302,
          fixedY1: 425,
          x2: 478,
          fixedY2: 425,
          sag: 9,
          initialDeckOffset: 14.35,
          plankCount: 14,
          postHeight: 18,
          swayAmplitude: 0.9,
          swayPhase: 0.3,
          deckColor: "#9a6b42",
          cableColor: "#cbd5e1",
          collidable: true
        },
        {
          id: "B2",
          code: "B2",
          kind: "narrow-bridge",
          x1: 702,
          fixedY1: 457,
          x2: 908,
          fixedY2: 457,
          sag: 10,
          initialDeckOffset: 5.65,
          plankCount: 16,
          postHeight: 19,
          swayAmplitude: 1.1,
          swayPhase: 1.4,
          deckColor: "#8c613b",
          cableColor: "#cbd5e1",
          collidable: true
        }
      ],
      platforms: [],
      laserEmitter: { x: 145, y: 295, dx: 1, dy: 0 },
      opticalReceiver: { x: 805, y: 315, radius: 18, label: "OPTICAL SENSOR" },
      opticalBarrier: { x: 610, topY: 356, bottomY: 422 },
      mirrors: [
        {
          id: "MP1",
          switchId: "SW1",
          label: "West Mirror",
          x: 390,
          y: 295,
          initialAngleDeg: 90,
          targetAngleDeg: 135
        },
        {
          id: "MP2",
          switchId: "SW2",
          label: "Upper Mirror",
          x: 390,
          y: 165,
          initialAngleDeg: 45,
          targetAngleDeg: 135
        },
        {
          id: "MP3",
          switchId: "SW3",
          label: "East Mirror",
          x: 805,
          y: 165,
          initialAngleDeg: 315,
          targetAngleDeg: 45
        }
      ],
      switches: [
        {
          id: "SW1",
          code: "SW1",
          kind: "mirror",
          mirrorId: "MP1",
          name: "Mirror MP1 (+45°)",
          shortLabel: "MP1 +45°",
          preferredX: 235,
          description: "Rotates Mirror MP1 by +45° per toggle",
          onColor: "#38bdf8",
          offColor: "#38bdf8"
        },
        {
          id: "SW2",
          code: "SW2",
          kind: "mirror",
          mirrorId: "MP2",
          name: "Mirror MP2 (+45°)",
          shortLabel: "MP2 +45°",
          preferredX: 505,
          description: "Rotates Mirror MP2 by +45° per toggle",
          onColor: "#a78bfa",
          offColor: "#a78bfa"
        },
        {
          id: "SW3",
          code: "SW3",
          kind: "mirror",
          mirrorId: "MP3",
          name: "Mirror MP3 (+45°)",
          shortLabel: "MP3 +45°",
          preferredX: 655,
          description: "Rotates Mirror MP3 by +45° per toggle",
          onColor: "#f59e0b",
          offColor: "#f59e0b"
        }
      ],
      hazards: [
        { id: "GORGE-1", kind: "gorge-stream", x1: 298, x2: 482, killY: 505, label: "West Gorge" },
        { id: "GORGE-2", kind: "gorge-stream", x1: 698, x2: 912, killY: 515, label: "East Canyon" },
        { id: "TRENCH-1", kind: "canyon-trench", x1: 954, x2: 994, killY: 502, label: "Canyon Trench — Press [I] to Hop!" }
      ],
      routeHints: [
        { x: 942, y: 446, text: "HOP [I] !" }
      ],
      destination: {
        id: "GOAL-2",
        x: 1058,
        x1: 1020,
        x2: 1098,
        radius: 34,
        label: "SUMMIT GOAL"
      },
      sceneryProps: [
        { id: "STR-1", kind: "stream", x: 390, width: 118 },
        { id: "STR-2", kind: "stream", x: 805, width: 136 },
        { id: "PINE-1", kind: "pine-cluster", x: 205, count: 3, scale: 0.9 },
        { id: "PINE-2", kind: "pine-cluster", x: 640, count: 3, scale: 0.9 },
        { id: "PINE-3", kind: "pine-cluster", x: 1020, count: 2, scale: 0.85 }
      ],
      cable: {
        baseTensionKN: 54,
        minTensionKN: 35,
        maxTensionKN: 85,
        targetTensionKN: 58,
        sagFactor: 10,
        cabinMassKg: 1650
      },
      tutorialBadge: "MIRROR CHALLENGE",
      tutorial: [
        {
          id: "l2-b1",
          stepNumber: 1,
          title: "Calibrate Bridge B1 & Micrometer M1",
          text: "Widen B1 to 200 px ([E]/W+), lower deck near 10.0 mm ([-]/▼), dial Micrometer M1 to 10.000 mm, then press [K] or click B1-NODE to commit SAFE.",
          highlight: "bridge-span"
        },
        {
          id: "l2-b2",
          stepNumber: 2,
          title: "Calibrate Bridge B2 & Micrometer M2",
          text: "Select B2 ([ or ] or click B2), widen to 230 px, raise deck near 12.0 mm ([=]/▲), dial Micrometer M2 to 12.000 mm, and press [K] to commit B2-NODE SAFE.",
          highlight: "micrometer"
        },
        {
          id: "l2-mirrors",
          stepNumber: 3,
          title: "Align Mirrors with 45° Switches",
          text: "Toggle SW1, SW2, and SW3 (click switches/pills or X/F). Every toggle rotates its mirror +45°! Route the laser beam MP1→MP2→MP3 into the Optical Sensor to open the Barrier.",
          highlight: "switches"
        },
        {
          id: "l2-route",
          stepNumber: 4,
          title: "Cross Bridges & Hop the Trench",
          text: "Press [G] to launch the marble! Ride across B1, pass the open Barrier, cross B2, and press [I] (or ▲ Hop) before the East Trench to land in Summit Goal. You have 3 lives & 180s!",
          highlight: "marble"
        }
      ],
      objectives: {
        maxDeflectionDeg: 7,
        requireMarbleGoal: true,
        requireOpticalAlignment: true,
        maxLives: 3,
        timeLimitSeconds: 180,
        description: "Calibrate bridges B1 & B2 with dual micrometers, align mirrors via 45° switches, and hop to Summit Goal."
      }
    },
    {
      id: 3,
      code: "LVL-03",
      name: "Crosswind Challenge",
      subtitle: "Gusting alpine ridge — stabilize bridge sway & launch during Safe Wind Windows",
      difficulty: "Engineer",
      parTimeSeconds: 95,
      maxLives: 3,
      timeLimitSeconds: 180,
      environment: {
        themeName: "Gale-Swept Granite Ridge",
        skyTop: "#0e1d36",
        skyMid: "#365475",
        skyBottom: "#bdd3e6",
        horizonGlowColor: "rgba(186, 224, 255, 0.30)",
        sunX: 930,
        sunY: 162,
        sunRadius: 180,
        sunColor: "rgba(255, 226, 186, 0.88)",
        farPeakColor: "#4b5f7a",
        farPeakShadeColor: "#36465c",
        snowCapColor: "#eef6fc",
        farPeaks: [
          { x: -40, y: 500 },
          { x: 140, y: 235 },
          { x: 315, y: 345 },
          { x: 495, y: 175 },
          { x: 660, y: 310 },
          { x: 845, y: 155 },
          { x: 1030, y: 270 },
          { x: 1200, y: 138 },
          { x: 1330, y: 260 }
        ],
        snowSummits: [
          { apexX: 140, apexY: 235, leftX: 85, leftY: 306, rightX: 195, rightY: 294 },
          { apexX: 495, apexY: 175, leftX: 430, leftY: 256, rightX: 560, rightY: 244 },
          { apexX: 845, apexY: 155, leftX: 780, leftY: 238, rightX: 910, rightY: 226 },
          { apexX: 1200, apexY: 138, leftX: 1135, leftY: 215, rightX: 1265, rightY: 205 }
        ],
        midFarRidgeColor: "#33475e",
        midFarRidge: [
          { x: 0, y: 475 },
          { x: 255, y: 380 },
          { x: 515, y: 350 },
          { x: 745, y: 285 },
          { x: 990, y: 260 },
          { x: 1280, y: 205 }
        ],
        midRidgeColor: "#243447",
        treeColor: "#1b2838",
        treeDensity: 30,
        midRidge: [
          { x: 0, y: 505 },
          { x: 210, y: 455 },
          { x: 430, y: 420 },
          { x: 665, y: 355 },
          { x: 895, y: 315 },
          { x: 1110, y: 255 },
          { x: 1280, y: 235 }
        ],
        terrainTopColor: "#505d6e",
        terrainBottomColor: "#19212c",
        terrainRimColor: "rgba(226, 244, 255, 0.56)",
        rockAccentColor: "rgba(28, 36, 48, 0.58)",
        snowRimThickness: 3.0,
        mistColor: "rgba(205, 228, 248, 0.24)",
        mistY: 425,
        mistHeight: 120,
        weatherType: "flurries",
        particleCount: 68,
        particleColor: "rgba(235, 247, 255, 0.78)",
        windSpeedMs: 14.0,
        windDirection: -1,
        cloudTint: "rgba(235, 245, 255, 0.72)",
        cloudShadowTint: "rgba(118, 138, 165, 0.45)",
        cloudCount: 5
      },
      wind: {
        enabled: true,
        cycleDuration: 14.0,
        safeWindowStart: 0.0,
        safeWindowEnd: 5.2,
        warningEnd: 6.8,
        galeEnd: 11.6,
        safeSpeedMs: 3.4,
        galePeakSpeedMs: 17.5,
        safeAccelX: 44,
        galeAccelX: -365,
        cableSwayAmplitude: 24,
        bridgeSwayXAmplitude: 6.5,
        bridgeSwayYAmplitude: 5.0
      },
      stations: {
        base: { x: 92, width: 104, height: 52, bullwheelRadius: 17, label: "BASE" },
        summit: { x: 1198, width: 104, height: 50, bullwheelRadius: 17, label: "SUMMIT" }
      },
      terrainPoints: [
        { x: 0, y: 422 },
        { x: 185, y: 422 },
        { x: 280, y: 454 },
        { x: 315, y: 600 },
        { x: 465, y: 600 },
        { x: 500, y: 454 },
        { x: 650, y: 450 },
        { x: 685, y: 605 },
        { x: 840, y: 605 },
        { x: 875, y: 450 },
        { x: 975, y: 450 },
        { x: 984, y: 555 },
        { x: 1016, y: 555 },
        { x: 1026, y: 450 },
        { x: 1150, y: 446 },
        { x: 1280, y: 438 }
      ],
      towers: [
        {
          id: "T1",
          x: 575,
          height: 112,
          sheaveCount: 4,
          sheaveRadius: 7.5,
          initialOffsetY: 0,
          targetOffsetY: 0,
          minOffsetY: -34,
          maxOffsetY: 34,
          toleranceY: 5,
          passableBase: true,
          archClearance: 54
        },
        {
          id: "T2",
          x: 922,
          height: 108,
          sheaveCount: 4,
          sheaveRadius: 7.5,
          initialOffsetY: 0,
          targetOffsetY: 0,
          minOffsetY: -34,
          maxOffsetY: 34,
          toleranceY: 5,
          passableBase: true,
          archClearance: 54
        }
      ],
      bridges: [
        {
          id: "B1",
          code: "B1",
          kind: "narrow-bridge",
          x1: 292,
          fixedY1: 464.5,
          x2: 488,
          fixedY2: 464.5,
          sag: 11,
          initialDeckOffset: 17.5,
          plankCount: 16,
          postHeight: 18,
          swayAmplitude: 2.4,
          swayPhase: 0.4,
          deckColor: "#78716c",
          cableColor: "#e2e8f0",
          collidable: true
        },
        {
          id: "B2",
          code: "B2",
          kind: "narrow-bridge",
          x1: 662,
          fixedY1: 462.0,
          x2: 863,
          fixedY2: 462.0,
          sag: 11,
          initialDeckOffset: 6.2,
          plankCount: 16,
          postHeight: 18,
          swayAmplitude: 2.6,
          swayPhase: 1.5,
          deckColor: "#64748b",
          cableColor: "#e2e8f0",
          collidable: true
        }
      ],
      platforms: [],
      switches: [
        {
          id: "SW1",
          code: "SW1",
          kind: "damper",
          name: "Wind Sway Damper",
          shortLabel: "DAMPER",
          preferredX: 222,
          description: "Damps crosswind bridge & cable oscillation by 84%",
          onColor: "#10b981",
          offColor: "#64748b"
        },
        {
          id: "SW2",
          code: "SW2",
          kind: "laser",
          name: "Laser Sight Guide",
          shortLabel: "LASER",
          preferredX: 528,
          description: "Projects live target width & height calibration guides",
          onColor: "#38bdf8",
          offColor: "#64748b"
        },
        {
          id: "SW3",
          code: "SW3",
          kind: "catchnet",
          name: "Emergency Catch Net",
          shortLabel: "NET",
          preferredX: 622,
          description: "Deploys safety catch net beneath gorges against gusts",
          onColor: "#f59e0b",
          offColor: "#64748b"
        }
      ],
      hazards: [
        { id: "GORGE-1", kind: "gorge-stream", x1: 282, x2: 498, killY: 515, label: "West Wind Gorge" },
        { id: "GORGE-2", kind: "gorge-stream", x1: 652, x2: 872, killY: 515, label: "East Wind Gorge" },
        { id: "TRENCH-1", kind: "canyon-trench", x1: 976, x2: 1026, killY: 492, label: "Wind Chasm — Hop [I] in Safe Window!" }
      ],
      routeHints: [
        { x: 964, y: 446, text: "HOP [I] !" }
      ],
      destination: {
        id: "GOAL-3",
        x: 1105,
        x1: 1068,
        x2: 1142,
        radius: 34,
        label: "SUMMIT GOAL"
      },
      sceneryProps: [
        { id: "STR-1", kind: "stream", x: 390, width: 122 },
        { id: "STR-2", kind: "stream", x: 762, width: 128 },
        { id: "PINE-1", kind: "pine-cluster", x: 205, count: 2, scale: 0.85 },
        { id: "BEACON-1", kind: "beacon", x: 1045, height: 28, collidable: false }
      ],
      cable: {
        baseTensionKN: 64,
        minTensionKN: 45,
        maxTensionKN: 95,
        targetTensionKN: 70,
        sagFactor: 11,
        cabinMassKg: 1850
      },
      tutorialBadge: "CROSSWIND CHALLENGE",
      tutorial: [
        {
          id: "l3-wind",
          stepNumber: 1,
          title: "Stabilize Against Crosswind",
          text: "Toggle SW1 Wind Sway Damper ([F]) or stiffen decks ([T]) to steady bridge oscillation & wind drift before locking nodes.",
          highlight: "switches"
        },
        {
          id: "l3-b1",
          stepNumber: 2,
          title: "Calibrate Bridge B1 Under Wind",
          text: "Widen B1 to 224 px ([E]/W+), dial Micrometer M1 to 10.500 mm, wait or damp gusts until READY, then press [K] to lock B1-NODE SAFE.",
          highlight: "bridge-span"
        },
        {
          id: "l3-b2",
          stepNumber: 3,
          title: "Calibrate Bridge B2 & Micrometer M2",
          text: "Select B2 ([ or ] or click B2), widen to 230 px, raise & dial M2 to 12.000 mm, and press [K] to commit B2-NODE SAFE.",
          highlight: "micrometer"
        },
        {
          id: "l3-window",
          stepNumber: 4,
          title: "Launch During Safe Wind Window",
          text: "Watch the Wind Banner & Timing Indicator: wait for the emerald SAFE WINDOW, press [G] to launch, and hop [I] across the Wind Chasm into Summit Goal!",
          highlight: "marble"
        }
      ],
      objectives: {
        maxDeflectionDeg: 6,
        requireMarbleGoal: true,
        requireWindSafeTiming: true,
        maxLives: 3,
        timeLimitSeconds: 180,
        description: "Stabilize bridges under changing crosswinds and launch in Safe Wind Windows to reach Summit Goal."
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
        themeName: "Misty Deep Canyon",
        skyTop: "#0f243b",
        skyMid: "#29587a",
        skyBottom: "#a4cadc",
        horizonGlowColor: "rgba(186, 230, 253, 0.25)",
        sunX: 225,
        sunY: 138,
        sunRadius: 160,
        sunColor: "rgba(255, 232, 184, 0.86)",
        farPeakColor: "#3f5f7a",
        farPeakShadeColor: "#2e485e",
        snowCapColor: "#e6f2fa",
        farPeaks: [
          { x: -30, y: 485 },
          { x: 165, y: 205 },
          { x: 335, y: 345 },
          { x: 515, y: 165 },
          { x: 650, y: 330 },
          { x: 825, y: 175 },
          { x: 1015, y: 300 },
          { x: 1185, y: 140 },
          { x: 1320, y: 270 }
        ],
        snowSummits: [
          { apexX: 165, apexY: 205, leftX: 105, leftY: 286, rightX: 225, rightY: 274 },
          { apexX: 515, apexY: 165, leftX: 448, leftY: 254, rightX: 580, rightY: 242 },
          { apexX: 825, apexY: 175, leftX: 760, leftY: 258, rightX: 888, rightY: 248 },
          { apexX: 1185, apexY: 140, leftX: 1118, leftY: 224, rightX: 1248, rightY: 214 }
        ],
        midFarRidgeColor: "#254157",
        midFarRidge: [
          { x: 0, y: 455 },
          { x: 260, y: 375 },
          { x: 460, y: 465 },
          { x: 645, y: 505 },
          { x: 830, y: 445 },
          { x: 1060, y: 290 },
          { x: 1280, y: 250 }
        ],
        midRidgeColor: "#1b3142",
        treeColor: "#142636",
        treeDensity: 24,
        midRidge: [
          { x: 0, y: 470 },
          { x: 220, y: 425 },
          { x: 390, y: 495 },
          { x: 640, y: 550 },
          { x: 880, y: 430 },
          { x: 1085, y: 295 },
          { x: 1280, y: 245 }
        ],
        terrainTopColor: "#394f5e",
        terrainBottomColor: "#111b24",
        terrainRimColor: "rgba(212, 236, 248, 0.45)",
        rockAccentColor: "rgba(18, 29, 38, 0.55)",
        snowRimThickness: 3,
        mistColor: "rgba(196, 226, 242, 0.34)",
        mistY: 555,
        mistHeight: 150,
        weatherType: "mist",
        particleCount: 40,
        particleColor: "rgba(224, 242, 254, 0.45)",
        windSpeedMs: 11.5,
        windDirection: 1,
        cloudTint: "rgba(240, 248, 255, 0.68)",
        cloudShadowTint: "rgba(148, 178, 200, 0.45)",
        cloudCount: 5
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
      platforms: [
        {
          id: "P1",
          kind: "suspended-platform",
          anchorMode: "tower",
          towerId: "T2",
          x: 640,
          y: 488,
          width: 112,
          height: 14,
          anchorX: 640,
          anchorY: 488,
          swayAmplitude: 0.6,
          swayPhase: 0.0,
          label: "CANYON-HUB",
          collidable: true
        }
      ],
      bridges: [
        {
          id: "B1",
          kind: "narrow-bridge",
          x1: 385,
          y1Offset: -18,
          x2: 586,
          fixedY2: 492,
          sag: 14,
          plankCount: 14,
          postHeight: 19,
          swayAmplitude: 2.2,
          swayPhase: 0.3,
          deckColor: "#855e3c",
          cableColor: "#cbd5e1",
          collidable: true
        },
        {
          id: "B2",
          kind: "narrow-bridge",
          x1: 694,
          fixedY1: 492,
          x2: 892,
          y2Offset: -18,
          sag: 14,
          plankCount: 14,
          postHeight: 19,
          swayAmplitude: 2.2,
          swayPhase: 1.5,
          deckColor: "#855e3c",
          cableColor: "#cbd5e1",
          collidable: true
        }
      ],
      sceneryProps: [
        { id: "PINE-1", kind: "pine-cluster", x: 220, count: 3, scale: 0.9 },
        { id: "PINE-2", kind: "pine-cluster", x: 1020, count: 3, scale: 0.85 },
        { id: "BEACON-1", kind: "beacon", x: 380, height: 24, collidable: true },
        { id: "BEACON-2", kind: "beacon", x: 895, height: 24, collidable: true },
        { id: "ROCK-1", kind: "boulder", x: 560, radius: 14, collidable: true },
        { id: "ROCK-2", kind: "boulder", x: 720, radius: 14, collidable: true }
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
        themeName: "High-Altitude Storm Gale",
        skyTop: "#0a1426",
        skyMid: "#1e334f",
        skyBottom: "#577291",
        horizonGlowColor: "rgba(148, 197, 255, 0.18)",
        sunX: 1015,
        sunY: 118,
        sunRadius: 150,
        sunColor: "rgba(216, 232, 252, 0.56)",
        farPeakColor: "#2f4359",
        farPeakShadeColor: "#203042",
        snowCapColor: "#dbe9f5",
        farPeaks: [
          { x: -40, y: 505 },
          { x: 120, y: 215 },
          { x: 295, y: 335 },
          { x: 470, y: 155 },
          { x: 645, y: 295 },
          { x: 830, y: 135 },
          { x: 1005, y: 255 },
          { x: 1190, y: 115 },
          { x: 1330, y: 245 }
        ],
        snowSummits: [
          { apexX: 120, apexY: 215, leftX: 64, leftY: 290, rightX: 176, rightY: 280 },
          { apexX: 470, apexY: 155, leftX: 405, leftY: 242, rightX: 535, rightY: 230 },
          { apexX: 830, apexY: 135, leftX: 765, leftY: 222, rightX: 895, rightY: 212 },
          { apexX: 1190, apexY: 115, leftX: 1122, leftY: 198, rightX: 1255, rightY: 188 }
        ],
        midFarRidgeColor: "#202f42",
        midFarRidge: [
          { x: 0, y: 475 },
          { x: 230, y: 390 },
          { x: 470, y: 430 },
          { x: 705, y: 345 },
          { x: 960, y: 280 },
          { x: 1280, y: 195 }
        ],
        midRidgeColor: "#16212f",
        treeColor: "#101a26",
        treeDensity: 34,
        midRidge: [
          { x: 0, y: 500 },
          { x: 205, y: 445 },
          { x: 425, y: 480 },
          { x: 650, y: 395 },
          { x: 880, y: 335 },
          { x: 1105, y: 235 },
          { x: 1280, y: 205 }
        ],
        terrainTopColor: "#334252",
        terrainBottomColor: "#0e151e",
        terrainRimColor: "rgba(219, 234, 254, 0.6)",
        rockAccentColor: "rgba(15, 23, 34, 0.6)",
        snowRimThickness: 3.5,
        mistColor: "rgba(166, 194, 224, 0.25)",
        mistY: 465,
        mistHeight: 140,
        weatherType: "storm",
        particleCount: 82,
        particleColor: "rgba(232, 244, 255, 0.78)",
        windSpeedMs: 16.0,
        windDirection: -1,
        cloudTint: "rgba(196, 214, 234, 0.58)",
        cloudShadowTint: "rgba(92, 114, 142, 0.5)",
        cloudCount: 6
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
      bridges: [
        {
          id: "B1",
          kind: "narrow-bridge",
          x1: 380,
          y1Offset: -18,
          x2: 585,
          y2Offset: -18,
          sag: 14,
          plankCount: 15,
          postHeight: 19,
          swayAmplitude: 2.8,
          swayPhase: 0.4,
          deckColor: "#64748b",
          cableColor: "#e2e8f0",
          collidable: true
        },
        {
          id: "B2",
          kind: "narrow-bridge",
          x1: 675,
          y1Offset: -18,
          x2: 888,
          y2Offset: -18,
          sag: 14,
          plankCount: 15,
          postHeight: 19,
          swayAmplitude: 3.0,
          swayPhase: 1.7,
          deckColor: "#64748b",
          cableColor: "#e2e8f0",
          collidable: true
        }
      ],
      platforms: [
        {
          id: "P1",
          kind: "suspended-platform",
          anchorMode: "cliff",
          x: 278,
          y: 526,
          width: 68,
          height: 12,
          anchorX: 322,
          anchorY: 540,
          swayAmplitude: 2.2,
          swayPhase: 0.6,
          label: "STORM-1",
          collidable: true
        },
        {
          id: "P2",
          kind: "suspended-platform",
          anchorMode: "cliff",
          x: 1032,
          y: 238,
          width: 82,
          height: 12,
          anchorX: 1085,
          anchorY: 198,
          swayAmplitude: 2.4,
          swayPhase: 1.9,
          label: "STORM-2",
          collidable: true
        }
      ],
      sceneryProps: [
        { id: "BEACON-1", kind: "beacon", x: 195, height: 30, collidable: true },
        { id: "BEACON-2", kind: "beacon", x: 658, height: 28, collidable: true },
        { id: "BEACON-3", kind: "beacon", x: 1095, height: 30, collidable: true },
        { id: "ROCK-1", kind: "boulder", x: 485, radius: 15, collidable: true },
        { id: "ROCK-2", kind: "boulder", x: 792, radius: 14, collidable: true }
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
    getTerrainYAt,
    getTerrainNormalAt,
    getBridgeYAt
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      GAME_LEVELS,
      getTerrainYAt,
      getTerrainNormalAt,
      getBridgeYAt
    };
  }
})(typeof window !== "undefined" ? window : globalThis);
