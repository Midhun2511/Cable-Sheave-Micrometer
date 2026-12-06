/**
 * micrometer.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 6: Micrometer Mechanism
 *
 * A realistic 2D cable-sheave micrometer connected to the Phase 5 adjustable
 * bridge system. Provides sub-pixel deck positioning (±µm) via a rotating
 * thimble instrument that reads in millimeters.
 *
 * Features:
 *  1. Realistic 2D micrometer rendering (frame, barrel sleeve, rotating thimble,
 *     spindle, anvil, ratchet stop)
 *  2. Rotating measurement dial (50 ticks per revolution = 0.01 mm)
 *  3. Screw-thimble mechanism: 1 revolution = 0.5 mm
 *  4. Numeric readout in mm and µm
 *  5. Mouse dragging to rotate the thimble
 *  6. A/D keyboard controls for coarse thimble rotation
 *  7. W/S keyboard controls for fine ±1 µm adjustment
 *  8. Min/max measurement limits (0.000 mm – 25.000 mm)
 *  9. Visual calibration feedback (green/amber/red rings + tick highlight)
 * 10. Connected to AdjustableBridge.getDeckYOffsetMicrons / nudgeDeckMicrons
 */

(function initializeMicrometer(globalScope) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Configuration
  // ---------------------------------------------------------------------------
  const CFG = Object.freeze({
    // Physical micrometer range
    MIN_MM: 0.0,
    MAX_MM: 25.0,
    // One thimble revolution = 0.5 mm (standard 0-25 mm metric micrometer)
    MM_PER_REV: 0.5,
    // 50 subdivisions per revolution → 0.01 mm per subdivision
    TICKS_PER_REV: 50,
    // Conversion to the bridge system
    MICRONS_PER_MM: 1000,
    // Controls
    COARSE_STEP_MM: 0.01, // A / D — one full tick (10 µm)
    FINE_STEP_MM: 0.001, // W / S — one micron
    COARSE_KEY_HZ: 22, // A/D held: ticks per second
    FINE_KEY_HZ: 18, // W/S held: micron steps per second
    DRAG_MM_PER_PX: 0.002, // mouse drag sensitivity
    // Visual
    COLOR_OK: "#10b981",
    COLOR_WARN: "#f59e0b",
    COLOR_BAD: "#ef4444",
    COLOR_NEUTRAL: "#38bdf8",
    // Tolerance bands (mm) relative to bridge target
    TOL_OK_MM: 0.003, // |Δ| <= 3 µm → in tolerance
    TOL_WARN_MM: 0.015 // |Δ| <= 15 µm → warning
  });

  // ---------------------------------------------------------------------------
  // 2. State
  // ---------------------------------------------------------------------------
  const state = {
    // Current physical reading in mm (0..25)
    readingMM: 0,
    targetMM: 0,
    // Thimble angle offset (radians) — the visual rotation of the rotating dial
    thimbleAngle: 0,
    // Bridge linkage
    bridgeIndex: null, // linked bridge index, or null = auto (selected)
    lastBridgeReadingMM: 0,
    // Input
    dragging: false,
    dragStartX: 0,
    dragStartReadingMM: 0,
    hovered: false,
    // Accumulators for keyboard
    coarseKeyAccum: 0,
    fineKeyAccum: 0,
    // Status (derived each frame)
    status: "OK", // OK | WARN | BAD | LIMIT
    lastStatus: "OK",
    // Visual pulse
    pulseTime: 0,
    // Hooks
    getBridge: null,
    nudgeBridgeMicrons: null,
    getSelectedBridgeIndex: null,
    // Rendering bookkeeping
    canvas: null,
    ctx: null,
    dpr: 1,
    initialized: false
  };

  // ---------------------------------------------------------------------------
  // 3. Host Wiring
  // ---------------------------------------------------------------------------
  /**
   * @param {Object} host
   * @param {() => object|null} host.getBridge          returns current bridge
   * @param {(microns:number, index?:number) => void} host.nudgeBridgeMicrons
   * @param {() => number} host.getSelectedBridgeIndex
   */
  function attach(host) {
    state.getBridge = (host && host.getBridge) || null;
    state.nudgeBridgeMicrons = (host && host.nudgeBridgeMicrons) || null;
    state.getSelectedBridgeIndex = (host && host.getSelectedBridgeIndex) || null;
    state.initialized = true;
    syncFromBridge();
  }

  /**
   * Register the HUD canvas that displays the micrometer dial.
   */
  function bindCanvas(canvasEl) {
    if (!canvasEl) return;
    state.canvas = canvasEl;
    state.ctx = canvasEl.getContext("2d");
    if (canvasEl.parentElement) {
      const dpr = Math.min(globalScope.devicePixelRatio || 1, 2);
      state.dpr = dpr;
      canvasEl.width = Math.floor(canvasEl.clientWidth * dpr);
      canvasEl.height = Math.floor(canvasEl.clientHeight * dpr);
    }
    bindMouse();
    draw();
  }

  // ---------------------------------------------------------------------------
  // 4. Bridge Sync
  // ---------------------------------------------------------------------------
  function resolveBridge() {
    if (!state.getBridge) return null;
    return state.getBridge(state.bridgeIndex);
  }

  function syncFromBridge() {
    const bridge = resolveBridge();
    if (!bridge) {
      state.readingMM = 0;
      state.targetMM = 0;
      return;
    }
    // Bridge deckOffset is in px (positive = raised above guide).
    // We map: readingMM = bridge.deckOffset (in mm — 1 px == 1 mm conceptually)
    // so that a 20 px misalignment reads as 20.000 mm. The micrometer then nudges
    // the bridge by (deltaMM * 1000) microns, which AdjustableBridge converts
    // back to px using MICRONS_PER_PIXEL.
    state.readingMM = clamp(bridge.deckOffset, CFG.MIN_MM, CFG.MAX_MM);
    state.targetMM = bridge.targetDeckOffset;
    // Thimble angle derived from reading
    const revs = (state.readingMM / CFG.MM_PER_REV);
    state.thimbleAngle = revs * Math.PI * 2;
    updateStatus();
  }

  function applyReadingToBridge(newReadingMM) {
    const bridge = resolveBridge();
    if (!bridge) return;
    const clamped = clamp(newReadingMM, CFG.MIN_MM, CFG.MAX_MM);
    const deltaMM = clamped - state.readingMM;
    if (deltaMM === 0) return;

    state.readingMM = clamped;
    const revs = state.readingMM / CFG.MM_PER_REV;
    state.thimbleAngle = revs * Math.PI * 2;

    // Convert delta mm → µm → bridge nudge
    if (state.nudgeBridgeMicrons) {
      const microns = Math.round(deltaMM * CFG.MICRONS_PER_MM);
      if (microns !== 0) {
        try {
          state.nudgeBridgeMicrons(microns, state.bridgeIndex == null ? undefined : state.bridgeIndex);
        } catch (_e) { /* ignore host errors */ }
      }
    }
    updateStatus();
  }

  // ---------------------------------------------------------------------------
  // 5. Status & Limits
  // ---------------------------------------------------------------------------
  function updateStatus() {
    const errMM = Math.abs(state.readingMM - state.targetMM);
    if (state.readingMM <= CFG.MIN_MM + 1e-6 || state.readingMM >= CFG.MAX_MM - 1e-6) {
      state.status = "LIMIT";
    } else if (errMM <= CFG.TOL_OK_MM) {
      state.status = "OK";
    } else if (errMM <= CFG.TOL_WARN_MM) {
      state.status = "WARN";
    } else {
      state.status = "BAD";
    }
    if (state.status !== state.lastStatus) {
      state.pulseTime = 0.35;
      state.lastStatus = state.status;
    }
  }

  // ---------------------------------------------------------------------------
  // 6. Adjusters
  // ---------------------------------------------------------------------------
  function nudge(stepMM) {
    const next = clamp(state.readingMM + stepMM, CFG.MIN_MM, CFG.MAX_MM);
    if (next === state.readingMM) return;
    applyReadingToBridge(next);
  }

  function coarseIncrease() { nudge(CFG.COARSE_STEP_MM); }
  function coarseDecrease() { nudge(-CFG.COARSE_STEP_MM); }
  function fineIncrease() { nudge(CFG.FINE_STEP_MM); }
  function fineDecrease() { nudge(-CFG.FINE_STEP_MM); }

  function resetToZero() {
    applyReadingToBridge(CFG.MIN_MM);
  }

  function setReadingMM(mm) {
    applyReadingToBridge(clamp(mm, CFG.MIN_MM, CFG.MAX_MM));
  }

  function setBridgeIndex(index) {
    state.bridgeIndex = index == null ? null : Number(index);
    syncFromBridge();
  }

  // ---------------------------------------------------------------------------
  // 7. Input — Mouse Drag
  // ---------------------------------------------------------------------------
  function bindMouse() {
    const canvasEl = state.canvas;
    if (!canvasEl) return;

    canvasEl.addEventListener("mousedown", (e) => {
      state.dragging = true;
      state.dragStartX = e.clientX;
      state.dragStartReadingMM = state.readingMM;
      canvasEl.style.cursor = "grabbing";
      e.preventDefault();
    });

    globalScope.addEventListener("mousemove", (e) => {
      if (!state.dragging) return;
      const dxPx = e.clientX - state.dragStartX;
      const deltaMM = dxPx * CFG.DRAG_MM_PER_PX;
      const next = clamp(state.dragStartReadingMM + deltaMM, CFG.MIN_MM, CFG.MAX_MM);
      applyReadingToBridge(next);
    });

    globalScope.addEventListener("mouseup", () => {
      if (!state.dragging) return;
      state.dragging = false;
      if (state.canvas) state.canvas.style.cursor = "grab";
    });

    canvasEl.addEventListener("mouseenter", () => { state.hovered = true; if (!state.dragging) canvasEl.style.cursor = "grab"; });
    canvasEl.addEventListener("mouseleave", () => { state.hovered = false; if (!state.dragging) canvasEl.style.cursor = "default"; });
  }

  // ---------------------------------------------------------------------------
  // 8. Update Loop
  // ---------------------------------------------------------------------------
  /**
   * @param {number} dt
   * @param {Object} opts
   * @param {boolean} opts.coarseUp    - A / Left held
   * @param {boolean} opts.coarseDown  - D / Right held
   * @param {boolean} opts.fineUp      - W / Up held
   * @param {boolean} opts.fineDown    - S / Down held
   */
  function update(dt, opts) {
    if (!state.initialized) return;
    if (!isFinite(dt) || dt <= 0) return;

    // Pulse animation decay
    if (state.pulseTime > 0) state.pulseTime = Math.max(0, state.pulseTime - dt);

    // Keyboard continuous adjustment
    if (opts) {
      if (opts.coarseUp) {
        state.coarseKeyAccum += dt * CFG.COARSE_KEY_HZ;
        const steps = Math.floor(state.coarseKeyAccum);
        if (steps > 0) { coarseIncrease(); state.coarseKeyAccum -= steps; }
      } else {
        state.coarseKeyAccum = 0;
      }
      if (opts.coarseDown) {
        state.coarseKeyAccum += dt * CFG.COARSE_KEY_HZ;
        const steps = Math.floor(state.coarseKeyAccum);
        if (steps > 0) { coarseDecrease(); state.coarseKeyAccum -= steps; }
      }
      if (opts.fineUp) {
        state.fineKeyAccum += dt * CFG.FINE_KEY_HZ;
        const steps = Math.floor(state.fineKeyAccum);
        if (steps > 0) { fineIncrease(); state.fineKeyAccum -= steps; }
      } else {
        state.fineKeyAccum = 0;
      }
      if (opts.fineDown) {
        state.fineKeyAccum += dt * CFG.FINE_KEY_HZ;
        const steps = Math.floor(state.fineKeyAccum);
        if (steps > 0) { fineDecrease(); state.fineKeyAccum -= steps; }
      }
    }

    // Keep in sync with the linked bridge (in case other systems nudged it)
    const bridge = resolveBridge();
    if (bridge) {
      const bridgeMM = bridge.deckOffset;
      if (Math.abs(bridgeMM - state.readingMM) > 0.0005) {
        state.readingMM = bridgeMM;
        state.thimbleAngle = (state.readingMM / CFG.MM_PER_REV) * Math.PI * 2;
        updateStatus();
      }
      state.targetMM = bridge.targetDeckOffset;
    }

    draw();
  }

  // ---------------------------------------------------------------------------
  // 9. Rendering — Realistic 2D micrometer
  // ---------------------------------------------------------------------------
  function draw() {
    const ctx = state.ctx;
    const canvasEl = state.canvas;
    if (!ctx || !canvasEl) return;

    const dpr = state.dpr;
    const W = canvasEl.width / dpr;
    const H = canvasEl.height / dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Layout
    const cx = W * 0.34;
    const cy = H * 0.5;
    const thimbleR = Math.min(H * 0.36, W * 0.16);
    const sleeveW = thimbleR * 1.6;
    const spindleW = thimbleR * 2.2;

    // ---------- Barrel sleeve ----------
    const sleeveX = cx + thimbleR * 0.6;
    const sleeveY = cy - thimbleR * 0.55;
    const sleeveH = thimbleR * 1.1;

    // Sleeve body (dark metal)
    const sleeveGrad = ctx.createLinearGradient(sleeveX, sleeveY, sleeveX, sleeveY + sleeveH);
    sleeveGrad.addColorStop(0, "#8894a4");
    sleeveGrad.addColorStop(0.45, "#4b5765");
    sleeveGrad.addColorStop(1, "#2a3340");
    ctx.fillStyle = sleeveGrad;
    roundRect(ctx, sleeveX, sleeveY, sleeveW, sleeveH, 4);
    ctx.fill();

    // Sleeve highlight
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    roundRect(ctx, sleeveX + 3, sleeveY + 2, sleeveW - 6, sleeveH * 0.18, 2);
    ctx.fill();

    // ---------- Spindle (extends right from sleeve) ----------
    const spY = cy - thimbleR * 0.2;
    const spH = thimbleR * 0.4;
    const spGrad = ctx.createLinearGradient(sleeveX, spY, sleeveX, spY + spH);
    spGrad.addColorStop(0, "#c9d3de");
    spGrad.addColorStop(0.5, "#8896a6");
    spGrad.addColorStop(1, "#3a4653");
    ctx.fillStyle = spGrad;
    ctx.fillRect(sleeveX + sleeveW, spY, spindleW, spH);

    // Anvil (measurement face)
    ctx.fillStyle = "#1f2937";
    ctx.fillRect(sleeveX + sleeveW + spindleW, spY - 1, 4, spH + 2);

    // Ratchet stop at far right
    ctx.fillStyle = "#5b6670";
    roundRect(ctx, sleeveX + sleeveW + spindleW + 4, spY - 2, 8, spH + 4, 2);
    ctx.fill();

    // ---------- Thimble (rotating) ----------
    ctx.save();
    ctx.translate(cx, cy);

    // Thimble base (dark ring behind)
    const thimbleBaseGrad = ctx.createRadialGradient(0, 0, thimbleR * 0.2, 0, 0, thimbleR);
    thimbleBaseGrad.addColorStop(0, "#2a333f");
    thimbleBaseGrad.addColorStop(1, "#0e141c");
    ctx.fillStyle = thimbleBaseGrad;
    ctx.beginPath();
    ctx.arc(0, 0, thimbleR + 3, 0, Math.PI * 2);
    ctx.fill();

    // Rotate the thimble by its angle
    ctx.rotate(state.thimbleAngle);

    // Thimble face
    const faceGrad = ctx.createRadialGradient(-thimbleR * 0.3, -thimbleR * 0.4, thimbleR * 0.1, 0, 0, thimbleR);
    faceGrad.addColorStop(0, "#eef4fb");
    faceGrad.addColorStop(0.5, "#aab8c8");
    faceGrad.addColorStop(1, "#5a6675");
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.arc(0, 0, thimbleR, 0, Math.PI * 2);
    ctx.fill();

    // Tick marks (50 subdivisions)
    const ticks = CFG.TICKS_PER_REV;
    for (let i = 0; i < ticks; i += 1) {
      const ang = (i / ticks) * Math.PI * 2 - Math.PI / 2;
      const isMajor = i % 5 === 0;
      const r1 = thimbleR * (isMajor ? 0.72 : 0.82);
      const r2 = thimbleR * 0.92;
      ctx.strokeStyle = isMajor ? "#1a2330" : "#2f3a48";
      ctx.lineWidth = isMajor ? 1.4 : 0.9;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
      ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2);
      ctx.stroke();
    }

    // Spindle axis line
    ctx.strokeStyle = "rgba(15,30,48,0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -thimbleR * 0.15);
    ctx.lineTo(0, thimbleR * 0.15);
    ctx.stroke();

    // Center cap
    ctx.fillStyle = "#0e141c";
    ctx.beginPath();
    ctx.arc(0, 0, thimbleR * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8a95a4";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();

    // ---------- Status ring around thimble ----------
    const statusColor = statusToColor(state.status);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = statusColor;
    ctx.lineWidth = 2.5;
    if (state.pulseTime > 0) {
      ctx.globalAlpha = 0.4 + 0.6 * Math.sin((1 - state.pulseTime / 0.35) * Math.PI);
    }
    ctx.beginPath();
    ctx.arc(0, 0, thimbleR + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // ---------- Numeric readout ----------
    ctx.save();
    const readout = formatMM(state.readingMM);
    ctx.font = "700 15px 'Courier New', monospace";
    ctx.fillStyle = statusColor;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(`${readout} mm`, W - 10, cy - 12);
    ctx.font = "600 10.5px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#94a3b8";
    const errMM = state.readingMM - state.targetMM;
    const errStr = `${errMM >= 0 ? "+" : ""}${(errMM * 1000).toFixed(0)} µm`;
    ctx.fillText(`Δ ${errStr}`, W - 10, cy + 8);
    ctx.fillStyle = statusColor;
    ctx.font = "700 10.5px 'Segoe UI', sans-serif";
    ctx.fillText(state.status, W - 10, cy + 26);
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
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

  function statusToColor(status) {
    if (status === "OK") return CFG.COLOR_OK;
    if (status === "WARN") return CFG.COLOR_WARN;
    if (status === "BAD" || status === "LIMIT") return CFG.COLOR_BAD;
    return CFG.COLOR_NEUTRAL;
  }

  function formatMM(mm) {
    return mm.toFixed(3);
  }

  // ---------------------------------------------------------------------------
  // 10. Accessors
  // ---------------------------------------------------------------------------
  function getReadingMM() { return state.readingMM; }
  function getTargetMM() { return state.targetMM; }
  function getStatus() { return state.status; }
  function getReadingMicrons() { return Math.round(state.readingMM * CFG.MICRONS_PER_MM); }
  function getErrorMicrons() { return Math.round((state.readingMM - state.targetMM) * CFG.MICRONS_PER_MM); }
  function isDragging() { return state.dragging; }
  function getCFG() { return CFG; }

  // ---------------------------------------------------------------------------
  // 11. Export
  // ---------------------------------------------------------------------------
  globalScope.Micrometer = {
    attach,
    bindCanvas,
    update,
    draw,
    // Adjusters
    coarseIncrease, coarseDecrease,
    fineIncrease, fineDecrease,
    resetToZero, setReadingMM, setBridgeIndex,
    // Accessors
    getReadingMM, getTargetMM, getStatus,
    getReadingMicrons, getErrorMicrons,
    isDragging, getCFG
  };
})(window);