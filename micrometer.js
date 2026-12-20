/**
 * micrometer.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 6 + 7 + 12
 *
 * Phase 6 : physical micrometer with dial, thimble, drag + keyboard + wheel,
 *           limits, status colors, DPR-aware canvas rendering.
 * Phase 7 : every thimble change reports a reading to the bound bridge's
 *           calibration NODE (width + offset) so SAFE/WARN/UNSAFE gating works.
 * Phase 12: dual-channel support. Channel 0 = primary, channel 1 = secondary.
 *           Channels can be bound to a chainGroup (WEST/EAST) so one nudge
 *           drives every bridge in that chain. `nudge()` accepts BOTH call
 *           shapes: nudge(stepMM) and nudge(channel, deltaMicrons).
 *
 * SINGLE IIFE. The stripped-down stub IIFE that used to overwrite this module
 * has been removed. Both `Micrometer` and `Micrometer2` are full instances and
 * both canvases (#micrometer-canvas, #micrometer-canvas-2) are auto-bound.
 */

(function initializeMicrometer(globalScope) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Shared configuration
  // ---------------------------------------------------------------------------
  const CFG = Object.freeze({
    MIN_MM: 0.0,
    MAX_MM: 25.0,
    MM_PER_REV: 0.5,
    TICKS_PER_REV: 50,
    MICRONS_PER_MM: 1000,
    COARSE_STEP_MM: 0.05,
    FINE_STEP_MM: 0.005,
    COARSE_KEY_HZ: 22,
    FINE_KEY_HZ: 18,
    DRAG_MM_PER_PX: 0.002,
    DRAG_COARSE_MM_PER_PX: 0.05,
    WHEEL_COARSE_MM: 0.1,
    WHEEL_FINE_MM: 0.005,
    COLOR_OK: "#10b981",
    COLOR_WARN: "#f59e0b",
    COLOR_BAD: "#ef4444",
    COLOR_NEUTRAL: "#38bdf8",
    TOL_OK_MM: 0.08,
    TOL_WARN_MM: 0.50
  });

  // ---------------------------------------------------------------------------
  // 2. Helpers
  // ---------------------------------------------------------------------------
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function formatMM(mm) { return mm.toFixed(3); }
  function statusToColor(status) {
    if (status === "OK") return CFG.COLOR_OK;
    if (status === "WARN") return CFG.COLOR_WARN;
    if (status === "BAD" || status === "LIMIT") return CFG.COLOR_BAD;
    return CFG.COLOR_NEUTRAL;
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

  // ---------------------------------------------------------------------------
  // 3. Shared host + chain registry (shared across both instances)
  // ---------------------------------------------------------------------------
  const shared = {
    getLevel: null,
    getBridge: null,
    nudgeBridgeMicrons: null,
    getSelectedBridgeIndex: null,
    reportCalibration: null,
    onInteract: null,
    getWindForce: null,
    initialized: false
  };

  // Channel → bridge id bindings (Phase 12)
  const channelBindings = {
    0: { label: "Micrometer 1", chainGroup: null, bridgeIds: [], valueMm: 0, targetMm: 0 },
    1: { label: "Micrometer 2", chainGroup: null, bridgeIds: [], valueMm: 0, targetMm: 0 }
  };

  // ---------------------------------------------------------------------------
  // 4. Micrometer instance factory (Phase 6 + 7)
  // ---------------------------------------------------------------------------
  function createMicrometerInstance(defaultBridgeIndex, channelId) {
    const state = {
      channelId: channelId == null ? 0 : channelId,
      readingMM: 0,
      bridgeOffsetMM: 0,
      outOfSpan: false,
      targetMM: 0,
      thimbleAngle: 0,
      bridgeIndex: defaultBridgeIndex == null ? null : defaultBridgeIndex,
      dragging: false,
      dragStartX: 0,
      dragLastX: 0,
      dragStartReadingMM: 0,
      hovered: false,
      keyActive: false,
      focused: false,
      tutorialHighlight: false,
      coarseKeyAccum: 0,
      fineKeyAccum: 0,
      status: "OK",
      lastStatus: "OK",
      pulseTime: 0,
      // Phase 12 chain state
      chainGroup: null,
      bridgeIds: [],
      valueMm: 0,
      targetMm: 0,
      // Rendering
      canvas: null,
      ctx: null,
      dpr: 1,
      mouseBound: false,
      initialized: false
    };

    // ── Host wiring ──────────────────────────────────────────────────────
    function attach(host) {
      if (host) {
        if (host.getLevel) shared.getLevel = host.getLevel;
        if (host.getBridge) shared.getBridge = host.getBridge;
        if (host.nudgeBridgeMicrons) shared.nudgeBridgeMicrons = host.nudgeBridgeMicrons;
        if (host.getSelectedBridgeIndex) shared.getSelectedBridgeIndex = host.getSelectedBridgeIndex;
        if (host.reportCalibration) shared.reportCalibration = host.reportCalibration;
        if (host.onInteract) shared.onInteract = host.onInteract;
        if (host.getWindForce) shared.getWindForce = host.getWindForce;
      }
      state.initialized = true;
      shared.initialized = true;
      syncFromBridge();
    }

    function resizeCanvas() {
      const canvasEl = state.canvas;
      if (!canvasEl || !canvasEl.parentElement) return;
      const w = canvasEl.clientWidth;
      const h = canvasEl.clientHeight;
      if (w <= 0 || h <= 0) return;
      const dpr = Math.min(globalScope.devicePixelRatio || 1, 2);
      const pw = Math.floor(w * dpr);
      const ph = Math.floor(h * dpr);
      state.dpr = dpr;
      if (canvasEl.width !== pw || canvasEl.height !== ph) {
        canvasEl.width = pw;
        canvasEl.height = ph;
      }
    }

    function bindCanvas(canvasEl) {
      if (!canvasEl) return;
      state.canvas = canvasEl;
      state.ctx = canvasEl.getContext("2d");
      resizeCanvas();
      bindMouse();
      draw();
    }

    // ── Bridge sync ──────────────────────────────────────────────────────
    function resolveBridge() {
      if (!shared.getBridge) return null;
      try { return shared.getBridge(state.bridgeIndex); } catch (_e) { return null; }
    }

    function syncFromBridge() {
      const bridge = resolveBridge();
      if (!bridge) {
        state.readingMM = 0;
        state.bridgeOffsetMM = 0;
        state.outOfSpan = false;
        state.targetMM = 0;
        state.valueMm = 0;
        return;
      }
      const liveOffset = typeof bridge.effectiveDeckOffset === "number" &&
        !(bridge.calibration && bridge.calibration.committed)
        ? bridge.effectiveDeckOffset
        : bridge.deckOffset;
      state.bridgeOffsetMM = liveOffset;
      state.outOfSpan = liveOffset < CFG.MIN_MM - 1e-6 || liveOffset > CFG.MAX_MM + 1e-6;
      state.readingMM = clamp(liveOffset, CFG.MIN_MM, CFG.MAX_MM);
      state.targetMM = bridge.targetDeckOffset;
      state.valueMm = state.readingMM;
      state.thimbleAngle = (state.readingMM / CFG.MM_PER_REV) * Math.PI * 2;
      updateStatus();
      pushCalibrationReading();
    }

    function pushCalibrationReading() {
      if (!shared.reportCalibration) return;
      const bridge = resolveBridge();
      if (!bridge) return;
      const liveOffset = typeof bridge.effectiveDeckOffset === "number" &&
        !(bridge.calibration && bridge.calibration.committed)
        ? bridge.effectiveDeckOffset
        : bridge.deckOffset;
      try {
        shared.reportCalibration(bridge.id, {
          measuredWidthPx: bridge.current ? bridge.current.widthPx : state.readingMM,
          measuredOffsetPx: liveOffset
        });
      } catch (_e) { /* ignore host errors */ }
    }

    function applyDeltaToBridge(deltaMM) {
      const bridge = resolveBridge();
      if (!bridge || !isFinite(deltaMM) || deltaMM === 0) return false;

      const currentOffset = bridge.deckOffset;
      const nextOffset = currentOffset + deltaMM;
      const clampedTarget = clamp(nextOffset, CFG.MIN_MM, CFG.MAX_MM);
      let actualDelta = deltaMM;

      if (currentOffset > CFG.MAX_MM && deltaMM < 0) {
        actualDelta = Math.max(deltaMM, CFG.MIN_MM - currentOffset);
      } else if (currentOffset < CFG.MIN_MM && deltaMM > 0) {
        actualDelta = Math.min(deltaMM, CFG.MAX_MM - currentOffset);
      } else {
        actualDelta = clampedTarget - clamp(currentOffset, CFG.MIN_MM, CFG.MAX_MM);
      }

      if (Math.abs(actualDelta) < 1e-6) return false;

      if (shared.nudgeBridgeMicrons) {
        const microns = Math.round(actualDelta * CFG.MICRONS_PER_MM);
        if (microns !== 0) {
          try {
            shared.nudgeBridgeMicrons(
              microns,
              state.bridgeIndex == null ? undefined : state.bridgeIndex
            );
          } catch (_e) { /* ignore */ }
        }
      }

      const updatedBridge = resolveBridge();
      const updatedOffset = updatedBridge ? updatedBridge.deckOffset : currentOffset + actualDelta;
      state.bridgeOffsetMM = updatedOffset;
      state.outOfSpan = updatedOffset < CFG.MIN_MM - 1e-6 || updatedOffset > CFG.MAX_MM + 1e-6;
      state.readingMM = clamp(updatedOffset, CFG.MIN_MM, CFG.MAX_MM);
      state.valueMm = state.readingMM;
      state.thimbleAngle = (updatedOffset / CFG.MM_PER_REV) * Math.PI * 2;
      updateStatus();
      pushCalibrationReading();
      if (shared.onInteract) {
        try { shared.onInteract(state.status); } catch (_e) { /* ignore */ }
      }
      return true;
    }

    function applyReadingToBridge(newReadingMM) {
      const bridge = resolveBridge();
      if (!bridge) return;
      const clamped = clamp(newReadingMM, CFG.MIN_MM, CFG.MAX_MM);
      const base = clamp(bridge.deckOffset, CFG.MIN_MM, CFG.MAX_MM);
      applyDeltaToBridge(clamped - base);
    }

    // ── Status ───────────────────────────────────────────────────────────
    function updateStatus() {
      const errMM = Math.abs(state.bridgeOffsetMM - state.targetMM);
      if (!state.outOfSpan && errMM <= CFG.TOL_OK_MM) {
        state.status = "OK";
      } else if (state.outOfSpan ||
                 state.readingMM <= CFG.MIN_MM + 1e-6 ||
                 state.readingMM >= CFG.MAX_MM - 1e-6) {
        state.status = "LIMIT";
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

    // ── Adjusters (Phase 6 API — mm units) ──────────────────────────────
    function nudgeMM(stepMM) { applyDeltaToBridge(stepMM); }
    function coarseIncrease() { nudgeMM(CFG.COARSE_STEP_MM); }
    function coarseDecrease() { nudgeMM(-CFG.COARSE_STEP_MM); }
    function fineIncrease() { nudgeMM(CFG.FINE_STEP_MM); }
    function fineDecrease() { nudgeMM(-CFG.FINE_STEP_MM); }
    function resetToZero() {
      const bridge = resolveBridge();
      if (!bridge) return;
      applyDeltaToBridge(CFG.MIN_MM - bridge.deckOffset);
    }
    function setReadingMM(mm) { applyReadingToBridge(clamp(mm, CFG.MIN_MM, CFG.MAX_MM)); }
    function setBridgeIndex(index) {
      state.bridgeIndex = index == null ? null : Number(index);
      syncFromBridge();
    }

    // ── Phase 12: chain binding + micron-unit nudge ──────────────────────
    function bindChannelToChain(chainGroup) {
      state.chainGroup = chainGroup || null;
      const AB = globalScope.AdjustableBridge;
      if (!AB) { state.bridgeIds = []; return; }
      const bridges = AB.getBridges().filter((b) => b.chainGroup === chainGroup);
      state.bridgeIds = bridges.map((b) => b.id);
      const ch = channelBindings[state.channelId];
      if (ch) {
        ch.chainGroup = chainGroup;
        ch.bridgeIds = state.bridgeIds.slice();
      }
    }

    function applyChainNudge(deltaMicrons) {
      const AB = globalScope.AdjustableBridge;
      if (!AB) return;
      const ids = state.bridgeIds || [];
      if (ids.length === 0) {
        // No chain binding — fall back to selected bridge
        try { AB.nudgeDeckMicrons(deltaMicrons); } catch (_e) {}
        return;
      }
      ids.forEach((id) => {
        const b = AB.findBridge(id);
        if (!b) return;
        const idx = AB.getBridges().indexOf(b);
        AB.nudgeDeckMicrons(deltaMicrons, idx);
        AB.reportCalibrationReading(id, {
          measuredWidthPx: b.current.widthPx,
          measuredOffsetPx: b.effectiveDeckOffset
        });
      });
      state.valueMm += deltaMicrons / CFG.MICRONS_PER_MM;
      const ch = channelBindings[state.channelId];
      if (ch) ch.valueMm = state.valueMm;
    }

    /**
     * nudge() — accepts BOTH call shapes:
     *   nudge(stepMM)                 ← Phase 6 (mm)
     *   nudge(channel, deltaMicrons)  ← Phase 12 (microns, channel-first)
     * The second argument being a number and the first being 0/1 selects the
     * Phase-12 path.
     */
    function nudge(a, b) {
      if (typeof b === "number") {
        // Phase 12: nudge(channel, deltaMicrons)
        const channel = a;
        const deltaMicrons = b;
        if (channel === state.channelId) {
          // If this instance owns the channel, apply via chain (if bound) or MM path
          if (state.bridgeIds && state.bridgeIds.length > 0) {
            applyChainNudge(deltaMicrons);
          } else {
            nudgeMM(deltaMicrons / CFG.MICRONS_PER_MM);
          }
        }
        return;
      }
      // Phase 6: nudge(stepMM)
      nudgeMM(a);
    }

    // ── Mouse drag + wheel ──────────────────────────────────────────────
    function cancelDrag() {
      if (!state.dragging) return;
      state.dragging = false;
      if (state.canvas) state.canvas.style.cursor = state.hovered ? "grab" : "default";
      draw();
    }

    function bindMouse() {
      const canvasEl = state.canvas;
      if (!canvasEl) return;

      if (!canvasEl.dataset.micrometerBound) {
        canvasEl.dataset.micrometerBound = "1";

        canvasEl.addEventListener("mousedown", (e) => {
          if (e.button !== 0) return;
          state.dragging = true;
          state.dragStartX = e.clientX;
          state.dragLastX = e.clientX;
          state.dragStartReadingMM = state.readingMM;
          canvasEl.style.cursor = "grabbing";
          e.preventDefault();
          draw();
        });

        canvasEl.addEventListener("wheel", (e) => {
          e.preventDefault();
          const dir = e.deltaY < 0 ? 1 : -1;
          const step = e.shiftKey ? CFG.WHEEL_FINE_MM : CFG.WHEEL_COARSE_MM;
          nudgeMM(dir * step);
          draw();
        }, { passive: false });

        canvasEl.addEventListener("mouseenter", () => {
          state.hovered = true;
          if (!state.dragging) canvasEl.style.cursor = "grab";
          draw();
        });
        canvasEl.addEventListener("mouseleave", () => {
          state.hovered = false;
          if (!state.dragging) canvasEl.style.cursor = "default";
          draw();
        });
      }

      if (!state.mouseBound) {
        state.mouseBound = true;
        globalScope.addEventListener("mousemove", (e) => {
          if (!state.dragging) return;
          const dxPx = e.clientX - state.dragLastX;
          state.dragLastX = e.clientX;
          if (dxPx === 0) return;
          const rate = e.shiftKey ? CFG.DRAG_MM_PER_PX : CFG.DRAG_COARSE_MM_PER_PX;
          applyDeltaToBridge(dxPx * rate);
          draw();
        });

        globalScope.addEventListener("mouseup", () => { cancelDrag(); });
        globalScope.addEventListener("blur", () => {
          state.hovered = false;
          state.keyActive = false;
          cancelDrag();
        });
      }
    }

    // ── Update ──────────────────────────────────────────────────────────
    function update(dt, opts) {
      if (!state.initialized) return;
      if (!isFinite(dt) || dt <= 0) return;
      resizeCanvas();
      if (state.pulseTime > 0) state.pulseTime = Math.max(0, state.pulseTime - dt);

      let keyMoving = false;
      if (opts && !state.dragging) {
        const coarseDir = (opts.coarseUp ? 1 : 0) - (opts.coarseDown ? 1 : 0);
        const fineDir = (opts.fineUp ? 1 : 0) - (opts.fineDown ? 1 : 0);

        if (coarseDir !== 0) {
          keyMoving = true;
          state.coarseKeyAccum += dt * CFG.COARSE_KEY_HZ;
          const steps = Math.floor(state.coarseKeyAccum);
          if (steps > 0) {
            nudgeMM(coarseDir * CFG.COARSE_STEP_MM * steps);
            state.coarseKeyAccum -= steps;
          }
        } else {
          state.coarseKeyAccum = 0;
        }

        if (fineDir !== 0) {
          keyMoving = true;
          state.fineKeyAccum += dt * CFG.FINE_KEY_HZ;
          const steps = Math.floor(state.fineKeyAccum);
          if (steps > 0) {
            nudgeMM(fineDir * CFG.FINE_STEP_MM * steps);
            state.fineKeyAccum -= steps;
          }
        } else {
          state.fineKeyAccum = 0;
        }
      } else {
        state.coarseKeyAccum = 0;
        state.fineKeyAccum = 0;
      }
      state.keyActive = keyMoving;

      // Sync display with live bridge deck (so the dial never lies)
      const bridge = resolveBridge();
      if (bridge) {
        const bridgeMM = bridge.deckOffset;
        if (Math.abs(bridgeMM - state.bridgeOffsetMM) > 0.0005) {
          state.bridgeOffsetMM = bridgeMM;
          state.outOfSpan = bridgeMM < CFG.MIN_MM - 1e-6 || bridgeMM > CFG.MAX_MM + 1e-6;
          state.readingMM = clamp(bridgeMM, CFG.MIN_MM, CFG.MAX_MM);
          state.valueMm = state.readingMM;
          state.thimbleAngle = (bridgeMM / CFG.MM_PER_REV) * Math.PI * 2;
          updateStatus();
          pushCalibrationReading();
        }
        state.targetMM = bridge.targetDeckOffset;
      }
      draw();
    }

    // ── Draw (Phase 6 dial) ─────────────────────────────────────────────
    function draw() {
      const ctx = state.ctx;
      const canvasEl = state.canvas;
      if (!ctx || !canvasEl) return;

      const dpr = state.dpr;
      const W = canvasEl.width / dpr;
      const H = canvasEl.height / dpr;
      if (W <= 0 || H <= 0) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const thimbleR = Math.max(18, Math.min(H * 0.36, W * 0.135));
      const cx = Math.max(thimbleR + 12, W * 0.22);
      const cy = H * 0.5;
      const sleeveW = thimbleR * 1.25;
      const sleeveX = cx + thimbleR * 0.55;
      const maxSpindleEnd = Math.max(sleeveX + sleeveW + 14, W - 96);
      const spindleW = Math.min(
        thimbleR * 1.45,
        Math.max(14, maxSpindleEnd - (sleeveX + sleeveW) - 10)
      );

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
      ctx.fillRect(sleeveX + sleeveW + spindleW, spY - 1, 3, spH + 2);

      ctx.fillStyle = "#5b6670";
      roundRect(ctx, sleeveX + sleeveW + spindleW + 3, spY - 2, 6, spH + 4, 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);

      const thimbleBaseGrad = ctx.createRadialGradient(0, 0, thimbleR * 0.2, 0, 0, thimbleR);
      thimbleBaseGrad.addColorStop(0, "#2a333f");
      thimbleBaseGrad.addColorStop(1, "#0e141c");
      ctx.fillStyle = thimbleBaseGrad;
      ctx.beginPath(); ctx.arc(0, 0, thimbleR + 3, 0, Math.PI * 2); ctx.fill();

      ctx.rotate(state.thimbleAngle);

      const faceGrad = ctx.createRadialGradient(
        -thimbleR * 0.3, -thimbleR * 0.4, thimbleR * 0.1,
        0, 0, thimbleR
      );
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
      ctx.lineWidth = 2.4;
      if (state.pulseTime > 0) {
        ctx.globalAlpha = 0.4 + 0.6 * Math.sin((1 - state.pulseTime / 0.35) * Math.PI);
      }
      ctx.beginPath(); ctx.arc(0, 0, thimbleR + 5, 0, Math.PI * 2); ctx.stroke();

      if (state.dragging || state.hovered || state.keyActive || state.focused || state.tutorialHighlight) {
        ctx.globalAlpha = state.dragging ? 0.95 : state.tutorialHighlight ? 0.88 : 0.72;
        ctx.strokeStyle = state.dragging ? "#fbbf24" : "#38bdf8";
        ctx.lineWidth = state.dragging || state.tutorialHighlight ? 2.6 : 1.8;
        ctx.setLineDash(state.dragging ? [] : [4, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, thimbleR + 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      ctx.save();
      const readout = state.outOfSpan && state.bridgeOffsetMM > CFG.MAX_MM
        ? `${formatMM(state.readingMM)}+`
        : formatMM(state.readingMM);
      ctx.font = "700 13.5px 'Courier New', monospace";
      ctx.fillStyle = statusColor;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(`${readout} mm`, W - 8, cy - 13);
      ctx.font = "600 10px 'Segoe UI', sans-serif";
      ctx.fillStyle = "#94a3b8";
      const errMM = state.bridgeOffsetMM - state.targetMM;
      const errStr = `${errMM >= 0 ? "+" : ""}${(errMM * 1000).toFixed(0)} µm`;
      ctx.fillText(`Δ ${errStr}`, W - 8, cy + 4);
      ctx.fillStyle = statusColor;
      ctx.font = "700 10px 'Segoe UI', sans-serif";
      ctx.fillText(state.outOfSpan ? "OVER >25" : state.status, W - 8, cy + 20);

      if (state.dragging || state.hovered) {
        ctx.fillStyle = state.dragging ? "#fde68a" : "#7dd3fc";
        ctx.font = "700 9px 'Consolas', monospace";
        ctx.textAlign = "left";
        ctx.fillText(state.dragging ? "DRAGGING ↔" : "DRAG ↔ · WHEEL", 8, 10);
      } else if (state.tutorialHighlight) {
        ctx.fillStyle = state.status === "OK" ? "#6ee7b7" : "#7dd3fc";
        ctx.font = "700 9px 'Consolas', monospace";
        ctx.textAlign = "left";
        const cue = state.status === "OK"
          ? "MATCHED ✓"
          : errMM > 0
          ? "◀ DIAL DOWN"
          : "DIAL UP ▶";
        ctx.fillText(cue, 8, 10);
      }
      ctx.restore();
    }

    // ── Accessors ───────────────────────────────────────────────────────
    function getReadingMM() { return state.readingMM; }
    function getBridgeOffsetMM() { return state.bridgeOffsetMM; }
    function getTargetMM() { return state.targetMM; }
    function getStatus() { return state.status; }
    function getReadingMicrons() { return Math.round(state.bridgeOffsetMM * CFG.MICRONS_PER_MM); }
    function getErrorMicrons() { return Math.round((state.bridgeOffsetMM - state.targetMM) * CFG.MICRONS_PER_MM); }
    function setTutorialHighlight(enabled) { state.tutorialHighlight = Boolean(enabled); }
    function isDragging() { return state.dragging; }
    function isHovered() { return state.hovered; }
    function isActive() { return state.dragging || state.hovered || state.keyActive; }
    function getCFG() { return CFG; }
    function getChannelState() { return state; }

    // Phase 12 channel accessors (compatibility with the stub API)
    function getChannel(id) {
      if (id === state.channelId) return channelBindings[id];
      return channelBindings[id] || null;
    }
    function getAllChannels() { return channelBindings; }
    function setChannelTarget(id, targetMm) {
      if (channelBindings[id]) channelBindings[id].targetMm = targetMm;
    }
    function rebuild() {
      // Re-read per-level micrometer config and reset display values
      const level = shared.getLevel ? shared.getLevel() : null;
      const mics = level && Array.isArray(level.micrometers) ? level.micrometers : [];
      const cfg = mics[state.channelId];
      if (cfg) {
        channelBindings[state.channelId].label = cfg.label || `Micrometer ${state.channelId + 1}`;
        channelBindings[state.channelId].bridgeIds = cfg.bridgeIds ? cfg.bridgeIds.slice() : [];
        channelBindings[state.channelId].chainGroup = cfg.chainGroup || null;
        state.bridgeIds = channelBindings[state.channelId].bridgeIds.slice();
        state.chainGroup = channelBindings[state.channelId].chainGroup;
      } else {
        channelBindings[state.channelId].label = `Micrometer ${state.channelId + 1}`;
        channelBindings[state.channelId].bridgeIds = [];
        channelBindings[state.channelId].chainGroup = null;
        state.bridgeIds = [];
        state.chainGroup = null;
      }
      channelBindings[state.channelId].valueMm = 0;
      state.valueMm = 0;
      syncFromBridge();
    }

    return {
      // Phase 6 API
      attach, bindCanvas, resizeCanvas, cancelDrag, update, draw,
      coarseIncrease, coarseDecrease,
      fineIncrease, fineDecrease,
      resetToZero, setReadingMM, setBridgeIndex, setTutorialHighlight,
      getReadingMM, getBridgeOffsetMM, getTargetMM, getStatus,
      getReadingMicrons, getErrorMicrons,
      isDragging, isHovered, isActive, getCFG,
      // Phase 12 API
      nudge, rebuild,
      bindChannelToChain, applyChainNudge,
      getChannel, getAllChannels, setChannelTarget,
      getChannelState
    };
  }

  // ---------------------------------------------------------------------------
  // 5. Instantiate both channels
  // ---------------------------------------------------------------------------
  const primary = createMicrometerInstance(null, 0);
  const secondary = createMicrometerInstance(1, 1);
  primary.createInstance = createMicrometerInstance;

  // Bind canvases once DOM is ready (idempotent)
  function autoBindCanvases() {
    const c1 = document.getElementById("micrometer-canvas");
    const c2 = document.getElementById("micrometer-canvas-2");
    if (c1 && !c1.dataset.micrometerBound) primary.bindCanvas(c1);
    if (c2 && !c2.dataset.micrometerBound) secondary.bindCanvas(c2);
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", autoBindCanvases);
    } else {
      autoBindCanvases();
    }
  }

  // ---------------------------------------------------------------------------
  // 6. Exports
  // ---------------------------------------------------------------------------
  globalScope.Micrometer = primary;
  globalScope.Micrometer2 = secondary;
  globalScope.MicrometerCFG = CFG;
})(window);
/**
 * micrometer.js — Phase 6/8/10/13 micrometer system
 */
(function initializeMicrometer(globalScope) {
  "use strict";

  const state = {
    channels: [],
    activeChannel: 0,
    getLevel: null,
    initialized: false
  };

  function attach(host) {
    state.getLevel = host && host.getLevel ? host.getLevel : null;
    state.initialized = true;
    rebuild();
  }

  function rebuild() {
    const level = state.getLevel ? state.getLevel() : null;
    const count = (level && level.initialMicrometers) || 1;
    state.channels = [];
    for (let i = 0; i < count; i += 1) {
      state.channels.push({
        id: `M${i + 1}`,
        valueMm: 0,
        targetMm: 0,
        fineStep: 0.005,
        coarseStep: 0.050,
        state: "OK"
      });
    }
    state.activeChannel = 0;
  }

  function getChannels() { return state.channels; }
  function getActiveChannel() { return state.channels[state.activeChannel] || null; }
  function selectChannel(delta) {
    if (state.channels.length === 0) return;
    state.activeChannel = (state.activeChannel + delta + state.channels.length) % state.channels.length;
  }

  function nudge(deltaMicrons, channelIndex) {
    const ch = state.channels[channelIndex == null ? state.activeChannel : channelIndex];
    if (!ch) return;
    ch.valueMm += deltaMicrons / 1000;
  }
  function coarseUp() { nudge(50); }
  function coarseDown() { nudge(-50); }
  function fineUp() { nudge(5); }
  function fineDown() { nudge(-5); }
  function zero() {
    const ch = getActiveChannel();
    if (ch) ch.valueMm = 0;
  }

  function update(dt) { /* no-op placeholder for animations */ }
  function render(ctx) { /* optional dial rendering */ }

  globalScope.Micrometer = {
    attach, rebuild, update, render,
    getChannels, getActiveChannel, selectChannel,
    nudge, coarseUp, coarseDown, fineUp, fineDown, zero
  };
})(window);