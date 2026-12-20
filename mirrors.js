/**
 * mirrors.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 14
 *
 * Advanced Mirror Panel System:
 *   1. Improved mirror panel graphics (beveled frame, glass sheen, beam focus)
 *   2. Accurate 45-degree rotation increments (8 discrete orientations)
 *   3. Individual mirror states (IDLE / ROTATING / ALIGNED / MISALIGNED / LOCKED)
 *   4. Switch-to-mirror connections (switch id → mirror id, multi-target)
 *   5. Visual rotation animations (eased 45° tween, overshoot-free)
 *   6. Debounced input (one click = one 45° step; no repeated rotations)
 *   7. Current mirror angle display (chip + canvas readout)
 *   8. Bridge puzzle integration (mirror alignment gates barrier release)
 *   9. Multi-mirror simultaneous testing (independent state machines)
 *  10. Compatible with all five levels (LVL-01..LVL-05)
 */

(function initializeMirrorPanelSystem(globalScope) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Configuration
  // ---------------------------------------------------------------------------
  const CFG = Object.freeze({
    PANEL_W: 74,
    PANEL_H: 74,
    PANEL_RADIUS: 10,
    FRAME_INSET: 5,
    MIRROR_LEN: 46,
    MIRROR_THICK: 7,
    HIT_RADIUS: 34,

    STEP_DEG: 45,
    ANGLE_MIN_DEG: 0,
    ANGLE_MAX_DEG: 315,
    ROTATE_TWEEN_SEC: 0.22,
    ROTATE_EPS_DEG: 0.25,
    CLICK_DEBOUNCE_MS: 180,
    KEY_REPEAT_GUARD_MS: 140,

    TARGET_DEFAULT_DEG: 45,
    ANGLE_TOLERANCE_DEG: 3,
    ALIGN_TOLERANCE_DEG: 6,

    STATE: Object.freeze({
      IDLE: "IDLE",
      ROTATING: "ROTATING",
      ALIGNED: "ALIGNED",
      MISALIGNED: "MISALIGNED",
      LOCKED: "LOCKED"
    }),

    COLOR_FRAME: "#1e293b",
    COLOR_FRAME_HI: "#334155",
    COLOR_BEAM: "#38bdf8",
    COLOR_BEAM_ALIGNED: "#10b981",
    COLOR_BEAM_WARN: "#f59e0b",
    COLOR_BEAM_BAD: "#ef4444",
    COLOR_GLASS_A: "rgba(186,230,253,0.95)",
    COLOR_GLASS_B: "rgba(56,189,248,0.35)",
    COLOR_MIRROR: "#e0f2fe",
    COLOR_MIRROR_EDGE: "#7dd3fc",
    COLOR_LABEL: "#e2e8f0",
    COLOR_LABEL_DIM: "#94a3b8",

    PULSE_HZ: 3.2,
    GLOW_HZ: 2.6
  });

  // ---------------------------------------------------------------------------
  // 2. State
  // ---------------------------------------------------------------------------
  const state = {
    mirrors: [],
    selectedIndex: 0,
    host: null,
    initialized: false,

    getLevel: null,
    getTerrainYAt: null,
    getSwitchState: null,
    onMirrorRotated: null,
    onMirrorAligned: null,
    onMirrorMisaligned: null,
    onAllAligned: null,
    onBarrierRelease: null,

    switchBindings: {},
    lastSwitchToggleMs: {},
    lastClickMs: {},
    elapsed: 0,

    interaction: {
      hoverTarget: null,
      activeDrag: null,
      elapsed: 0
    }
  };

  // ---------------------------------------------------------------------------
  // 3. Helpers
  // ---------------------------------------------------------------------------
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function nowMs() {
    return (typeof performance !== "undefined" && performance.now)
      ? performance.now()
      : Date.now();
  }

  function degToRad(deg) { return (deg * Math.PI) / 180; }
  function radToDeg(rad) { return (rad * 180) / Math.PI; }

  function normDeg(deg) {
    let d = deg % 360;
    if (d < 0) d += 360;
    return d;
  }

  function snapToStep(deg) {
    const step = CFG.STEP_DEG;
    return normDeg(Math.round(deg / step) * step);
  }

  function angleDiffDeg(a, b) {
    let d = normDeg(a) - normDeg(b);
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return d;
  }

  function angleDiffAbsDeg(a, b) { return Math.abs(angleDiffDeg(a, b)); }
  function easeInOutQuad(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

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

  // ---------------------------------------------------------------------------
  // 4. Host wiring
  // ---------------------------------------------------------------------------
  function attach(host) {
    state.host = host || null;
    state.getLevel = host && host.getLevel ? host.getLevel : null;
    state.getTerrainYAt = host && host.getTerrainYAt ? host.getTerrainYAt : null;
    state.getSwitchState = host && host.getSwitchState ? host.getSwitchState : null;
    state.onMirrorRotated = host && host.onMirrorRotated ? host.onMirrorRotated : null;
    state.onMirrorAligned = host && host.onMirrorAligned ? host.onMirrorAligned : null;
    state.onMirrorMisaligned = host && host.onMirrorMisaligned ? host.onMirrorMisaligned : null;
    state.onAllAligned = host && host.onAllAligned ? host.onAllAligned : null;
    state.onBarrierRelease = host && host.onBarrierRelease ? host.onBarrierRelease : null;
    state.initialized = true;
    rebuild();
  }

  // ---------------------------------------------------------------------------
  // 5. Rebuild from level
  // ---------------------------------------------------------------------------
  function rebuild(options) {
    if (!state.getLevel) { state.mirrors = []; return; }
    const level = state.getLevel();
    if (!level) { state.mirrors = []; return; }

    const preserve = Boolean(options && options.preserveState);
    const prevById = preserve ? new Map(state.mirrors.map((m) => [m.id, m])) : new Map();

    const source = Array.isArray(level.mirrors)
      ? level.mirrors
      : (Array.isArray(level.mirrorPanels) ? level.mirrorPanels : []);

    const effective = source.length > 0 ? source : makeFallbackMirrors(level);

    state.mirrors = effective.map((src, idx) => {
      const prev = prevById.get(src.id);
      const id = src.id || `mirror-${idx + 1}`;

      const initAngle = prev
        ? prev.angleDeg
        : (typeof src.angleDeg === "number" ? snapToStep(src.angleDeg)
          : (typeof src.initialAngleDeg === "number" ? snapToStep(src.initialAngleDeg) : 0));

      const targetAngle = prev
        ? prev.targetAngleDeg
        : (typeof src.targetAngleDeg === "number" ? snapToStep(src.targetAngleDeg)
          : (typeof level.mirrorTargetDeg === "number" ? snapToStep(level.mirrorTargetDeg)
            : CFG.TARGET_DEFAULT_DEG));

      const x = typeof src.x === "number" ? src.x
        : (typeof src.panelX === "number" ? src.panelX : 640 + idx * 96);
      const y = typeof src.y === "number" ? src.y
        : (typeof src.panelY === "number" ? src.panelY
          : (state.getTerrainYAt ? state.getTerrainYAt(x) - 60 : 460));

      const locked = Boolean(src.locked);
      const switchId = src.switchId || src.boundSwitchId || null;

      return {
        id,
        index: idx,
        code: (src.code || `M${idx + 1}`).toString(),
        label: src.label || `Mirror ${idx + 1}`,

        x, y,
        panelW: src.panelW || CFG.PANEL_W,
        panelH: src.panelH || CFG.PANEL_H,

        angleDeg: normDeg(initAngle),
        targetAngleDeg: normDeg(targetAngle),

        displayAngleDeg: normDeg(initAngle),
        animFromDeg: normDeg(initAngle),
        animToDeg: normDeg(initAngle),
        animT: 1,
        animDuration: CFG.ROTATE_TWEEN_SEC,
        animating: false,

        state: CFG.STATE.IDLE,
        previousState: CFG.STATE.IDLE,
        locked,
        aligned: false,
        errorDeg: 0,

        switchId,
        boundSwitches: [],

        pulseTime: 0,
        hovered: false,
        selected: false,

        lastStepDeg: normDeg(initAngle)
      };
    });

    state.switchBindings = {};
    state.mirrors.forEach((m) => {
      if (m.switchId) {
        if (!state.switchBindings[m.switchId]) state.switchBindings[m.switchId] = [];
        state.switchBindings[m.switchId].push(m.id);
        m.boundSwitches.push(m.switchId);
      }
    });

    if (level && level.switchMirrorMap && typeof level.switchMirrorMap === "object") {
      Object.keys(level.switchMirrorMap).forEach((swId) => {
        const ids = level.switchMirrorMap[swId];
        if (!Array.isArray(ids)) return;
        if (!state.switchBindings[swId]) state.switchBindings[swId] = [];
        ids.forEach((mid) => {
          if (state.switchBindings[swId].indexOf(mid) === -1) {
            state.switchBindings[swId].push(mid);
          }
          const m = state.mirrors.find((x) => x.id === mid);
          if (m && m.boundSwitches.indexOf(swId) === -1) m.boundSwitches.push(swId);
        });
      });
    }

    if (state.selectedIndex >= state.mirrors.length) {
      state.selectedIndex = Math.max(0, state.mirrors.length - 1);
    }

    state.mirrors.forEach((m) => evaluateMirrorState(m));

    if (state.mirrors.length > 0 && state.mirrors.every((m) => m.aligned)) {
      notifyAllAligned();
    }
  }

  function makeFallbackMirrors(level) {
    const count = typeof level.mirrorCount === "number" ? level.mirrorCount
      : (Array.isArray(level.switches) ? level.switches.length : 0);
    if (count <= 0) return [];
    const baseX = level.stations && level.stations.base ? level.stations.base.x + 220 : 420;
    const baseY = state.getTerrainYAt ? state.getTerrainYAt(baseX) - 70 : 440;
    const out = [];
    for (let i = 0; i < count; i += 1) {
      out.push({
        id: `mirror-${i + 1}`,
        code: `M${i + 1}`,
        label: `Mirror ${i + 1}`,
        x: baseX + i * 92,
        y: baseY,
        angleDeg: 0,
        targetAngleDeg: CFG.TARGET_DEFAULT_DEG,
        switchId: Array.isArray(level.switches) && level.switches[i]
          ? level.switches[i].id : null
      });
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // 6. State evaluation
  // ---------------------------------------------------------------------------
  function evaluateMirrorState(m) {
    if (!m) return;
    m.previousState = m.state;

    if (m.locked) {
      m.state = CFG.STATE.LOCKED;
      m.aligned = false;
      m.errorDeg = angleDiffAbsDeg(m.angleDeg, m.targetAngleDeg);
      return;
    }

    if (m.animating) {
      m.state = CFG.STATE.ROTATING;
      m.errorDeg = angleDiffAbsDeg(m.angleDeg, m.targetAngleDeg);
      m.aligned = false;
      return;
    }

    m.errorDeg = angleDiffAbsDeg(m.angleDeg, m.targetAngleDeg);

    if (m.errorDeg <= CFG.ALIGN_TOLERANCE_DEG) {
      m.state = CFG.STATE.ALIGNED;
      m.aligned = true;
    } else {
      m.state = CFG.STATE.MISALIGNED;
      m.aligned = false;
    }

    if (m.state !== m.previousState) {
      if (m.state === CFG.STATE.ALIGNED && state.onMirrorAligned) {
        try { state.onMirrorAligned(m); } catch (_e) {}
      } else if (m.state === CFG.STATE.MISALIGNED && state.onMirrorMisaligned) {
        try { state.onMirrorMisaligned(m); } catch (_e) {}
      }
    }
  }

  function notifyAllAligned() {
    if (state.onAllAligned) {
      try { state.onAllAligned(state.mirrors); } catch (_e) {}
    }
    if (state.onBarrierRelease) {
      try { state.onBarrierRelease(state.mirrors); } catch (_e) {}
    }
  }

  // ---------------------------------------------------------------------------
  // 7. Rotation
  // ---------------------------------------------------------------------------
  function canRotateNow(mirrorId) {
    const t = nowMs();
    const last = state.lastClickMs[mirrorId] || 0;
    if (t - last < CFG.CLICK_DEBOUNCE_MS) return false;
    state.lastClickMs[mirrorId] = t;
    return true;
  }

  function rotateMirror(idOrIndex, steps, opts) {
    const m = findMirror(idOrIndex);
    if (!m) return null;
    if (m.locked) return m;

    const nSteps = typeof steps === "number" ? steps : 1;
    if (nSteps === 0) return m;

    const force = Boolean(opts && opts.force);
    if (!force && !canRotateNow(m.id)) return m;

    const targetDeg = normDeg(m.angleDeg + nSteps * CFG.STEP_DEG);
    const snapped = snapToStep(targetDeg);

    if (angleDiffAbsDeg(snapped, m.angleDeg) < CFG.ROTATE_EPS_DEG) {
      evaluateMirrorState(m);
      return m;
    }

    startRotationAnimation(m, snapped);

    if (state.onMirrorRotated) {
      try { state.onMirrorRotated(m, snapped); } catch (_e) {}
    }
    return m;
  }

  function toggleMirror(idOrIndex, opts) {
    return rotateMirror(idOrIndex, 1, opts);
  }

  function setMirrorAngleDeg(idOrIndex, deg, animate) {
    const m = findMirror(idOrIndex);
    if (!m) return null;
    if (m.locked) return m;

    const snapped = snapToStep(normDeg(deg));
    if (angleDiffAbsDeg(snapped, m.angleDeg) < CFG.ROTATE_EPS_DEG) return m;

    if (animate === false) {
      m.angleDeg = snapped;
      m.displayAngleDeg = snapped;
      m.animFromDeg = snapped;
      m.animToDeg = snapped;
      m.animT = 1;
      m.animating = false;
      evaluateMirrorState(m);
    } else {
      startRotationAnimation(m, snapped);
    }
    return m;
  }

  function startRotationAnimation(m, targetDeg) {
    m.animFromDeg = m.displayAngleDeg;
    m.animToDeg = targetDeg;
    m.animT = 0;
    m.animDuration = CFG.ROTATE_TWEEN_SEC;
    m.animating = true;
    m.angleDeg = targetDeg;
    m.lastStepDeg = targetDeg;
    m.pulseTime = 0.35;
    evaluateMirrorState(m);
  }

  // ---------------------------------------------------------------------------
  // 8. Switch integration
  // ---------------------------------------------------------------------------
  function bindSwitch(switchId, mirrorIds) {
    if (!switchId) return;
    const ids = Array.isArray(mirrorIds) ? mirrorIds : [mirrorIds];
    if (!state.switchBindings[switchId]) state.switchBindings[switchId] = [];
    ids.forEach((mid) => {
      if (!mid) return;
      if (state.switchBindings[switchId].indexOf(mid) === -1) {
        state.switchBindings[switchId].push(mid);
      }
      const m = findMirror(mid);
      if (m && m.boundSwitches.indexOf(switchId) === -1) {
        m.boundSwitches.push(switchId);
        if (!m.switchId) m.switchId = switchId;
      }
    });
  }

  function handleSwitchToggle(switchId, isOn) {
    if (!switchId) return;
    const t = nowMs();
    const last = state.lastSwitchToggleMs[switchId] || 0;
    if (t - last < CFG.CLICK_DEBOUNCE_MS) return;
    state.lastSwitchToggleMs[switchId] = t;

    const ids = state.switchBindings[switchId];
    if (!Array.isArray(ids) || ids.length === 0) return;

    const dir = isOn ? 1 : -1;
    ids.forEach((mid) => {
      const m = findMirror(mid);
      if (!m || m.locked) return;
      rotateMirror(m.id, dir, { force: true });
    });
  }

  function getSwitchBindings() {
    const out = {};
    Object.keys(state.switchBindings).forEach((k) => {
      out[k] = state.switchBindings[k].slice();
    });
    return out;
  }

  // ---------------------------------------------------------------------------
  // 9. Update loop
  // ---------------------------------------------------------------------------
  function update(dt, opts) {
    if (!state.initialized) return;
    if (!isFinite(dt) || dt <= 0) return;

    state.elapsed += dt;
    state.interaction.elapsed = state.elapsed;

    state.mirrors.forEach((m) => {
      if (m.pulseTime > 0) m.pulseTime = Math.max(0, m.pulseTime - dt);

      if (m.animating) {
        m.animT += dt / Math.max(0.0001, m.animDuration);
        if (m.animT >= 1) {
          m.animT = 1;
          m.displayAngleDeg = m.animToDeg;
          m.animating = false;
          evaluateMirrorState(m);
        } else {
          const eased = easeInOutQuad(m.animT);
          const delta = angleDiffDeg(m.animToDeg, m.animFromDeg);
          m.displayAngleDeg = normDeg(m.animFromDeg + delta * eased);
        }
      } else {
        m.displayAngleDeg = m.angleDeg;
      }
    });

    if (state.getSwitchState && opts && opts.pollSwitches) {
      const level = state.getLevel ? state.getLevel() : null;
      const switches = level && Array.isArray(level.switches) ? level.switches : [];
      switches.forEach((sw) => {
        if (!sw || !sw.id) return;
        let on = false;
        try {
          const s = state.getSwitchState(sw.id);
          on = s === true || (s && s.on === true);
        } catch (_e) { return; }
        if (state.switchBindings[sw.id]) {
          handleSwitchToggle(sw.id, on);
        }
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 10. Query helpers
  // ---------------------------------------------------------------------------
  function getMirrors() { return state.mirrors; }
  function getSelected() { return state.mirrors[state.selectedIndex] || null; }
  function getSelectedIndex() { return state.selectedIndex; }

  function findMirror(idOrIndex) {
    if (typeof idOrIndex === "number") return state.mirrors[idOrIndex] || null;
    return state.mirrors.find((m) => m.id === idOrIndex || m.code === idOrIndex) || null;
  }

  function getMirrorAngleDeg(idOrIndex) {
    const m = findMirror(idOrIndex);
    return m ? m.angleDeg : null;
  }

  function getMirrorState(idOrIndex) {
    const m = findMirror(idOrIndex);
    return m ? m.state : null;
  }

  function getAlignedCount() {
    return state.mirrors.filter((m) => m.aligned).length;
  }

  function isAllAligned() {
    if (state.mirrors.length === 0) return true;
    return state.mirrors.every((m) => m.aligned || m.state === CFG.STATE.ALIGNED);
  }

  function getAlignmentStatus() {
    const total = state.mirrors.length;
    const aligned = getAlignedCount();
    const locked = state.mirrors.filter((m) => m.locked).length;
    return {
      total,
      aligned,
      locked,
      allAligned: total > 0 && aligned === total,
      ratio: total > 0 ? aligned / total : 1
    };
  }

  function computeMetrics() {
    const total = state.mirrors.length;
    let aligned = 0, misaligned = 0, rotating = 0, locked = 0;
    state.mirrors.forEach((m) => {
      if (m.state === CFG.STATE.ALIGNED) aligned += 1;
      else if (m.state === CFG.STATE.ROTATING) rotating += 1;
      else if (m.state === CFG.STATE.LOCKED) locked += 1;
      else misaligned += 1;
    });
    return {
      total, aligned, misaligned, rotating, locked,
      allAligned: total > 0 && aligned === total
    };
  }

  function reset() {
    state.mirrors.forEach((m) => {
      m.angleDeg = normDeg(m.lastStepDeg);
      m.displayAngleDeg = m.angleDeg;
      m.animFromDeg = m.angleDeg;
      m.animToDeg = m.angleDeg;
      m.animT = 1;
      m.animating = false;
      m.pulseTime = 0;
      m.aligned = false;
      evaluateMirrorState(m);
    });
    state.lastClickMs = {};
    state.lastSwitchToggleMs = {};
  }

  // ---------------------------------------------------------------------------
  // 11. Hit testing
  // ---------------------------------------------------------------------------
  function hitTestMirror(x, y) {
    for (let i = state.mirrors.length - 1; i >= 0; i -= 1) {
      const m = state.mirrors[i];
      const dx = x - m.x;
      const dy = y - m.y;
      if (Math.hypot(dx, dy) <= CFG.HIT_RADIUS) {
        return { type: "mirror-panel", index: i, mirror: m };
      }
    }
    return null;
  }

  function handleClick(x, y) {
    const hit = hitTestMirror(x, y);
    if (!hit) return false;
    const m = hit.mirror;
    if (m.locked) return true;
    toggleMirror(m.id, { force: false });
    state.selectedIndex = hit.index;
    return true;
  }

  function selectMirror(delta) {
    if (state.mirrors.length === 0) return;
    state.selectedIndex =
      (state.selectedIndex + delta + state.mirrors.length) % state.mirrors.length;
  }

  function selectMirrorByIndex(idx) {
    if (idx < 0 || idx >= state.mirrors.length) return null;
    state.selectedIndex = idx;
    return state.mirrors[idx];
  }

  // ---------------------------------------------------------------------------
  // 12. Rendering
  // ---------------------------------------------------------------------------
  function statusColor(m) {
    if (m.state === CFG.STATE.LOCKED) return "#64748b";
    if (m.state === CFG.STATE.ALIGNED) return CFG.COLOR_BEAM_ALIGNED;
    if (m.state === CFG.STATE.ROTATING) return CFG.COLOR_BEAM;
    if (m.errorDeg <= 90) return CFG.COLOR_BEAM_WARN;
    return CFG.COLOR_BEAM_BAD;
  }

  function render(ctx, isGameplay, interactionState) {
    if (!state.initialized || state.mirrors.length === 0) return;

    const hover = interactionState && interactionState.hoverTarget
      ? interactionState.hoverTarget : null;
    const elapsed = interactionState && typeof interactionState.elapsed === "number"
      ? interactionState.elapsed : state.elapsed;
    const tutorialHighlight = interactionState && interactionState.tutorialHighlight
      ? interactionState.tutorialHighlight : "";

    state.mirrors.forEach((m) => {
      const isHovered = Boolean(hover &&
        (hover.type === "mirror-panel" || hover.type === "mirror-chip") &&
        hover.index === m.index);
      m.hovered = isHovered;
      m.selected = m.index === state.selectedIndex;

      drawMirrorPanel(ctx, m, isHovered, elapsed, tutorialHighlight);
      drawAngleChip(ctx, m, isHovered, elapsed);
    });
  }

  function drawMirrorPanel(ctx, m, hovered, elapsed, tutorialHighlight) {
    const w = m.panelW;
    const h = m.panelH;
    const x = m.x - w * 0.5;
    const y = m.y - h * 0.5;
    const color = statusColor(m);

    const pulse = 0.5 + 0.5 * Math.sin(elapsed * CFG.PULSE_HZ + m.index * 0.9);

    ctx.save();

    if (hovered || m.state === CFG.STATE.ALIGNED || tutorialHighlight === "mirror") {
      ctx.shadowColor = color;
      ctx.shadowBlur = hovered ? 22 : 14;
    }

    ctx.fillStyle = "rgba(15,23,42,0.92)";
    roundRectPath(ctx, x, y, w, h, CFG.PANEL_RADIUS);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = hovered ? "#38bdf8" : (m.selected ? "#c4b5fd" : CFG.COLOR_FRAME_HI);
    ctx.lineWidth = hovered ? 2.4 : 1.6;
    roundRectPath(ctx, x, y, w, h, CFG.PANEL_RADIUS);
    ctx.stroke();

    ctx.strokeStyle = "rgba(148,163,184,0.35)";
    ctx.lineWidth = 1;
    roundRectPath(ctx, x + 3, y + 3, w - 6, h - 6, CFG.PANEL_RADIUS - 2);
    ctx.stroke();

    const gx = m.x;
    const gy = m.y;
    const grad = ctx.createRadialGradient(
      gx - w * 0.18, gy - h * 0.22, 2,
      gx, gy, w * 0.72
    );
    grad.addColorStop(0, "rgba(224,242,254,0.28)");
    grad.addColorStop(0.55, "rgba(56,189,248,0.08)");
    grad.addColorStop(1, "rgba(15,23,42,0.0)");
    ctx.fillStyle = grad;
    roundRectPath(ctx, x + CFG.FRAME_INSET, y + CFG.FRAME_INSET,
      w - CFG.FRAME_INSET * 2, h - CFG.FRAME_INSET * 2, CFG.PANEL_RADIUS - 3);
    ctx.fill();

    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(degToRad(m.displayAngleDeg));
    ctx.strokeStyle = "rgba(56,189,248,0.22)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, CFG.MIRROR_LEN * 0.5 + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const half = CFG.MIRROR_LEN * 0.5;
    const thick = CFG.MIRROR_THICK * 0.5;
    const beamGrad = ctx.createLinearGradient(-half, 0, half, 0);
    beamGrad.addColorStop(0, CFG.COLOR_GLASS_B);
    beamGrad.addColorStop(0.5, CFG.COLOR_MIRROR);
    beamGrad.addColorStop(1, CFG.COLOR_GLASS_B);
    ctx.fillStyle = beamGrad;

    ctx.beginPath();
    ctx.moveTo(-half, -thick);
    ctx.lineTo(half, -thick);
    ctx.quadraticCurveTo(half + thick, -thick, half + thick, 0);
    ctx.quadraticCurveTo(half + thick, thick, half, thick);
    ctx.lineTo(-half, thick);
    ctx.quadraticCurveTo(-half - thick, thick, -half - thick, 0);
    ctx.quadraticCurveTo(-half - thick, -thick, -half, -thick);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-half + 3, 0);
    ctx.lineTo(half - 3, 0);
    ctx.stroke();

    ctx.fillStyle = "rgba(148,163,184,0.9)";
    ctx.beginPath();
    ctx.arc(-half - thick, 0, 2.6, 0, Math.PI * 2);
    ctx.arc(half + thick, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    ctx.save();
    ctx.translate(gx, gy);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const r1 = CFG.MIRROR_LEN * 0.5 + 9;
      const r2 = r1 + (i % 2 === 0 ? 4 : 2);
      ctx.strokeStyle = i === Math.round(normDeg(m.displayAngleDeg) / 45) % 8
        ? color
        : "rgba(148,163,184,0.35)";
      ctx.lineWidth = i % 2 === 0 ? 1.6 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      ctx.stroke();
    }
    if (m.pulseTime > 0) {
      const p = 1 - m.pulseTime / 0.35;
      ctx.strokeStyle = color;
      ctx.globalAlpha = (1 - p) * 0.8;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, CFG.MIRROR_LEN * 0.5 + 10 + p * 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    if (m.locked) {
      ctx.fillStyle = "rgba(15,23,42,0.55)";
      roundRectPath(ctx, x, y, w, h, CFG.PANEL_RADIUS);
      ctx.fill();
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 14, y + 14);
      ctx.lineTo(x + w - 14, y + h - 14);
      ctx.moveTo(x + w - 14, y + 14);
      ctx.lineTo(x + 14, y + h - 14);
      ctx.stroke();
    }

    if (tutorialHighlight === "mirror") {
      const tp = 0.5 + 0.5 * Math.sin(elapsed * 5.2);
      ctx.strokeStyle = `rgba(56,189,248,${(0.5 + tp * 0.4).toFixed(2)})`;
      ctx.lineWidth = 2.6;
      roundRectPath(ctx, x - 4, y - 4, w + 8, h + 8, CFG.PANEL_RADIUS + 3);
      ctx.stroke();
    }

    ctx.restore();

    ctx.save();
    ctx.font = "700 9.5px 'Consolas', monospace";
    ctx.fillStyle = color;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(m.code, x + 6, y + 5);

    ctx.beginPath();
    ctx.arc(x + w - 10, y + 9, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    if (m.state === CFG.STATE.ROTATING) {
      ctx.strokeStyle = "rgba(56,189,248,0.8)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x + w - 10, y + 9, 5.2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawAngleChip(ctx, m, hovered, elapsed) {
    const chipY = m.y + m.panelH * 0.5 + 10;
    const label = `${m.code} · ${Math.round(normDeg(m.angleDeg))}°` +
      (m.aligned ? " ✓" : (m.locked ? " · LOCKED" : ""));
    const color = statusColor(m);

    ctx.save();
    ctx.font = "600 10px 'Segoe UI', sans-serif";
    const tw = ctx.measureText(label).width;
    const w = Math.max(56, Math.min(150, tw + 16));
    const h = 17;
    const cx = m.x;
    const cy = chipY + h * 0.5;

    ctx.fillStyle = "rgba(15,30,48,0.92)";
    roundRectPath(ctx, cx - w * 0.5, chipY, w, h, 5);
    ctx.fill();

    ctx.strokeStyle = hovered ? "#38bdf8" : color;
    ctx.lineWidth = hovered ? 1.8 : 1.2;
    roundRectPath(ctx, cx - w * 0.5, chipY, w, h, 5);
    ctx.stroke();

    ctx.fillStyle = m.aligned ? "#a7f3d0" : (m.locked ? "#94a3b8" : "#e2e8f0");
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, cx, cy + 0.5);
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 13. Exports
  // ---------------------------------------------------------------------------
  globalScope.Mirrors = {
    attach, rebuild, update, render, reset,

    rotateMirror, toggleMirror,
    getMirrors, getSelected, getSelectedIndex,
    findMirror, selectMirror, selectMirrorByIndex,
    computeMetrics, isAllAligned, getAlignmentStatus,

    setMirrorAngleDeg,
    getMirrorAngleDeg,
    getMirrorState,
    getAlignedCount,
    bindSwitch,
    handleSwitchToggle,
    getSwitchBindings,
    hitTestMirror,
    handleClick,

    CFG
  };
})(window);