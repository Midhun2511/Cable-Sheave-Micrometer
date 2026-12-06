/**
 * micrometer.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 6 + Phase 7
 *
 * Phase 6: physical micrometer with dial, thimble, drag + keyboard, limits.
 * Phase 7: the reading is now reported to the bound bridge's calibration NODE
 *          every time the thimble changes. The node evaluates SAFE/WARN/UNSAFE
 *          against its target width/offset, produces an accuracy percentage,
 *          and gates the marble release.
 */

(function initializeMicrometer(globalScope) {
  "use strict";

  const CFG = Object.freeze({
    MIN_MM: 0.0,
    MAX_MM: 25.0,
    MM_PER_REV: 0.5,
    TICKS_PER_REV: 50,
    MICRONS_PER_MM: 1000,
    COARSE_STEP_MM: 0.01,
    FINE_STEP_MM: 0.001,
    COARSE_KEY_HZ: 22,
    FINE_KEY_HZ: 18,
    DRAG_MM_PER_PX: 0.002,
    COLOR_OK: "#10b981",
    COLOR_WARN: "#f59e0b",
    COLOR_BAD: "#ef4444",
    COLOR_NEUTRAL: "#38bdf8",
    TOL_OK_MM: 0.003,
    TOL_WARN_MM: 0.015
  });

  const state = {
    readingMM: 0,
    targetMM: 0,
    thimbleAngle: 0,
    bridgeIndex: null,
    dragging: false,
    dragStartX: 0,
    dragStartReadingMM: 0,
    hovered: false,
    coarseKeyAccum: 0,
    fineKeyAccum: 0,
    status: "OK",
    lastStatus: "OK",
    pulseTime: 0,
    // Hooks
    getBridge: null,
    nudgeBridgeMicrons: null,
    getSelectedBridgeIndex: null,
    // Phase 7: report calibration readings back to the bridge node
    reportCalibration: null,
    // Rendering
    canvas: null,
    ctx: null,
    dpr: 1,
    initialized: false
  };

  // ---------------------------------------------------------------------------
  // 3. Host Wiring
  // ---------------------------------------------------------------------------
  function attach(host) {
    state.getBridge = (host && host.getBridge) || null;
    state.nudgeBridgeMicrons = (host && host.nudgeBridgeMicrons) || null;
    state.getSelectedBridgeIndex = (host && host.getSelectedBridgeIndex) || null;
    state.reportCalibration = (host && host.reportCalibration) || null;
    state.initialized = true;
    syncFromBridge();
  }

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
    state.readingMM = clamp(bridge.deckOffset, CFG.MIN_MM, CFG.MAX_MM);
    state.targetMM = bridge.targetDeckOffset;
    state.thimbleAngle = (state.readingMM / CFG.MM_PER_REV) * Math.PI * 2;
    updateStatus();
    pushCalibrationReading();
  }

  /**
   * Phase 7: build a reading object { measuredWidthPx, measuredOffsetPx }
   * and deliver it to the bridge's calibration node via `state.reportCalibration`.
   */
  function pushCalibrationReading() {
    if (!state.reportCalibration) return;
    const bridge = resolveBridge();
    if (!bridge) return;
    try {
      state.reportCalibration(bridge.id, {
        // Reading is reported in "mm" units → converted back to px via the
        // bridge's own conversion, so the value matches `deckOffset` and
        // `current.widthPx` semantics. When the player is measuring the
        // width, they physically set the span via the bridge panel; the
        // micrometer closes the loop by committing the current span width.
        measuredWidthPx: bridge.current ? bridge.current.widthPx : state.readingMM,
        measuredOffsetPx: bridge.deckOffset
      });
    } catch (_e) { /* ignore host errors */ }
  }

  function applyReadingToBridge(newReadingMM) {
    const bridge = resolveBridge();
    if (!bridge) return;
    const clamped = clamp(newReadingMM, CFG.MIN_MM, CFG.MAX_MM);
    const deltaMM = clamped - state.readingMM;
    if (deltaMM === 0) return;

    state.readingMM = clamped;
    state.thimbleAngle = (state.readingMM / CFG.MM_PER_REV) * Math.PI * 2;

    if (state.nudgeBridgeMicrons) {
      const microns = Math.round(deltaMM * CFG.MICRONS_PER_MM);
      if (microns !== 0) {
        try {
          state.nudgeBridgeMicrons(microns, state.bridgeIndex == null ? undefined : state.bridgeIndex);
        } catch (_e) { /* ignore */ }
      }
    }
    updateStatus();
    pushCalibrationReading();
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
  function resetToZero() { applyReadingToBridge(CFG.MIN_MM); }
  function setReadingMM(mm) { applyReadingToBridge(clamp(mm, CFG.MIN_MM, CFG.MAX_MM)); }
  function setBridgeIndex(index) {
    state.bridgeIndex = index == null ? null : Number(index);
    syncFromBridge();
  }

  // ---------------------------------------------------------------------------
  // 7. Mouse Drag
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
  // 8. Update
  // ---------------------------------------------------------------------------
  function update(dt, opts) {
    if (!state.initialized) return;
    if (!isFinite(dt) || dt <= 0) return;
    if (state.pulseTime > 0) state.pulseTime = Math.max(0, state.pulseTime - dt);

    if (opts) {
      if (opts.coarseUp) {
        state.coarseKeyAccum += dt * CFG.COARSE_KEY_HZ;
        const steps = Math.floor(state.coarseKeyAccum);
        if (steps > 0) { coarseIncrease(); state.coarseKeyAccum -= steps; }
      } else { state.coarseKeyAccum = 0; }

      if (opts.coarseDown) {
        state.coarseKeyAccum += dt * CFG.COARSE_KEY_HZ;
        const steps = Math.floor(state.coarseKeyAccum);
        if (steps > 0) { coarseDecrease(); state.coarseKeyAccum -= steps; }
      }
      if (opts.fineUp) {
        state.fineKeyAccum += dt * CFG.FINE_KEY_HZ;
        const steps = Math.floor(state.fineKeyAccum);
        if (steps > 0) { fineIncrease(); state.fineKeyAccum -= steps; }
      } else { state.fineKeyAccum = 0; }

      if (opts.fineDown) {
        state.fineKeyAccum += dt * CFG.FINE_KEY_HZ;
        const steps = Math.floor(state.fineKeyAccum);
        if (steps > 0) { fineDecrease(); state.fineKeyAccum -= steps; }
      }
    }

    const bridge = resolveBridge();
    if (bridge) {
      const bridgeMM = bridge.deckOffset;
      if (Math.abs(bridgeMM - state.readingMM) > 0.0005) {
        state.readingMM = bridgeMM;
        state.thimbleAngle = (state.readingMM / CFG.MM_PER_REV) * Math.PI * 2;
        updateStatus();
        pushCalibrationReading();
      }
      state.targetMM = bridge.targetDeckOffset;
    }
    draw();
  }

  // ---------------------------------------------------------------------------
  // 9. Draw (Phase 6 renderer preserved verbatim)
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

    const cx = W * 0.34;
    const cy = H * 0.5;
    const thimbleR = Math.min(H * 0.36, W * 0.16);
    const sleeveW = thimbleR * 1.6;
    const spindleW = thimbleR * 2.2;

    const sleeveX = cx + thimbleR * 0.6;
    const sleeveY = cy - thimbleR * 0.55;
    const sleeveH = thimbleR * 1.1;

    const sleeveGrad = ctx.createLinearGradient(sleeveX, sleeveY, sleeveX, sleeveY + sleeveH);
    sleeveGrad.addColorStop(0, "#8894a4");
    sleeveGrad.addColorStop(0.45, "#4b5765");
    sleeveGrad.addColorStop(1, "#2a3340");
    ctx.fillStyle = sleeveGrad;
    roundRect(ctx, sleeveX, sleeveY, sleeveW, sleeveH, 4);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.18)";
    roundRect(ctx, sleeveX + 3, sleeveY + 2, sleeveW - 6, sleeveH * 0.18, 2);
    ctx.fill();

    const spY = cy - thimbleR * 0.2;
    const spH = thimbleR * 0.4;
    const spGrad = ctx.createLinearGradient(sleeveX, spY, sleeveX, spY + spH);
    spGrad.addColorStop(0, "#c9d3de");
    spGrad.addColorStop(0.5, "#8896a6");
    spGrad.addColorStop(1, "#3a4653");
    ctx.fillStyle = spGrad;
    ctx.fillRect(sleeveX + sleeveW, spY, spindleW, spH);

    ctx.fillStyle = "#1f2937";
    ctx.fillRect(sleeveX + sleeveW + spindleW, spY - 1, 4, spH + 2);

    ctx.fillStyle = "#5b6670";
    roundRect(ctx, sleeveX + sleeveW + spindleW + 4, spY - 2, 8, spH + 4, 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);

    const thimbleBaseGrad = ctx.createRadialGradient(0, 0, thimbleR * 0.2, 0, 0, thimbleR);
    thimbleBaseGrad.addColorStop(0, "#2a333f");
    thimbleBaseGrad.addColorStop(1, "#0e141c");
    ctx.fillStyle = thimbleBaseGrad;
    ctx.beginPath(); ctx.arc(0, 0, thimbleR + 3, 0, Math.PI * 2); ctx.fill();

    ctx.rotate(state.thimbleAngle);

    const faceGrad = ctx.createRadialGradient(-thimbleR * 0.3, -thimbleR * 0.4, thimbleR * 0.1, 0, 0, thimbleR);
    faceGrad.addColorStop(0, "#eef4fb");
    faceGrad.addColorStop(0.5, "#aab8c8");
    faceGrad.addColorStop(1, "#5a6675");
    ctx.fillStyle = faceGrad;
    ctx.beginPath(); ctx.arc(0, 0, thimbleR, 0, Math.PI * 2); ctx.fill();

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

    ctx.strokeStyle = "rgba(15,30,48,0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, -thimbleR * 0.15); ctx.lineTo(0, thimbleR * 0.15); ctx.stroke();

    ctx.fillStyle = "#0e141c";
    ctx.beginPath(); ctx.arc(0, 0, thimbleR * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#8a95a4"; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();

    const statusColor = statusToColor(state.status);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = statusColor;
    ctx.lineWidth = 2.5;
    if (state.pulseTime > 0) ctx.globalAlpha = 0.4 + 0.6 * Math.sin((1 - state.pulseTime / 0.35) * Math.PI);
    ctx.beginPath(); ctx.arc(0, 0, thimbleR + 6, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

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
    ctx.moveTo(x + rr, y); ctx.lineTo(x + w - rr, y);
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

  function formatMM(mm) { return mm.toFixed(3); }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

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

  globalScope.Micrometer = {
    attach, bindCanvas, update, draw,
    coarseIncrease, coarseDecrease,
    fineIncrease, fineDecrease,
    resetToZero, setReadingMM, setBridgeIndex,
    getReadingMM, getTargetMM, getStatus,
    getReadingMicrons, getErrorMicrons,
    isDragging, getCFG
  };
})(window);