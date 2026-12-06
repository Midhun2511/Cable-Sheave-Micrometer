/**
 * bridge.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 5: Adjustable Bridge System
 *
 * A self-contained module (`AdjustableBridge`) that wraps the bridge descriptors
 * already present in `levels/levels.js` and layers adjustable, calibratable,
 * stability-driven state on top of them — WITHOUT replacing the existing
 * `level.bridges` array. `script.js` and `marble.js` both consume this module.
 *
 * Features:
 *  1. Narrow suspended bridge sections (per-level bridge set)
 *  2. Adjustable deck height, span width & stiffness
 *  3. Connection points (anchors) at each end of every bridge
 *  4. Multiple bridge configurations (per-level presets + per-bridge custom)
 *  5. Safe / warning / unsafe calibration states based on deck-vs-guide error
 *  6. Marble ↔ bridge collision via `sampleDeckY(x)` (delegated to LevelUtils)
 *  7. Visual indicators: target guide, tolerance band, alignment color
 *  8. Bridge stability variable (drops when over/under-stretched or too stiff)
 *  9. Micrometer-ready hooks: `getDeckYOffsetMicrons()` and `nudgeDeckMicrons()`
 * 10. Reusable across all five levels via per-level config maps
 */

(function initializeAdjustableBridge(globalScope) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Configuration Constants
  // ---------------------------------------------------------------------------
  const CFG = Object.freeze({
    // Deck height adjustment (px)
    DECK_OFFSET_MIN: -120,
    DECK_OFFSET_MAX: 120,
    DECK_NUDGE_PX: 2.0,
    DECK_NUDGE_KEY_SPEED: 42, // px / sec while holding Shift+W/S
    // Span width adjustment (px) — how far the bridge ends extend
    SPAN_MIN: 120,
    SPAN_MAX: 420,
    SPAN_NUDGE_PX: 4.0,
    // Stiffness (0.2 = floppy, 1.0 = rigid)
    STIFFNESS_MIN: 0.2,
    STIFFNESS_MAX: 1.0,
    STIFFNESS_NUDGE: 0.02,
    // Calibration tolerances (px) — deck vs target guide
    TOLERANCE_SAFE: 6, // |err| <= 6  -> SAFE (emerald)
    TOLERANCE_WARN: 20, // |err| <= 20 -> WARN (amber)
    // else -> UNSAFE (red) — marble will fall
    // Stability model
    STABILITY_MAX: 100,
    STABILITY_MIN: 0,
    STABILITY_SAG_DECAY: 0.9, // per second, when deck misaligned
    STABILITY_HIGH_STIFF_DECAY: 0.35,
    STABILITY_RECOVERY: 6.0, // per second when aligned
    // Micrometer integration (Phase 6 hook)
    MICRONS_PER_PIXEL: 1000, // 1 px = 1000 microns (0.001 px = 1 µm)
    // Rendering
    RAIL_COLOR_SAFE: "#10b981",
    RAIL_COLOR_WARN: "#f59e0b",
    RAIL_COLOR_UNSAFE: "#ef4444",
    GUIDE_COLOR: "#38bdf8",
    // Level default spawn specs for each bridge index (per level code)
    LEVEL_DEFAULT_SPAN: {
      "LVL-01": 220,
      "LVL-02": 240,
      "LVL-03": 260,
      "LVL-04": 280,
      "LVL-05": 300
    }
  });

  // ---------------------------------------------------------------------------
  // 2. Module State
  // ---------------------------------------------------------------------------
  const state = {
    bridges: [], // runtime array of adjustable bridge objects
    selectedIndex: 0,
    host: null,
    initialized: false,
    // Cached helpers
    getLevel: null,
    getBridgeYAt: null,
    getTerrainYAt: null
  };

  // ---------------------------------------------------------------------------
  // 3. Host Wiring
  // ---------------------------------------------------------------------------
  function attach(host) {
    state.host = host || null;
    state.getLevel = host && host.getLevel ? host.getLevel : null;
    state.getBridgeYAt = host && host.getBridgeYAt ? host.getBridgeYAt : null;
    state.getTerrainYAt = host && host.getTerrainYAt ? host.getTerrainYAt : null;
    state.initialized = true;
    rebuild();
  }

  /**
   * Rebuild the adjustable bridge runtime from the active level's `bridges`.
   * Called whenever a new level is loaded or the marble is reset.
   * Preserves current adjuster values if the same bridge id is reused.
   */
  function rebuild() {
    if (!state.getLevel) {
      state.bridges = [];
      return;
    }
    const level = state.getLevel();
    if (!level) {
      state.bridges = [];
      return;
    }
    const previousById = new Map(state.bridges.map((b) => [b.id, b]));
    const sourceBridges = Array.isArray(level.bridges) ? level.bridges : [];

    // If a level has no bridges, synthesize a default one so the system is
    // always exercised across all five levels.
    const effective =
      sourceBridges.length > 0 ? sourceBridges : [makeFallbackBridge(level)];

    state.bridges = effective.map((src, idx) => {
      const prev = previousById.get(src.id);
      const levelCode = level.code || "LVL-01";
      const defaultSpan = CFG.LEVEL_DEFAULT_SPAN[levelCode] || 220;

      // Base geometry from the level blueprint
      const x1 = typeof src.x1 === "number" ? src.x1 : 320;
      const x2 = typeof src.x2 === "number" ? src.x2 : x1 + defaultSpan;
      const y1 = typeof src.y1 === "number" ? src.y1 : (src.groundY1 || 520) - 16;
      const y2 = typeof src.y2 === "number" ? src.y2 : (src.groundY2 || 520) - 16;
      const centerY = (y1 + y2) * 0.5;

      // Target deck guide = the original authored deck height (safe calibration)
      const targetDeckOffset = 0;

      // Runtime adjustable state (inherit from previous if same bridge)
      const deckOffset = prev ? prev.deckOffset : 38; // start misaligned
      const spanExtra = prev ? prev.spanExtra : 0;
      const stiffness = prev ? prev.stiffness : 0.65;
      const stability = prev ? prev.stability : CFG.STABILITY_MAX;

      return {
        id: src.id || `bridge-${idx + 1}`,
        index: idx,
        code: (src.code || `B${idx + 1}`).toString(),
        levelCode,

        // Authored connection points (kept stable across adjustments)
        anchorA: { x: x1, y: y1 },
        anchorB: { x: x2, y: y2 },

        // Authored midpoint / sag
        baseCenterY: centerY,
        baseSag: src.sag || 0,

        // Adjustable state
        deckOffset, // px above (+) / below (-) target guide
        spanExtra, // px extension on each side of span
        stiffness, // 0.2 floppy → 1.0 rigid
        stability, // 0..100

        // Calibration target
        targetDeckOffset,

        // Derived (recomputed on every update)
        current: {
          x1,
          y1,
          x2,
          y2,
          sag: src.sag || 0,
          deckY: centerY - deckOffset
        },

        // Palette (kept from original for consistency)
        plankColor: src.plankColor || "#8b5e34",
        railColor: src.railColor || "#94a3b8"
      };
    });

    // Clamp selected index
    if (state.selectedIndex >= state.bridges.length) {
      state.selectedIndex = Math.max(0, state.bridges.length - 1);
    }

    // Apply initial geometry to level.bridges so existing consumers see it
    applyToLevelBridges();
  }

  /**
   * Fallback bridge for levels with no authored bridges.
   */
  function makeFallbackBridge(level) {
    const cx = level && level.stations ? (level.stations.base.x + level.stations.summit.x) * 0.5 : 640;
    const groundY = state.getTerrainYAt ? state.getTerrainYAt(cx) : 520;
    return {
      id: "bridge-fallback",
      code: "B1",
      x1: cx - 110,
      x2: cx + 110,
      y1: groundY - 16,
      y2: groundY - 16,
      sag: 14,
      plankColor: "#8b5e34",
      railColor: "#94a3b8"
    };
  }

  // ---------------------------------------------------------------------------
  // 4. Geometry & Update
  // ---------------------------------------------------------------------------
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  /**
   * Recompute derived geometry for each bridge after an adjuster change.
   * Also re-syncs `level.bridges[i]` so `LevelUtils.getBridgeYAt` returns the
   * adjusted deck, so existing marble collision continues to work.
   */
  function recomputeGeometry() {
    state.bridges.forEach((b) => {
      const halfSpan = (b.anchorB.x - b.anchorA.x) * 0.5;
      const centerX = (b.anchorA.x + b.anchorB.x) * 0.5;
      const centerY = (b.anchorA.y + b.anchorB.y) * 0.5;

      // Apply span widening: move each anchor outward symmetrically
      const x1 = centerX - halfSpan - b.spanExtra;
      const x2 = centerX + halfSpan + b.spanExtra;

      // Deck target = centerY - deckOffset
      const deckY = centerY - b.deckOffset;

      // Adaptive sag: stiffer bridge = less sag
      const stiffnessFactor = 1 - (b.stiffness - CFG.STIFFNESS_MIN) / (CFG.STIFFNESS_MAX - CFG.STIFFNESS_MIN);
      const sag = b.baseSag * (0.3 + 0.7 * stiffnessFactor);

      b.current.x1 = x1;
      b.current.x2 = x2;
      b.current.y1 = deckY;
      b.current.y2 = deckY;
      b.current.sag = sag;
      b.current.deckY = deckY;

      // Calibration error against target guide
      const err = Math.abs(b.deckOffset - b.targetDeckOffset);
      b.errorPx = err;
      if (err <= CFG.TOLERANCE_SAFE) {
        b.state = "SAFE";
      } else if (err <= CFG.TOLERANCE_WARN) {
        b.state = "WARN";
      } else {
        b.state = "UNSAFE";
      }
    });
  }

  /**
   * Push adjusted geometry into the active level's `bridges` array so that
   * `LevelUtils.getBridgeYAt` (used by marble.js and script.js) sees the
   * new deck curve.
   */
  function applyToLevelBridges() {
    if (!state.getLevel) {
      return;
    }
    const level = state.getLevel();
    if (!level || !Array.isArray(level.bridges)) {
      return;
    }
    state.bridges.forEach((b) => {
      const match = level.bridges.find((lb) => lb.id === b.id);
      if (!match) {
        return;
      }
      match.x1 = b.current.x1;
      match.x2 = b.current.x2;
      match.y1 = b.current.y1;
      match.y2 = b.current.y2;
      match.sag = b.current.sag;
      match.deckOffset = b.deckOffset;
      match.state = b.state;
      match.stability = b.stability;
    });
  }

  // ---------------------------------------------------------------------------
  // 5. Stability Model
  // ---------------------------------------------------------------------------
  function updateStability(dt) {
    state.bridges.forEach((b) => {
      let delta = 0;

      // High stiffness decays stability (rigid bridges snap under wind)
      if (b.stiffness > 0.9) {
        delta -= CFG.STABILITY_HIGH_STIFF_DECAY * dt * (b.stiffness - 0.9) * 10;
      }
      // Misalignment decays stability based on error magnitude
      if (b.errorPx > CFG.TOLERANCE_SAFE) {
        const overshoot = (b.errorPx - CFG.TOLERANCE_SAFE) / 100;
        delta -= CFG.STABILITY_SAG_DECAY * dt * (1 + overshoot * 4);
      }
      // Recovery when aligned
      if (b.state === "SAFE") {
        delta += CFG.STABILITY_RECOVERY * dt;
      }
      // Span-stretch stability: extended spans are less stable
      if (b.spanExtra > 60) {
        delta -= 0.4 * dt * ((b.spanExtra - 60) / 40);
      }

      b.stability = clamp(b.stability + delta, CFG.STABILITY_MIN, CFG.STABILITY_MAX);

      // Very low stability forces UNSAFE state even if aligned
      if (b.stability < 20 && b.state === "SAFE") {
        b.state = "WARN";
      }
      if (b.stability < 5) {
        b.state = "UNSAFE";
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 6. Update Loop
  // ---------------------------------------------------------------------------
  /**
   * Advance bridge simulation.
   * @param {number} dt
   * @param {Object} [opts]
   * @param {boolean} [opts.holdUp]  - raise selected deck
   * @param {boolean} [opts.holdDown]- lower selected deck
   */
  function update(dt, opts) {
    if (!state.initialized) {
      return;
    }
    if (!isFinite(dt) || dt <= 0) {
      return;
    }

    const bridge = state.bridges[state.selectedIndex];
    if (bridge && opts) {
      let changed = false;
      if (opts.holdUp) {
        bridge.deckOffset = clamp(
          bridge.deckOffset + CFG.DECK_NUDGE_KEY_SPEED * dt,
          CFG.DECK_OFFSET_MIN,
          CFG.DECK_OFFSET_MAX
        );
        changed = true;
      }
      if (opts.holdDown) {
        bridge.deckOffset = clamp(
          bridge.deckOffset - CFG.DECK_NUDGE_KEY_SPEED * dt,
          CFG.DECK_OFFSET_MIN,
          CFG.DECK_OFFSET_MAX
        );
        changed = true;
      }
      if (changed) {
        recomputeGeometry();
        applyToLevelBridges();
      }
    }

    recomputeGeometry();
    updateStability(dt);
    applyToLevelBridges();
  }

  // ---------------------------------------------------------------------------
  // 7. Discrete Adjusters (key / button driven)
  // ---------------------------------------------------------------------------
  function selectBridge(delta) {
    if (state.bridges.length === 0) {
      return;
    }
    state.selectedIndex =
      (state.selectedIndex + delta + state.bridges.length) % state.bridges.length;
  }

  function raiseDeck() {
    const b = state.bridges[state.selectedIndex];
    if (!b) return;
    b.deckOffset = clamp(b.deckOffset + CFG.DECK_NUDGE_PX, CFG.DECK_OFFSET_MIN, CFG.DECK_OFFSET_MAX);
    recomputeGeometry();
    applyToLevelBridges();
  }

  function lowerDeck() {
    const b = state.bridges[state.selectedIndex];
    if (!b) return;
    b.deckOffset = clamp(b.deckOffset - CFG.DECK_NUDGE_PX, CFG.DECK_OFFSET_MIN, CFG.DECK_OFFSET_MAX);
    recomputeGeometry();
    applyToLevelBridges();
  }

  function widenSpan() {
    const b = state.bridges[state.selectedIndex];
    if (!b) return;
    b.spanExtra = clamp(b.spanExtra + CFG.SPAN_NUDGE_PX, -CFG.SPAN_MIN, CFG.SPAN_MAX);
    recomputeGeometry();
    applyToLevelBridges();
  }

  function narrowSpan() {
    const b = state.bridges[state.selectedIndex];
    if (!b) return;
    b.spanExtra = clamp(b.spanExtra - CFG.SPAN_NUDGE_PX, -CFG.SPAN_MIN, CFG.SPAN_MAX);
    recomputeGeometry();
    applyToLevelBridges();
  }

  function stiffen() {
    const b = state.bridges[state.selectedIndex];
    if (!b) return;
    b.stiffness = clamp(b.stiffness + CFG.STIFFNESS_NUDGE, CFG.STIFFNESS_MIN, CFG.STIFFNESS_MAX);
    recomputeGeometry();
    applyToLevelBridges();
  }

  function loosen() {
    const b = state.bridges[state.selectedIndex];
    if (!b) return;
    b.stiffness = clamp(b.stiffness - CFG.STIFFNESS_NUDGE, CFG.STIFFNESS_MIN, CFG.STIFFNESS_MAX);
    recomputeGeometry();
    applyToLevelBridges();
  }

  // ---------------------------------------------------------------------------
  // 8. Calibration Metrics
  // ---------------------------------------------------------------------------
  function computeMetrics() {
    const total = state.bridges.length;
    let safe = 0;
    let warn = 0;
    let unsafe = 0;
    let accuracySum = 0;
    state.bridges.forEach((b) => {
      if (b.state === "SAFE") safe += 1;
      else if (b.state === "WARN") warn += 1;
      else unsafe += 1;
      // Accuracy percentage: 100 at err=0, 0 at err=TOLERANCE_WARN*2
      const scale = Math.max(CFG.TOLERANCE_WARN * 2, 1);
      const acc = clamp(100 - (b.errorPx / scale) * 100, 0, 100);
      accuracySum += acc;
    });
    return {
      total,
      safe,
      warn,
      unsafe,
      allSafe: total > 0 && safe === total,
      accuracyPct: total > 0 ? Math.round(accuracySum / total) : 0
    };
  }

  // ---------------------------------------------------------------------------
  // 9. Micrometer Integration Hooks (Phase 6 prep)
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
    recomputeGeometry();
    applyToLevelBridges();
  }

  // ---------------------------------------------------------------------------
  // 10. Accessors
  // ---------------------------------------------------------------------------
  function getBridges() {
    return state.bridges;
  }

  function getSelected() {
    return state.bridges[state.selectedIndex] || null;
  }

  function getSelectedIndex() {
    return state.selectedIndex;
  }

  /**
   * Returns a bridge by level-bridges array index, or by id.
   */
  function findBridge(idOrIndex) {
    if (typeof idOrIndex === "number") {
      return state.bridges[idOrIndex] || null;
    }
    return state.bridges.find((b) => b.id === idOrIndex) || null;
  }

  /**
   * Same shape as `LevelUtils.getBridgeYAt` for the marble. Delegates to the
   * active level's `bridges` array (which `applyToLevelBridges()` keeps synced).
   */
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
  // 11. Rendering
  // ---------------------------------------------------------------------------
  function render(ctx, isGameplay) {
    if (!state.initialized || state.bridges.length === 0) {
      return;
    }

    state.bridges.forEach((b) => {
      const cur = b.current;
      const x1 = cur.x1;
      const x2 = cur.x2;
      const y1 = cur.y1;
      const y2 = cur.y2;
      const sag = cur.sag;
      const midX = (x1 + x2) * 0.5;
      const midY = (y1 + y2) * 0.5 + sag;

      // --- Safety color for rails/planks ---
      let railColor = b.railColor;
      let glow = null;
      if (b.state === "SAFE") {
        railColor = CFG.RAIL_COLOR_SAFE;
        glow = "rgba(16,185,129,0.35)";
      } else if (b.state === "WARN") {
        railColor = CFG.RAIL_COLOR_WARN;
        glow = "rgba(245,158,11,0.3)";
      } else {
        railColor = CFG.RAIL_COLOR_UNSAFE;
        glow = "rgba(239,68,68,0.35)";
      }

      // --- Safety halo behind the bridge ---
      if (glow) {
        ctx.save();
        ctx.strokeStyle = glow;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(x1, y1 - 4);
        ctx.quadraticCurveTo(midX, midY - 4, x2, y2 - 4);
        ctx.stroke();
        ctx.restore();
      }

      // --- Upper rail cables ---
      ctx.strokeStyle = railColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - 18);
      ctx.quadraticCurveTo(midX, midY - 18, x2, y2 - 18);
      ctx.moveTo(x1, y1 - 10);
      ctx.quadraticCurveTo(midX, midY - 10, x2, y2 - 10);
      ctx.stroke();

      // --- Deck planks ---
      const steps = Math.max(6, Math.floor((x2 - x1) / 14));
      ctx.fillStyle = b.plankColor;
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const px = x1 + (x2 - x1) * t;
        const py =
          (1 - t) * (1 - t) * y1 +
          2 * (1 - t) * t * midY +
          t * t * y2;
        ctx.fillRect(px - 5, py - 2, 10, 4);
      }

      // --- Vertical hangers ---
      ctx.strokeStyle = "rgba(148,163,184,0.65)";
      ctx.lineWidth = 1;
      for (let i = 0; i <= steps; i += 2) {
        const t = i / steps;
        const px = x1 + (x2 - x1) * t;
        const py =
          (1 - t) * (1 - t) * y1 +
          2 * (1 - t) * t * midY +
          t * t * y2;
        const railY =
          (1 - t) * (1 - t) * (y1 - 18) +
          2 * (1 - t) * t * (midY - 18) +
          t * t * (y2 - 18);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, railY);
        ctx.stroke();
      }

      // --- Connection points (anchor brackets) ---
      drawAnchor(ctx, x1, y1, railColor);
      drawAnchor(ctx, x2, y2, railColor);

      // --- Gameplay-only calibration overlays ---
      if (isGameplay) {
        // Target guide line (cyan) at the bridge's authored center height
        const guideY = (b.anchorA.y + b.anchorB.y) * 0.5 - b.targetDeckOffset;
        ctx.save();
        ctx.strokeStyle = CFG.GUIDE_COLOR;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 5]);
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(b.anchorA.x - 40, guideY);
        ctx.lineTo(b.anchorB.x + 40, guideY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Tolerance band
        const bandColor =
          b.state === "SAFE"
            ? "rgba(16,185,129,0.18)"
            : b.state === "WARN"
              ? "rgba(245,158,11,0.16)"
              : "rgba(239,68,68,0.12)";
        ctx.fillStyle = bandColor;
        ctx.fillRect(
          b.anchorA.x - 40,
          guideY - CFG.TOLERANCE_WARN,
          (b.anchorB.x - b.anchorA.x) + 80,
          CFG.TOLERANCE_WARN * 2
        );
        ctx.restore();

        // Selected bridge highlight ring
        if (b.index === state.selectedIndex) {
          ctx.save();
          ctx.strokeStyle = "#a78bfa";
          ctx.lineWidth = 2;
          ctx.globalAlpha = 0.9;
          ctx.beginPath();
          ctx.arc(b.anchorA.x, b.anchorA.y - 12, 8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(b.anchorB.x, b.anchorB.y - 12, 8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    });
  }

  function drawAnchor(ctx, x, y, color) {
    ctx.save();
    ctx.fillStyle = color || "#94a3b8";
    ctx.strokeStyle = "rgba(15,30,48,0.85)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(x, y - 6, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Small triangular bracket downward
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 2);
    ctx.lineTo(x + 4, y - 2);
    ctx.lineTo(x, y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 12. Export
  // ---------------------------------------------------------------------------
  globalScope.AdjustableBridge = {
    attach,
    rebuild,
    update,
    render,
    // Selection
    selectBridge,
    getSelected,
    getSelectedIndex,
    getBridges,
    findBridge,
    // Adjusters
    raiseDeck,
    lowerDeck,
    widenSpan,
    narrowSpan,
    stiffen,
    loosen,
    // Metrics
    computeMetrics,
    sampleDeckY,
    // Micrometer hooks (Phase 6)
    getDeckYOffsetMicrons,
    nudgeDeckMicrons,
    // Constants (exposed for HUD)
    CFG
  };
})(window);