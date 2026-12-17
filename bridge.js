/**
 * bridge.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 5 + Phase 7 + Phase 12
 *
 * Phase 5 : adjustable bridge decks (height, span, stiffness) + stability
 * Phase 7 : per-bridge calibration NODES — micrometer-driven width & alignment
 *           targets, tolerance ranges, safe/unsafe gating, accuracy scoring.
 * Phase 12: multi-node chains (chainGroup / chainOrder), 4-node LVL-04,
 *           chain-aware gating (B2 unlocks only after B1 is SAFE, etc.)
 *
 * SINGLE IIFE. The duplicate Phase-7-only IIFE that used to overwrite this
 * module has been removed. `chainLocked` is now correctly re-evaluated every
 * pass so locked nodes unlock as soon as their predecessor becomes SAFE.
 */

(function initializeAdjustableBridge(globalScope) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Configuration
  // ---------------------------------------------------------------------------
  const CFG = Object.freeze({
    DECK_OFFSET_MIN: -120,
    DECK_OFFSET_MAX: 120,
    DECK_NUDGE_PX: 2.0,
    DECK_NUDGE_KEY_SPEED: 42,
    SPAN_MIN: 120,
    SPAN_MAX: 420,
    SPAN_NUDGE_PX: 2.0,
    STIFFNESS_MIN: 0.2,
    STIFFNESS_MAX: 1.0,
    STIFFNESS_NUDGE: 0.02,
    TOLERANCE_SAFE: 6,
    TOLERANCE_WARN: 20,
    STABILITY_MAX: 100,
    STABILITY_MIN: 0,
    STABILITY_SAG_DECAY: 0.9,
    STABILITY_HIGH_STIFF_DECAY: 0.35,
    STABILITY_RECOVERY: 6.0,
    MICRONS_PER_PIXEL: 1000,
    RAIL_COLOR_SAFE: "#10b981",
    RAIL_COLOR_WARN: "#f59e0b",
    RAIL_COLOR_UNSAFE: "#ef4444",
    RAIL_COLOR_UNKNOWN: "#94a3b8",
    GUIDE_COLOR: "#38bdf8",
    NODE_COLOR: "#a78bfa",
    NODE_SAFE: "#10b981",
    NODE_UNSAFE: "#ef4444",
    LEVEL_TARGETS: Object.freeze({
      "LVL-01": [
        { targetWidthPx: 220, targetDeckOffsetPx: 10, widthTolerancePx: 4, offsetTolerancePx: 0.08,
          label: "Valley Bridge · W:220px H:10.000mm" }
      ],
      "LVL-02": [
        { targetWidthPx: 200, targetDeckOffsetPx: 10, widthTolerancePx: 4, offsetTolerancePx: 0.08,
          label: "West Gorge Span · W:200px H:10.000mm" },
        { targetWidthPx: 230, targetDeckOffsetPx: 12, widthTolerancePx: 4, offsetTolerancePx: 0.08,
          label: "East Canyon Span · W:230px H:12.000mm" }
      ],
      "LVL-03": [
        { targetWidthPx: 224, targetDeckOffsetPx: 10.5, widthTolerancePx: 5, offsetTolerancePx: 0.12,
          label: "West Wind Span · W:224px H:10.500mm" },
        { targetWidthPx: 230, targetDeckOffsetPx: 12.0, widthTolerancePx: 5, offsetTolerancePx: 0.12,
          label: "East Wind Span · W:230px H:12.000mm" }
      ],
      "LVL-04": [
        { targetWidthPx: 280, targetDeckOffsetPx: 0, widthTolerancePx: 3, offsetTolerancePx: 0.12,
          label: "B1 · West Approach · W:280px H:0.000mm", chainGroup: "WEST", chainOrder: 1 },
        { targetWidthPx: 250, targetDeckOffsetPx: 4, widthTolerancePx: 3, offsetTolerancePx: 0.12,
          label: "B2 · West Gorge · W:250px H:4.000mm", chainGroup: "WEST", chainOrder: 2 },
        { targetWidthPx: 300, targetDeckOffsetPx: -2, widthTolerancePx: 3, offsetTolerancePx: 0.12,
          label: "B3 · East Spire · W:300px H:-2.000mm", chainGroup: "EAST", chainOrder: 1 },
        { targetWidthPx: 270, targetDeckOffsetPx: 6, widthTolerancePx: 3, offsetTolerancePx: 0.12,
          label: "B4 · East Ridge · W:270px H:6.000mm", chainGroup: "EAST", chainOrder: 2 }
      ],
      "LVL-05": [
        { targetWidthPx: 300, targetDeckOffsetPx: 0, widthTolerancePx: 2, offsetTolerancePx: 4,
          label: "Storm Gale Trestle · Width+Height" }
      ]
    }),
    LEVEL_DEFAULT_SPAN: {
      "LVL-01": 220, "LVL-02": 240, "LVL-03": 224, "LVL-04": 280, "LVL-05": 300
    }
  });

  // ---------------------------------------------------------------------------
  // 2. State
  // ---------------------------------------------------------------------------
  const state = {
    bridges: [],
    selectedIndex: 0,
    host: null,
    initialized: false,
    getLevel: null,
    getBridgeYAt: null,
    getTerrainYAt: null,
    getWindMotion: null
  };

  // ---------------------------------------------------------------------------
  // 3. Helpers
  // ---------------------------------------------------------------------------
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  // ---------------------------------------------------------------------------
  // 4. Host Wiring
  // ---------------------------------------------------------------------------
  function attach(host) {
    state.host = host || null;
    state.getLevel = host && host.getLevel ? host.getLevel : null;
    state.getBridgeYAt = host && host.getBridgeYAt ? host.getBridgeYAt : null;
    state.getTerrainYAt = host && host.getTerrainYAt ? host.getTerrainYAt : null;
    state.getWindMotion = host && host.getWindMotion ? host.getWindMotion : null;
    state.initialized = true;
    rebuild();
  }

  // ---------------------------------------------------------------------------
  // 5. Rebuild (per level)
  // ---------------------------------------------------------------------------
  function rebuild(options) {
    if (!state.getLevel) { state.bridges = []; return; }
    const level = state.getLevel();
    if (!level) { state.bridges = []; return; }

    const preserveState = Boolean(options && options.preserveState);
    const previousById = preserveState
      ? new Map(state.bridges.map((b) => [b.id, b]))
      : new Map();
    const sourceBridges = Array.isArray(level.bridges) ? level.bridges : [];
    const effective = sourceBridges.length > 0 ? sourceBridges : [makeFallbackBridge(level)];

    const levelCode = level.code || "LVL-01";
    const targetsForLevel = CFG.LEVEL_TARGETS[levelCode] || CFG.LEVEL_TARGETS["LVL-01"];

    state.bridges = effective.map((src, idx) => {
      const prev = previousById.get(src.id);
      const defaultSpan = CFG.LEVEL_DEFAULT_SPAN[levelCode] || 220;

      const x1 = typeof src.x1 === "number" ? src.x1 : 320;
      const x2 = typeof src.x2 === "number" ? src.x2 : x1 + defaultSpan;
      const y1 = typeof src.y1 === "number" ? src.y1 : (src.groundY1 || 520) - 16;
      const y2 = typeof src.y2 === "number" ? src.y2 : (src.groundY2 || 520) - 16;
      const centerY = (y1 + y2) * 0.5;

      const deckOffset = prev && prev.levelCode === levelCode
        ? prev.deckOffset
        : (typeof src.initialDeckOffset === "number" ? src.initialDeckOffset : 38);
      const spanExtra = prev && prev.levelCode === levelCode
        ? prev.spanExtra
        : (typeof src.initialSpanExtra === "number" ? src.initialSpanExtra : 0);
      const stiffness = prev && prev.levelCode === levelCode
        ? prev.stiffness
        : (typeof src.initialStiffness === "number"
            ? src.initialStiffness
            : (levelCode === "LVL-03" ? 0.45 : 0.65));
      const stability = prev && prev.levelCode === levelCode ? prev.stability : CFG.STABILITY_MAX;

      const targetCfg = targetsForLevel[idx] || targetsForLevel[0] || {
        targetWidthPx: defaultSpan, targetDeckOffsetPx: 0,
        widthTolerancePx: 4, offsetTolerancePx: 6, label: "Bridge"
      };

      const calibration = prev && prev.levelCode === levelCode && prev.calibration
        ? prev.calibration
        : {
            id: `${src.id || `bridge-${idx + 1}`}-NODE`,
            label: targetCfg.label || `Bridge ${idx + 1} Node`,
            targetWidthPx: targetCfg.targetWidthPx,
            targetDeckOffsetPx: targetCfg.targetDeckOffsetPx,
            widthTolerancePx: targetCfg.widthTolerancePx,
            offsetTolerancePx: targetCfg.offsetTolerancePx,
            measuredWidthPx: NaN,
            measuredOffsetPx: NaN,
            lastErrorMm: NaN,
            status: "UNKNOWN",
            liveStatus: "UNKNOWN",
            liveReady: false,
            committed: false,
            accuracyPct: 0,
            calibrated: false,
            chainLocked: false
          };

      // Ensure chainLocked is always defined on reused calibration objects.
      if (typeof calibration.chainLocked !== "boolean") calibration.chainLocked = false;

      return {
        id: src.id || `bridge-${idx + 1}`,
        index: idx,
        code: (src.code || `B${idx + 1}`).toString(),
        levelCode,
        anchorA: { x: x1, y: y1 },
        anchorB: { x: x2, y: y2 },
        baseCenterY: centerY,
        baseSag: src.sag || 0,
        deckOffset,
        effectiveDeckOffset: deckOffset,
        windSwayX: 0,
        windSwayY: 0,
        windLoadMm: 0,
        swayPhase: src.swayPhase || idx * 1.1,
        spanExtra,
        stiffness,
        stability,
        targetDeckOffset: targetCfg.targetDeckOffsetPx || 0,
        chainGroup: src.chainGroup || targetCfg.chainGroup || null,
        chainOrder: src.chainOrder || targetCfg.chainOrder || 0,
        current: {
          x1, y1, x2, y2, sag: src.sag || 0,
          deckY: centerY - deckOffset,
          widthPx: x2 - x1
        },
        plankColor: src.plankColor || "#8b5e34",
        railColor: src.railColor || "#94a3b8",
        calibration
      };
    });

    if (state.selectedIndex >= state.bridges.length) {
      state.selectedIndex = Math.max(0, state.bridges.length - 1);
    }
    recomputeGeometry();
    applyToLevelBridges();
  }

  function makeFallbackBridge(level) {
    const cx = level && level.stations ? (level.stations.base.x + level.stations.summit.x) * 0.5 : 640;
    const groundY = state.getTerrainYAt ? state.getTerrainYAt(cx) : 520;
    return {
      id: "bridge-fallback", code: "B1",
      x1: cx - 110, x2: cx + 110,
      y1: groundY - 16, y2: groundY - 16,
      sag: 14, plankColor: "#8b5e34", railColor: "#94a3b8"
    };
  }

  // ---------------------------------------------------------------------------
  // 6. Geometry
  // ---------------------------------------------------------------------------
  function recomputeGeometry() {
    state.bridges.forEach((b, idx) => {
      const motion = state.getWindMotion ? state.getWindMotion(b, idx) : null;
      b.windSwayX = motion && typeof motion.swayX === "number" ? motion.swayX : 0;
      b.windSwayY = motion && typeof motion.swayY === "number" ? motion.swayY : 0;
      b.windLoadMm = motion && typeof motion.windLoadMm === "number" ? motion.windLoadMm : 0;
      b.effectiveDeckOffset = b.deckOffset + b.windLoadMm;

      const halfSpan = (b.anchorB.x - b.anchorA.x) * 0.5;
      const centerX = (b.anchorA.x + b.anchorB.x) * 0.5 + b.windSwayX;
      const centerY = (b.anchorA.y + b.anchorB.y) * 0.5;

      const x1 = centerX - halfSpan - b.spanExtra;
      const x2 = centerX + halfSpan + b.spanExtra;
      const deckY = centerY - b.deckOffset;

      const stiffnessFactor = 1 - (b.stiffness - CFG.STIFFNESS_MIN) / (CFG.STIFFNESS_MAX - CFG.STIFFNESS_MIN);
      const sag = b.baseSag * (0.3 + 0.7 * stiffnessFactor);

      b.current.x1 = x1;
      b.current.x2 = x2;
      b.current.y1 = deckY;
      b.current.y2 = deckY;
      b.current.sag = sag;
      b.current.deckY = deckY;
      b.current.widthPx = x2 - x1;

      const err = Math.abs(b.effectiveDeckOffset - b.targetDeckOffset);
      b.errorPx = err;
      if (err <= CFG.TOLERANCE_SAFE) b.state = "SAFE";
      else if (err <= CFG.TOLERANCE_WARN) b.state = "WARN";
      else b.state = "UNSAFE";

      evaluateCalibrationNode(b);
    });
  }

  function applyToLevelBridges() {
    if (!state.getLevel) return;
    const level = state.getLevel();
    if (!level || !Array.isArray(level.bridges)) return;
    state.bridges.forEach((b) => {
      const match = level.bridges.find((lb) => lb.id === b.id);
      if (!match) return;
      match.x1 = b.current.x1;
      match.x2 = b.current.x2;
      match.y1 = b.current.y1;
      match.y2 = b.current.y2;
      match.sag = b.current.sag;
      match.swayY = b.windSwayY || 0;
      match.windSwayX = b.windSwayX || 0;
      match.deckOffset = b.deckOffset;
      match.effectiveDeckOffset = b.effectiveDeckOffset;
      match.state = b.state;
      match.stability = b.stability;
      match.calibration = b.calibration;
      // Phase 12: expose chain metadata to consumers (marble, HUD)
      match.chainGroup = b.chainGroup;
      match.chainOrder = b.chainOrder;
    });
  }

  // ---------------------------------------------------------------------------
  // 7. Stability
  // ---------------------------------------------------------------------------
  function updateStability(dt, damperActive) {
    const recoveryMult = damperActive ? 2.0 : 1.0;
    state.bridges.forEach((b) => {
      let delta = 0;
      if (b.stiffness > 0.9) delta -= CFG.STABILITY_HIGH_STIFF_DECAY * dt * (b.stiffness - 0.9) * 10;
      if (b.errorPx > CFG.TOLERANCE_SAFE) {
        const overshoot = (b.errorPx - CFG.TOLERANCE_SAFE) / 100;
        delta -= CFG.STABILITY_SAG_DECAY * dt * (1 + overshoot * 4) * (damperActive ? 0.45 : 1);
      }
      if (b.state === "SAFE") delta += CFG.STABILITY_RECOVERY * recoveryMult * dt;
      if (b.spanExtra > 60) delta -= 0.4 * dt * ((b.spanExtra - 60) / 40);

      b.stability = clamp(b.stability + delta, CFG.STABILITY_MIN, CFG.STABILITY_MAX);
      if (b.stability < 20 && b.state === "SAFE") b.state = "WARN";
      if (b.stability < 5) b.state = "UNSAFE";
    });
  }

  // ---------------------------------------------------------------------------
  // 8. Update
  // ---------------------------------------------------------------------------
  function update(dt, opts) {
    if (!state.initialized) return;
    if (!isFinite(dt) || dt <= 0) return;
    const bridge = state.bridges[state.selectedIndex];
    if (bridge && opts && !opts.dragActive) {
      const verticalDir = (opts.holdUp ? 1 : 0) - (opts.holdDown ? 1 : 0);
      if (verticalDir !== 0) {
        bridge.deckOffset = clamp(
          bridge.deckOffset + verticalDir * CFG.DECK_NUDGE_KEY_SPEED * dt,
          CFG.DECK_OFFSET_MIN, CFG.DECK_OFFSET_MAX
        );
        recomputeGeometry();
        applyToLevelBridges();
      }
    }
    recomputeGeometry();
    updateStability(dt, Boolean(opts && opts.damperActive));
    applyToLevelBridges();
  }

  // ---------------------------------------------------------------------------
  // 9. Discrete Adjusters & Direct Mouse Helpers
  // ---------------------------------------------------------------------------
  function selectBridge(delta) {
    if (state.bridges.length === 0) return;
    state.selectedIndex = (state.selectedIndex + delta + state.bridges.length) % state.bridges.length;
  }
  function selectBridgeByIndex(index) {
    if (index < 0 || index >= state.bridges.length) return null;
    state.selectedIndex = index;
    return state.bridges[index];
  }
  function setDeckOffset(index, offsetPx) {
    const b = state.bridges[index == null ? state.selectedIndex : index];
    if (!b) return;
    b.deckOffset = clamp(offsetPx, CFG.DECK_OFFSET_MIN, CFG.DECK_OFFSET_MAX);
    recomputeGeometry(); applyToLevelBridges();
  }
  function setSpanExtra(index, spanExtraPx) {
    const b = state.bridges[index == null ? state.selectedIndex : index];
    if (!b) return;
    const halfBase = (b.anchorB.x - b.anchorA.x) * 0.5;
    const minExtra = Math.max(-CFG.SPAN_MIN, CFG.SPAN_MIN * 0.5 - halfBase);
    const maxExtra = Math.min(CFG.SPAN_MAX, CFG.SPAN_MAX * 0.5 - halfBase);
    b.spanExtra = clamp(spanExtraPx, minExtra, maxExtra);
    recomputeGeometry(); applyToLevelBridges();
  }
  function hitTest(x, y) {
    for (let i = 0; i < state.bridges.length; i += 1) {
      const b = state.bridges[i];
      const cur = b.current;
      const swayY = b.windSwayY || 0;
      const leftDist = Math.hypot(x - cur.x1, y - (cur.y1 + swayY - 6));
      if (leftDist <= 18) return { type: "bridge-span-left", index: i, bridge: b };
      const rightDist = Math.hypot(x - cur.x2, y - (cur.y2 + swayY - 6));
      if (rightDist <= 18) return { type: "bridge-span-right", index: i, bridge: b };
      const cx = (cur.x1 + cur.x2) * 0.5;
      const cy = cur.y1 + swayY - 30;
      if (Math.abs(x - cx) <= 66 && Math.abs(y - cy) <= 13) {
        return { type: "bridge-node-chip", index: i, bridge: b };
      }
      if (x >= cur.x1 - 6 && x <= cur.x2 + 6) {
        const t = clamp((x - cur.x1) / Math.max(1, cur.x2 - cur.x1), 0, 1);
        const midY = (cur.y1 + cur.y2) * 0.5 + swayY + cur.sag;
        const deckY = (1 - t) * (1 - t) * (cur.y1 + swayY) +
                      2 * (1 - t) * t * midY +
                      t * t * (cur.y2 + swayY);
        if (y >= deckY - 24 && y <= deckY + 14) {
          return { type: "bridge-deck", index: i, bridge: b };
        }
      }
    }
    return null;
  }
  function raiseDeck() {
    const b = state.bridges[state.selectedIndex]; if (!b) return;
    b.deckOffset = clamp(b.deckOffset + CFG.DECK_NUDGE_PX, CFG.DECK_OFFSET_MIN, CFG.DECK_OFFSET_MAX);
    recomputeGeometry(); applyToLevelBridges();
  }
  function lowerDeck() {
    const b = state.bridges[state.selectedIndex]; if (!b) return;
    b.deckOffset = clamp(b.deckOffset - CFG.DECK_NUDGE_PX, CFG.DECK_OFFSET_MIN, CFG.DECK_OFFSET_MAX);
    recomputeGeometry(); applyToLevelBridges();
  }
  function widenSpan() {
    const b = state.bridges[state.selectedIndex]; if (!b) return;
    b.spanExtra = clamp(b.spanExtra + CFG.SPAN_NUDGE_PX, -CFG.SPAN_MIN, CFG.SPAN_MAX);
    recomputeGeometry(); applyToLevelBridges();
  }
  function narrowSpan() {
    const b = state.bridges[state.selectedIndex]; if (!b) return;
    b.spanExtra = clamp(b.spanExtra - CFG.SPAN_NUDGE_PX, -CFG.SPAN_MIN, CFG.SPAN_MAX);
    recomputeGeometry(); applyToLevelBridges();
  }
  function stiffen() {
    const b = state.bridges[state.selectedIndex]; if (!b) return;
    b.stiffness = clamp(b.stiffness + CFG.STIFFNESS_NUDGE, CFG.STIFFNESS_MIN, CFG.STIFFNESS_MAX);
    recomputeGeometry(); applyToLevelBridges();
  }
  function loosen() {
    const b = state.bridges[state.selectedIndex]; if (!b) return;
    b.stiffness = clamp(b.stiffness - CFG.STIFFNESS_NUDGE, CFG.STIFFNESS_MIN, CFG.STIFFNESS_MAX);
    recomputeGeometry(); applyToLevelBridges();
  }

  // ---------------------------------------------------------------------------
  // 10. Phase 7 + 12 — Calibration Nodes (micrometer-driven + chain gating)
  // ---------------------------------------------------------------------------
  function reportCalibrationReading(bridgeIdOrIndex, reading) {
    const b = findBridge(bridgeIdOrIndex);
    if (!b || !reading) return;
    const c = b.calibration;
    if (typeof reading.measuredWidthPx === "number" && isFinite(reading.measuredWidthPx)) {
      c.measuredWidthPx = reading.measuredWidthPx;
    }
    if (typeof reading.measuredOffsetPx === "number" && isFinite(reading.measuredOffsetPx)) {
      c.measuredOffsetPx = reading.measuredOffsetPx;
    }
    evaluateCalibrationNode(b);
  }

  /**
   * Phase 12 chain-lock resolution.
   * Returns true if this bridge is chain-locked (predecessor not SAFE).
   * ALWAYS re-evaluates the predecessor, so a locked node unlocks the
   * instant its predecessor becomes SAFE.
   */
  function isChainLocked(b) {
    if (!b.chainGroup || !b.chainOrder || b.chainOrder <= 1) return false;
    const predecessor = state.bridges.find(
      (other) => other.chainGroup === b.chainGroup &&
                 other.chainOrder === b.chainOrder - 1 &&
                 other.id !== b.id
    );
    if (!predecessor || !predecessor.calibration) return false;
    return predecessor.calibration.status !== "SAFE";
  }

  function evaluateCalibrationNode(b) {
    const c = b.calibration;
    const wTarget = c.targetWidthPx;
    const oTarget = c.targetDeckOffsetPx;

    // ── Phase 12: chain gating (ALWAYS re-evaluate; never early-return) ──
    const locked = isChainLocked(b);
    c.chainLocked = locked;

    // Sync live measurements with physical (and wind-loaded) bridge state.
    const widthNow = b.current && isFinite(b.current.widthPx) ? b.current.widthPx : c.measuredWidthPx;
    const baseOffsetNow = isFinite(b.deckOffset) ? b.deckOffset : c.measuredOffsetPx;
    const liveOffsetNow = !c.committed && isFinite(b.effectiveDeckOffset)
      ? b.effectiveDeckOffset
      : baseOffsetNow;
    if (isFinite(widthNow)) c.measuredWidthPx = widthNow;
    if (isFinite(liveOffsetNow)) c.measuredOffsetPx = liveOffsetNow;

    // If locked, force UNSAFE state but keep measurements fresh so the node
    // becomes READY the moment the predecessor unlocks.
    if (locked) {
      c.status = "UNSAFE";
      c.liveStatus = "UNSAFE";
      c.liveReady = false;
      c.committed = false;
      c.calibrated = false;
      c.accuracyPct = 0;
      return;
    }

    const wErr = isFinite(c.measuredWidthPx) ? Math.abs(c.measuredWidthPx - wTarget) : NaN;
    const oErr = isFinite(c.measuredOffsetPx) ? Math.abs(c.measuredOffsetPx - oTarget) : NaN;
    const baseOErr = isFinite(baseOffsetNow) ? Math.abs(baseOffsetNow - oTarget) : NaN;

    if (!isFinite(wErr) && !isFinite(oErr)) {
      c.status = "UNKNOWN";
      c.liveStatus = "UNKNOWN";
      c.liveReady = false;
      c.committed = false;
      c.accuracyPct = 0;
      c.calibrated = false;
      return;
    }

    const wScore = isFinite(wErr)
      ? clamp(100 - (wErr / Math.max(c.widthTolerancePx * 4, 1)) * 100, 0, 100)
      : 0;
    const oScore = isFinite(oErr)
      ? clamp(100 - (oErr / Math.max(c.offsetTolerancePx * 4, 0.05)) * 100, 0, 100)
      : 0;
    c.accuracyPct = Math.round((wScore + oScore) / 2);

    const wOk = !isFinite(wErr) || wErr <= c.widthTolerancePx;
    const oOk = !isFinite(oErr) || oErr <= c.offsetTolerancePx;
    const baseOOk = !isFinite(baseOErr) || baseOErr <= c.offsetTolerancePx;
    const wWarn = isFinite(wErr) && wErr <= Math.max(c.widthTolerancePx * 2.5, c.widthTolerancePx + 4);
    const oWarn = isFinite(oErr) && oErr <= Math.max(c.offsetTolerancePx * 6, 0.5);

    c.liveReady = Boolean(isFinite(wErr) && isFinite(oErr) && wOk && oOk);
    if (wOk && oOk) c.liveStatus = "SAFE";
    else if (wWarn && oWarn) c.liveStatus = "WARN";
    else c.liveStatus = "UNSAFE";

    if (c.committed && isFinite(wErr) && isFinite(baseOErr) && wOk && baseOOk) {
      c.status = "SAFE";
      c.calibrated = true;
    } else {
      if (c.committed && !(wOk && baseOOk)) c.committed = false;
      c.status = c.liveReady ? "READY" : c.liveStatus;
      c.calibrated = false;
    }
  }

  function commitManualCalibration(bridgeIdOrIndex) {
    const b = findBridge(bridgeIdOrIndex);
    if (!b) return null;
    b.calibration.measuredWidthPx = b.current.widthPx;
    b.calibration.measuredOffsetPx = isFinite(b.effectiveDeckOffset)
      ? b.effectiveDeckOffset : b.deckOffset;
    evaluateCalibrationNode(b);
    if (b.calibration.liveReady && !b.calibration.chainLocked) {
      b.calibration.committed = true;
      evaluateCalibrationNode(b);
    }
    return b.calibration;
  }

  function clearCalibration(bridgeIdOrIndex) {
    const b = findBridge(bridgeIdOrIndex);
    if (!b) return;
    b.calibration.measuredWidthPx = NaN;
    b.calibration.measuredOffsetPx = NaN;
    b.calibration.committed = false;
    b.calibration.liveReady = false;
    b.calibration.liveStatus = "UNKNOWN";
    b.calibration.status = "UNKNOWN";
    b.calibration.accuracyPct = 0;
    b.calibration.calibrated = false;
  }

  // ---------------------------------------------------------------------------
  // 11. Metrics & Gating
  // ---------------------------------------------------------------------------
  function computeMetrics() {
    const total = state.bridges.length;
    let safe = 0, warn = 0, unsafe = 0, unknown = 0;
    let accuracySum = 0;
    let calibratedCount = 0;

    state.bridges.forEach((b) => {
      if (b.state === "SAFE") safe += 1;
      else if (b.state === "WARN") warn += 1;
      else unsafe += 1;

      const scale = Math.max(CFG.TOLERANCE_WARN * 2, 1);
      accuracySum += clamp(100 - (b.errorPx / scale) * 100, 0, 100);

      const c = b.calibration;
      if (c) {
        if (c.status === "SAFE") calibratedCount += 1;
        else if (c.status === "UNKNOWN") unknown += 1;
      }
    });

    return {
      total, safe, warn, unsafe, unknown,
      allSafe: total > 0 && safe === total,
      allCalibrated: total > 0 && calibratedCount === total,
      calibratedCount,
      accuracyPct: total > 0 ? Math.round(accuracySum / total) : 0
    };
  }

  function isCalibrationSafe() {
    if (state.bridges.length === 0) return true;
    // Re-evaluate every node first so chainLocked reflects the latest predecessor state.
    state.bridges.forEach((b) => evaluateCalibrationNode(b));
    return state.bridges.every((b) =>
      b.calibration &&
      b.calibration.status === "SAFE" &&
      !b.calibration.chainLocked
    );
  }

  function getOverallAccuracyPct() {
    if (state.bridges.length === 0) return 100;
    let sum = 0;
    state.bridges.forEach((b) => {
      const c = b.calibration;
      sum += c && isFinite(c.accuracyPct) ? c.accuracyPct : 0;
    });
    return Math.round(sum / state.bridges.length);
  }

  function getChainStatus() {
    const groups = {};
    state.bridges.forEach((b) => {
      if (!b.chainGroup) return;
      if (!groups[b.chainGroup]) groups[b.chainGroup] = { total: 0, safe: 0, locked: 0 };
      groups[b.chainGroup].total += 1;
      if (b.calibration && b.calibration.status === "SAFE") groups[b.chainGroup].safe += 1;
      if (b.calibration && b.calibration.chainLocked) groups[b.chainGroup].locked += 1;
    });
    return groups;
  }

  // ---------------------------------------------------------------------------
  // 12. Micrometer Hooks
  // ---------------------------------------------------------------------------
  function getDeckYOffsetMicrons(index) {
    const b = state.bridges[index == null ? state.selectedIndex : index];
    if (!b) return 0;
    return Math.round((b.targetDeckOffset - b.deckOffset) * CFG.MICRONS_PER_PIXEL);
  }
  function nudgeDeckMicrons(deltaMicrons, index) {
    const b = state.bridges[index == null ? state.selectedIndex : index];
    if (!b) return;
    const deltaPx = deltaMicrons / CFG.MICRONS_PER_PIXEL;
    b.deckOffset = clamp(b.deckOffset + deltaPx, CFG.DECK_OFFSET_MIN, CFG.DECK_OFFSET_MAX);
    recomputeGeometry(); applyToLevelBridges();
  }

  // ---------------------------------------------------------------------------
  // 13. Accessors
  // ---------------------------------------------------------------------------
  function getBridges() { return state.bridges; }
  function getSelected() { return state.bridges[state.selectedIndex] || null; }
  function getSelectedIndex() { return state.selectedIndex; }
  function findBridge(idOrIndex) {
    if (typeof idOrIndex === "number") return state.bridges[idOrIndex] || null;
    return state.bridges.find((b) => b.id === idOrIndex) || null;
  }
  function sampleDeckY(bridgeIdOrIndex, x) {
    const b = findBridge(bridgeIdOrIndex);
    if (!b) return null;
    if (!state.getBridgeYAt) return null;
    const level = state.getLevel ? state.getLevel() : null;
    if (!level || !Array.isArray(level.bridges)) return null;
    const levelBridge = level.bridges.find((lb) => lb.id === b.id);
    if (!levelBridge) return null;
    return state.getBridgeYAt(levelBridge, x);
  }

  // ---------------------------------------------------------------------------
  // 14. Rendering
  // ---------------------------------------------------------------------------
  function render(ctx, isGameplay, interactionState) {
    if (!state.initialized || state.bridges.length === 0) return;

    const hoverTarget = interactionState && interactionState.hoverTarget ? interactionState.hoverTarget : null;
    const activeDrag = interactionState && interactionState.activeDrag ? interactionState.activeDrag : null;
    const damperOn = Boolean(interactionState && interactionState.damperOn);
    const laserGuideOn = Boolean(interactionState && interactionState.laserGuideOn);
    const tutorialHighlight = interactionState && interactionState.tutorialHighlight ? interactionState.tutorialHighlight : "";
    const pulseWave = 0.5 + 0.5 * Math.sin(
      (interactionState && typeof interactionState.elapsed === "number" ? interactionState.elapsed : 0) * 5.2
    );

    state.bridges.forEach((b) => {
      const cur = b.current;
      const swayY = b.windSwayY || 0;
      const x1 = cur.x1, x2 = cur.x2, y1 = cur.y1 + swayY, y2 = cur.y2 + swayY;
      const sag = cur.sag;
      const midX = (x1 + x2) * 0.5;
      const midY = (y1 + y2) * 0.5 + sag;

      const isDeckHovered = isGameplay && hoverTarget &&
        (hoverTarget.type === "bridge-deck" || hoverTarget.type === "bridge-node-chip") &&
        hoverTarget.index === b.index;
      const isLeftHovered = isGameplay && hoverTarget &&
        hoverTarget.type === "bridge-span-left" && hoverTarget.index === b.index;
      const isRightHovered = isGameplay && hoverTarget &&
        hoverTarget.type === "bridge-span-right" && hoverTarget.index === b.index;
      const isDeckDragged = isGameplay && activeDrag &&
        (activeDrag.type === "bridge-deck" || activeDrag.type === "bridge-node-chip") &&
        activeDrag.index === b.index;
      const isLeftDragged = isGameplay && activeDrag &&
        activeDrag.type === "bridge-span-left" && activeDrag.index === b.index;
      const isRightDragged = isGameplay && activeDrag &&
        activeDrag.type === "bridge-span-right" && activeDrag.index === b.index;
      const isHighlighted = isDeckHovered || isDeckDragged ||
        isLeftHovered || isRightHovered || isLeftDragged || isRightDragged;

      let railColor = b.railColor;
      let glow = null;
      const nodeStatus = b.calibration ? b.calibration.status : "UNKNOWN";
      if (nodeStatus === "SAFE") { railColor = CFG.RAIL_COLOR_SAFE; glow = "rgba(16,185,129,0.35)"; }
      else if (nodeStatus === "READY") { railColor = CFG.GUIDE_COLOR; glow = "rgba(56,189,248,0.42)"; }
      else if (nodeStatus === "WARN") { railColor = CFG.RAIL_COLOR_WARN; glow = "rgba(245,158,11,0.3)"; }
      else if (nodeStatus === "UNSAFE") { railColor = CFG.RAIL_COLOR_UNSAFE; glow = "rgba(239,68,68,0.35)"; }
      else { railColor = CFG.RAIL_COLOR_UNKNOWN; glow = "rgba(148,163,184,0.18)"; }

      if (isDeckHovered || isDeckDragged) {
        glow = isDeckDragged ? "rgba(251,191,36,0.52)" : "rgba(56,189,248,0.48)";
      } else if (isGameplay && tutorialHighlight === "bridge-deck") {
        glow = `rgba(56,189,248,${(0.28 + pulseWave * 0.32).toFixed(2)})`;
      }

      if (glow) {
        ctx.save();
        ctx.strokeStyle = glow;
        ctx.lineWidth = isHighlighted ? 14 : 10;
        ctx.beginPath();
        ctx.moveTo(x1, y1 - 4);
        ctx.quadraticCurveTo(midX, midY - 4, x2, y2 - 4);
        ctx.stroke();
        ctx.restore();
      }

      ctx.strokeStyle = isDeckHovered ? "#38bdf8" : isDeckDragged ? "#fbbf24" : railColor;
      ctx.lineWidth = isHighlighted ? 2.6 : 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - 18); ctx.quadraticCurveTo(midX, midY - 18, x2, y2 - 18);
      ctx.moveTo(x1, y1 - 10); ctx.quadraticCurveTo(midX, midY - 10, x2, y2 - 10);
      ctx.stroke();

      const steps = Math.max(6, Math.floor((x2 - x1) / 14));
      ctx.fillStyle = b.plankColor;
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const px = x1 + (x2 - x1) * t;
        const py = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * midY + t * t * y2;
        ctx.fillRect(px - 5, py - 2, 10, 4);
      }

      ctx.strokeStyle = "rgba(148,163,184,0.65)";
      ctx.lineWidth = 1;
      for (let i = 0; i <= steps; i += 2) {
        const t = i / steps;
        const px = x1 + (x2 - x1) * t;
        const py = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * midY + t * t * y2;
        const railY = (1 - t) * (1 - t) * (y1 - 18) + 2 * (1 - t) * t * (midY - 18) + t * t * (y2 - 18);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, railY); ctx.stroke();
      }

      const spanTutorialPulse = isGameplay && tutorialHighlight === "bridge-span";
      drawAnchor(ctx, x1, y1, railColor, isLeftHovered || isLeftDragged || spanTutorialPulse, isLeftDragged, damperOn);
      drawAnchor(ctx, x2, y2, railColor, isRightHovered || isRightDragged || spanTutorialPulse, isRightDragged, damperOn);

      if (isGameplay) {
        const guideY = (b.anchorA.y + b.anchorB.y) * 0.5 - b.targetDeckOffset;
        const halfTargetW = b.calibration ? b.calibration.targetWidthPx * 0.5 : (b.anchorB.x - b.anchorA.x) * 0.5;
        const bCenterX = (b.anchorA.x + b.anchorB.x) * 0.5;
        const tx1 = bCenterX - halfTargetW;
        const tx2 = bCenterX + halfTargetW;

        ctx.save();
        ctx.strokeStyle = CFG.GUIDE_COLOR;
        ctx.lineWidth = tutorialHighlight === "bridge-deck" ? 2.2 : 1.5;
        ctx.setLineDash([6, 5]);
        ctx.globalAlpha = 0.88;
        ctx.beginPath();
        ctx.moveTo(tx1 - 24, guideY);
        ctx.lineTo(tx2 + 24, guideY);
        ctx.stroke();
        ctx.setLineDash([]);

        const bandHalf = (b.levelCode === "LVL-01" || b.levelCode === "LVL-02" || b.levelCode === "LVL-03") ? 6 : CFG.TOLERANCE_WARN;
        const bandColor =
          nodeStatus === "SAFE" ? "rgba(16,185,129,0.18)"
            : nodeStatus === "READY" ? "rgba(56,189,248,0.18)"
            : nodeStatus === "WARN" ? "rgba(245,158,11,0.16)"
            : nodeStatus === "UNSAFE" ? "rgba(239,68,68,0.12)"
            : "rgba(148,163,184,0.10)";
        ctx.fillStyle = bandColor;
        ctx.fillRect(tx1 - 24, guideY - bandHalf, (tx2 - tx1) + 48, bandHalf * 2);

        if ((laserGuideOn || b.levelCode === "LVL-01" || b.levelCode === "LVL-02" || b.levelCode === "LVL-03") && b.calibration) {
          ctx.strokeStyle = tutorialHighlight === "bridge-span"
            ? `rgba(56, 189, 248, ${(0.65 + pulseWave * 0.35).toFixed(2)})`
            : "rgba(56, 189, 248, 0.9)";
          ctx.lineWidth = tutorialHighlight === "bridge-span" ? 2.2 : 1.5;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(tx1, guideY - 26); ctx.lineTo(tx1, guideY + 18);
          ctx.moveTo(tx2, guideY - 26); ctx.lineTo(tx2, guideY + 18);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = "rgba(10, 19, 31, 0.9)";
          const wDiff = Math.round(cur.widthPx - b.calibration.targetWidthPx);
          const hDiff = (b.deckOffset - b.targetDeckOffset).toFixed(b.levelCode === "LVL-01" ? 3 : 1);
          const targetLabel = laserGuideOn
            ? `W:${Math.round(cur.widthPx)}/${b.calibration.targetWidthPx} (${wDiff >= 0 ? "+" : ""}${wDiff}) · H:${b.deckOffset.toFixed(3)}/${b.targetDeckOffset.toFixed(3)} (${Number(hDiff) >= 0 ? "+" : ""}${hDiff})`
            : `TARGET W: ${b.calibration.targetWidthPx} px · H: ${b.targetDeckOffset.toFixed(3)} mm`;
          ctx.font = "700 10px 'Consolas', monospace";
          const lw = ctx.measureText(targetLabel).width + 12;
          roundRectPath(ctx, midX - lw * 0.5, guideY + 16, lw, 16, 4);
          ctx.fill();
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = "#bae6fd";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(targetLabel, midX, guideY + 24);
        }
        ctx.restore();

        const chipHovered = Boolean(isGameplay && hoverTarget &&
          hoverTarget.type === "bridge-node-chip" && hoverTarget.index === b.index);
        drawCalibrationNodeChip(ctx, b, isDeckHovered || isDeckDragged || chipHovered,
          b.index === state.selectedIndex, tutorialHighlight === "commit", pulseWave);

        if (b.index === state.selectedIndex) {
          ctx.save();
          ctx.strokeStyle = spanTutorialPulse ? "#38bdf8" : CFG.NODE_COLOR;
          ctx.lineWidth = spanTutorialPulse ? 2.4 : 2;
          ctx.globalAlpha = spanTutorialPulse ? 0.55 + pulseWave * 0.45 : 0.9;
          const ringR = spanTutorialPulse ? 12 + pulseWave * 3 : 11;
          ctx.beginPath(); ctx.arc(x1, y1 - 6, ringR, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(x2, y2 - 6, ringR, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }
    });
  }

  function drawCalibrationNodeChip(ctx, b, highlighted, isSelected, tutorialPulse, pulseWave) {
    const c = b.calibration;
    if (!c) return;
    const cx = (b.current.x1 + b.current.x2) * 0.5;
    const cy = b.current.y1 + (b.windSwayY || 0) - 30;

    let color = "#94a3b8";
    if (c.chainLocked) color = "#ef4444";
    else if (c.status === "SAFE") color = CFG.NODE_SAFE;
    else if (c.status === "READY") color = CFG.GUIDE_COLOR;
    else if (c.status === "UNSAFE") color = CFG.NODE_UNSAFE;
    else if (c.status === "WARN") color = CFG.RAIL_COLOR_WARN;

    ctx.save();
    ctx.fillStyle = "rgba(15,30,48,0.92)";
    const label = c.chainLocked
      ? `${c.id} · LOCKED`
      : c.status === "READY" ? `${c.id} · COMMIT [K]` : `${c.id} · ${c.status}`;
    const w = (c.status === "READY" || c.chainLocked) ? 156 : 132;
    const h = 22;
    roundRectPath(ctx, cx - w * 0.5, cy - h * 0.5, w, h, 6);
    ctx.fill();
    ctx.strokeStyle = tutorialPulse
      ? `rgba(56,189,248,${(0.65 + (pulseWave || 0) * 0.35).toFixed(2)})`
      : highlighted ? "#38bdf8" : isSelected ? "#c4b5fd" : color;
    ctx.lineWidth = tutorialPulse || highlighted ? 2.4 : 1.5;
    ctx.stroke();

    const accW = Math.max(0, Math.min(1, (c.accuracyPct || 0) / 100)) * (w - 8);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(cx - w * 0.5 + 4, cy + h * 0.5 - 5, accW, 2.5);
    ctx.globalAlpha = 1;

    ctx.fillStyle = c.status === "READY" ? "#bae6fd" : "#e2e8f0";
    ctx.font = "600 10.5px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, cx, cy);
    ctx.restore();
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function drawAnchor(ctx, x, y, color, highlighted, dragging, damperOn) {
    ctx.save();
    if (damperOn) {
      ctx.strokeStyle = "rgba(16, 185, 129, 0.55)";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x, y - 6, 9, 0, Math.PI * 2); ctx.stroke();
    }
    if (highlighted) {
      ctx.strokeStyle = dragging ? "#fbbf24" : "#38bdf8";
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(x, y - 6, 14, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = highlighted ? "#38bdf8" : (color || "#94a3b8");
    ctx.strokeStyle = "rgba(15,30,48,0.85)";
    ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.arc(x, y - 6, highlighted ? 5.8 : 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 2); ctx.lineTo(x + 4, y - 2); ctx.lineTo(x, y + 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 15. Export
  // ---------------------------------------------------------------------------
  globalScope.AdjustableBridge = {
    attach, rebuild, update, render,
    selectBridge, selectBridgeByIndex, getSelected, getSelectedIndex,
    getBridges, findBridge,
    raiseDeck, lowerDeck, widenSpan, narrowSpan, stiffen, loosen,
    setDeckOffset, setSpanExtra, hitTest,
    computeMetrics, sampleDeckY,
    getDeckYOffsetMicrons, nudgeDeckMicrons,
    reportCalibrationReading, commitManualCalibration, clearCalibration,
    isCalibrationSafe, getOverallAccuracyPct, getChainStatus,
    CFG
  };
})(window);