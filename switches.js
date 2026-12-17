/**
 * switches.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 8 + 12
 *
 * Phase 8 : physical switches (SW1 damper / SW2 laser / SW3 catch net) +
 *           physical Marble Release Gate + catch-net rendering + drag/toggle.
 * Phase 12: per-mirror 45° rotation via switches. Each mirror is bound to its
 *           own switch (`kind: "mirror"`, `mirrorId: "MP1"`). When a mirror
 *           switch toggles, `MirrorSystem.rotateBySwitch(sw.id)` is called —
 *           rotating EXACTLY that mirror by +45°.
 *
 * SINGLE IIFE. The stripped Phase-12 stub IIFE has been removed.
 * Exposes BOTH `window.InteractiveSwitches` (Phase-8 API) and
 * `window.Switches` (alias) so all consumers work unchanged.
 */

(function initializeInteractiveSwitches(globalScope) {
  "use strict";

  const CFG = Object.freeze({
    SWITCH_RADIUS: 22,
    HIT_RADIUS: 30,
    POST_HEIGHT: 34,
    LEVER_LEN: 20,
    GATE_HIT_RADIUS: 26,
    DRAG_SNAP_PX: 10
  });

  const SWITCH_DEFS = Object.freeze([
    {
      id: "SW1", code: "SW1", kind: "damper",
      name: "Sway Damper", shortLabel: "DAMPER",
      description: "Reduces bridge & platform wind sway by 85%",
      onColor: "#10b981", offColor: "#64748b"
    },
    {
      id: "SW2", code: "SW2", kind: "laser",
      name: "Guide Laser", shortLabel: "LASER",
      description: "Projects alignment laser guides & numeric deltas",
      onColor: "#38bdf8", offColor: "#64748b"
    },
    {
      id: "SW3", code: "SW3", kind: "net",
      name: "Catch Net", shortLabel: "CATCH NET",
      description: "Activates safety catch-net beneath bridge spans",
      onColor: "#f59e0b", offColor: "#64748b"
    }
  ]);

  const state = {
    switches: [],
    selectedIndex: 0,
    hoveredIndex: -1,
    drag: {
      active: false,
      index: -1,
      startX: 0,
      moved: false,
      previewTilt: 0
    },
    releaseGate: {
      x: 196,
      y: 540,
      hovered: false,
      denyPulse: 0,
      openAnim: 0
    },
    getLevel: null,
    getTerrainYAt: null,
    onToggle: null,
    initialized: false
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function attach(host) {
    state.getLevel = host && host.getLevel ? host.getLevel : null;
    state.getTerrainYAt = host && host.getTerrainYAt ? host.getTerrainYAt : null;
    state.onToggle = host && host.onToggle ? host.onToggle : null;
    state.initialized = true;
    rebuild();
  }

  // ---------------------------------------------------------------------------
  // Layout helpers
  // ---------------------------------------------------------------------------
  function collectBlockedXs(level) {
    const blocked = [];
    if (!level) return blocked;
    if (level.stations) {
      if (level.stations.base) blocked.push({ x: level.stations.base.x, pad: level.stations.base.width * 0.5 + 24 });
      if (level.stations.summit) blocked.push({ x: level.stations.summit.x, pad: level.stations.summit.width * 0.5 + 24 });
    }
    (level.towers || []).forEach((t) => blocked.push({ x: t.x, pad: 34 }));
    (level.bridges || []).forEach((b) => {
      const cx = (b.x1 + b.x2) * 0.5;
      const halfSpan = Math.abs(b.x2 - b.x1) * 0.5;
      blocked.push({ x: cx, pad: halfSpan + 24 });
    });
    (level.hazards || []).forEach((h) => {
      const cx = (h.x1 + h.x2) * 0.5;
      const halfSpan = Math.abs(h.x2 - h.x1) * 0.5;
      blocked.push({ x: cx, pad: halfSpan + 16 });
    });
    (level.sceneryProps || []).forEach((p) => {
      if (p.collidable || p.kind === "chalet") blocked.push({ x: p.x, pad: 28 });
    });
    if (level.destination) blocked.push({ x: level.destination.x, pad: 58 });
    if (level.opticalBarrier) blocked.push({ x: level.opticalBarrier.x, pad: 30 });
    if (level.laserEmitter) blocked.push({ x: level.laserEmitter.x, pad: 24 });
    (level.mirrors || []).forEach((m) => blocked.push({ x: m.x, pad: 44 }));
    return blocked;
  }

  function findClearX(preferredX, blocked, minX, maxX, takenXs) {
    const isClear = (x) => {
      if (x < minX || x > maxX) return false;
      for (let i = 0; i < blocked.length; i += 1) {
        if (Math.abs(x - blocked[i].x) < blocked[i].pad) return false;
      }
      for (let i = 0; i < takenXs.length; i += 1) {
        if (Math.abs(x - takenXs[i]) < 56) return false;
      }
      return true;
    };
    if (isClear(preferredX)) return preferredX;
    for (let offset = 12; offset <= 420; offset += 12) {
      if (isClear(preferredX + offset)) return preferredX + offset;
      if (isClear(preferredX - offset)) return preferredX - offset;
    }
    return clamp(preferredX, minX, maxX);
  }

  // ---------------------------------------------------------------------------
  // Phase 12: switch definition resolution
  //   • level.switches present          → use it (LVL-02 mirror switches)
  //   • level.mirrors present, no switches → auto-generate per-mirror switches (LVL-04)
  //   • neither                          → SWITCH_DEFS (LVL-01/03/05)
  // ---------------------------------------------------------------------------
  function resolveSwitchDefs(level) {
    if (Array.isArray(level.switches) && level.switches.length > 0) {
      return level.switches.map((s, i) => ({
        id: s.id || `SW${i + 1}`,
        code: s.code || s.id || `SW${i + 1}`,
        kind: s.kind || (s.mirrorId ? "mirror" : "toggle"),
        name: s.name || `Switch ${i + 1}`,
        shortLabel: s.shortLabel || s.id || `SW${i + 1}`,
        description: s.description || "",
        mirrorId: s.mirrorId || null,
        rotateStepDeg: s.rotateStepDeg || 45,
        preferredX: s.preferredX,
        onColor: s.onColor || "#a78bfa",
        offColor: s.offColor || "#64748b"
      }));
    }
    if (Array.isArray(level.mirrors) && level.mirrors.length > 0) {
      const runtimeMirrors = globalScope.MirrorSystem && globalScope.MirrorSystem.getMirrors
        ? globalScope.MirrorSystem.getMirrors()
        : level.mirrors;
      return runtimeMirrors.map((mp, i) => {
        const swId = mp.switchId || `SW${i + 1}`;
        return {
          id: swId,
          code: swId,
          kind: "mirror",
          name: `Mirror ${mp.id}`,
          shortLabel: mp.id,
          description: `Rotates ${mp.id} +45° per toggle`,
          mirrorId: mp.id,
          rotateStepDeg: 45,
          preferredX: mp.x,
          onColor: "#a78bfa",
          offColor: "#64748b"
        };
      });
    }
    return SWITCH_DEFS.map((d) => ({
      id: d.id, code: d.code, kind: d.kind,
      name: d.name, shortLabel: d.shortLabel,
      description: d.description,
      mirrorId: null, rotateStepDeg: 45,
      preferredX: undefined,
      onColor: d.onColor, offColor: d.offColor
    }));
  }

  // ---------------------------------------------------------------------------
  // Rebuild / reset
  // ---------------------------------------------------------------------------
  function rebuild() {
    const level = state.getLevel ? state.getLevel() : null;
    if (!level) { state.switches = []; return; }

    const blocked = collectBlockedXs(level);
    const takenXs = [];
    const baseRight = level.stations && level.stations.base
      ? level.stations.base.x + level.stations.base.width * 0.5
      : 176;
    const summitLeft = level.stations && level.stations.summit
      ? level.stations.summit.x - level.stations.summit.width * 0.5
      : 1100;

    const gateX = clamp(baseRight + 32, 170, 240);
    const gateGroundY = state.getTerrainYAt ? state.getTerrainYAt(gateX) : 545;
    state.releaseGate.x = gateX;
    state.releaseGate.y = Math.min(gateGroundY, 558);
    state.releaseGate.hovered = false;
    state.releaseGate.denyPulse = 0;
    state.releaseGate.openAnim = 0;
    takenXs.push(gateX);

    const defs = resolveSwitchDefs(level);

    const firstBridge = (level.bridges && level.bridges[0]) || null;
    const lastBridge = (level.bridges && level.bridges[level.bridges.length - 1]) || firstBridge;
    const preferredXs = [
      firstBridge ? Math.min(summitLeft - 140, firstBridge.x2 + 54) : 520,
      level.towers && level.towers[0] ? level.towers[0].x + 68 : 710,
      lastBridge ? Math.min(summitLeft - 45, Math.max(840, lastBridge.x2 + 56)) : 920
    ];

    state.switches = defs.map((def, idx) => {
      const targetX = typeof def.preferredX === "number"
        ? def.preferredX
        : preferredXs[idx % preferredXs.length];
      const x = findClearX(targetX, blocked, gateX + 42, summitLeft - 38, takenXs);
      takenXs.push(x);
      const groundY = state.getTerrainYAt ? state.getTerrainYAt(x) : 540;
      const y = Math.min(groundY - CFG.POST_HEIGHT, 526);
      return {
        id: def.id || `SW${idx + 1}`,
        code: def.code || def.id || `SW${idx + 1}`,
        kind: def.kind || "toggle",
        name: def.name || `Switch ${idx + 1}`,
        shortLabel: def.shortLabel || def.id || `SW${idx + 1}`,
        description: def.description || "",
        mirrorId: def.mirrorId || null,
        rotateStepDeg: def.rotateStepDeg || 45,
        onColor: def.onColor || "#38bdf8",
        offColor: def.offColor || "#64748b",
        index: idx,
        x, groundY, y,
        isOn: false,
        toggleCount: 0,
        animTilt: -1,
        pulseTime: 0
      };
    });

    state.selectedIndex = 0;
    state.hoveredIndex = -1;
    cancelDrag();
  }

  function reset() {
    state.switches.forEach((sw) => {
      sw.isOn = false;
      sw.toggleCount = 0;
      sw.animTilt = -1;
      sw.pulseTime = 0;
    });
    state.releaseGate.denyPulse = 0;
    state.releaseGate.openAnim = 0;
    cancelDrag();
  }

  // ---------------------------------------------------------------------------
  // Lookup / selection
  // ---------------------------------------------------------------------------
  function findSwitch(idOrIndex) {
    if (typeof idOrIndex === "number") return state.switches[idOrIndex] || null;
    return (
      state.switches.find((sw) => sw.id === idOrIndex) ||
      state.switches.find((sw) => sw.mirrorId === idOrIndex) ||
      state.switches.find((sw) => sw.kind === idOrIndex) ||
      null
    );
  }

  function selectSwitch(delta) {
    if (state.switches.length === 0) return null;
    state.selectedIndex = (state.selectedIndex + delta + state.switches.length) % state.switches.length;
    return state.switches[state.selectedIndex];
  }

  function cycleSwitch() { return selectSwitch(1); }

  function selectSwitchByIndex(index) {
    if (index < 0 || index >= state.switches.length) return null;
    state.selectedIndex = index;
    return state.switches[index];
  }

  // ---------------------------------------------------------------------------
  // Toggle — Phase 12: mirror switches rotate their bound mirror by +45°
  // ---------------------------------------------------------------------------
  function setSwitchState(idOrIndex, nextOn) {
    const sw = findSwitch(idOrIndex);
    if (!sw) return null;
    const boolNext = Boolean(nextOn);
    if (sw.isOn === boolNext) return sw;
    sw.isOn = boolNext;
    sw.toggleCount += 1;
    sw.pulseTime = 0.4;

    // Phase 12: mirror rotation
    if (sw.kind === "mirror" && globalScope.MirrorSystem && globalScope.MirrorSystem.rotateBySwitch) {
      try { globalScope.MirrorSystem.rotateBySwitch(sw.id); } catch (_e) {}
    }

    if (state.onToggle) {
      try { state.onToggle(sw); } catch (_e) {}
    }
    return sw;
  }

  function toggleSwitch(idOrIndex) {
    const sw = findSwitch(idOrIndex);
    if (!sw) return null;
    state.selectedIndex = sw.index;
    return setSwitchState(sw.index, !sw.isOn);
  }

  function toggleSelected() {
    if (state.switches.length === 0) return null;
    return toggleSwitch(state.selectedIndex);
  }

  function isOn(id) {
    const sw = findSwitch(id);
    return Boolean(sw && sw.isOn);
  }

  // ---------------------------------------------------------------------------
  // Hit testing
  // ---------------------------------------------------------------------------
  function hitTest(x, y) {
    let bestIdx = -1;
    let bestDist = CFG.HIT_RADIUS;
    state.switches.forEach((sw, idx) => {
      const d = Math.hypot(x - sw.x, y - sw.y);
      if (d <= bestDist) { bestDist = d; bestIdx = idx; }
    });
    return bestIdx;
  }

  function hitTestReleaseGate(x, y) {
    const gx = state.releaseGate.x;
    const gy = state.releaseGate.y - 13; // pedestal center (gy-26 .. gy)
    return Math.hypot(x - gx, y - gy) <= CFG.GATE_HIT_RADIUS;
  }

  // ---------------------------------------------------------------------------
  // Drag
  // ---------------------------------------------------------------------------
  function beginDrag(index, x) {
    const sw = state.switches[index];
    if (!sw) return;
    state.selectedIndex = index;
    state.drag.active = true;
    state.drag.index = index;
    state.drag.startX = x;
    state.drag.moved = false;
    state.drag.previewTilt = sw.isOn ? 1 : -1;
  }

  function dragMove(x) {
    if (!state.drag.active) return;
    const sw = state.switches[state.drag.index];
    if (!sw) return;
    const dx = x - state.drag.startX;
    if (Math.abs(dx) > 4) state.drag.moved = true;
    const baseTilt = sw.isOn ? 1 : -1;
    state.drag.previewTilt = clamp(baseTilt + dx / 18, -1, 1);
  }

  function endDrag() {
    if (!state.drag.active) return null;
    const sw = state.switches[state.drag.index];
    const moved = state.drag.moved;
    const tilt = state.drag.previewTilt;
    cancelDrag();
    if (!sw) return null;
    if (!moved) return toggleSwitch(sw.index);
    const targetOn = tilt >= 0;
    if (targetOn !== sw.isOn) return setSwitchState(sw.index, targetOn);
    return sw;
  }

  function cancelDrag() {
    state.drag.active = false;
    state.drag.index = -1;
    state.drag.moved = false;
  }

  function triggerGateDenied() { state.releaseGate.denyPulse = 0.55; }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------
  function update(dt, opts) {
    if (!state.initialized) return;
    if (!isFinite(dt) || dt <= 0) return;

    const released = Boolean(opts && opts.marbleReleased);
    const gateTarget = released ? 1 : 0;
    state.releaseGate.openAnim += (gateTarget - state.releaseGate.openAnim) * Math.min(1, dt * 12);
    if (state.releaseGate.denyPulse > 0) {
      state.releaseGate.denyPulse = Math.max(0, state.releaseGate.denyPulse - dt);
    }

    state.switches.forEach((sw, idx) => {
      if (sw.pulseTime > 0) sw.pulseTime = Math.max(0, sw.pulseTime - dt);
      const targetTilt = state.drag.active && state.drag.index === idx
        ? state.drag.previewTilt
        : (sw.isOn ? 1 : -1);
      sw.animTilt += (targetTilt - sw.animTilt) * Math.min(1, dt * 16);
    });
  }

  // ---------------------------------------------------------------------------
  // Semantic accessors
  // ---------------------------------------------------------------------------
  function isDamperOn() {
    const sw = state.switches.find((s) => s.kind === "damper");
    return Boolean(sw && sw.isOn);
  }
  function isLaserGuideOn() {
    const sw = state.switches.find((s) => s.kind === "laser");
    return Boolean(sw && sw.isOn);
  }
  function isCatchNetOn() {
    const sw = state.switches.find((s) => s.kind === "net");
    return Boolean(sw && sw.isOn);
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  function render(ctx, isGameplay, interactionState) {
    if (!state.initialized) return;

    const hoverTarget = interactionState && interactionState.hoverTarget ? interactionState.hoverTarget : null;
    const activeDrag = interactionState && interactionState.activeDrag ? interactionState.activeDrag : null;
    const canRelease = Boolean(interactionState && interactionState.canRelease);
    const calibrationReady = Boolean(interactionState && interactionState.calibrationReady);
    const marbleReleased = Boolean(interactionState && interactionState.marbleReleased);
    const tutorialMarble = Boolean(interactionState && interactionState.tutorialHighlight === "marble");

    if (isGameplay && isCatchNetOn() && state.getLevel) {
      const level = state.getLevel();
      if (level && Array.isArray(level.bridges)) renderCatchNets(ctx, level.bridges);
    }

    if (isGameplay) {
      const gateHovered = Boolean(hoverTarget && hoverTarget.type === "release-gate");
      renderReleaseGate(ctx, gateHovered, canRelease, calibrationReady, marbleReleased, tutorialMarble);
    }

    state.switches.forEach((sw, idx) => {
      const isHovered = isGameplay && (
        (hoverTarget && hoverTarget.type === "switch" && hoverTarget.index === idx) ||
        state.hoveredIndex === idx
      );
      const isDragging = isGameplay && (
        (activeDrag && activeDrag.type === "switch" && activeDrag.index === idx) ||
        (state.drag.active && state.drag.index === idx)
      );
      const isSelected = isGameplay && idx === state.selectedIndex;
      renderSwitchUnit(ctx, sw, isGameplay, isHovered, isDragging, isSelected);
    });
  }

  function renderCatchNets(ctx, bridges) {
    bridges.forEach((b) => {
      const netY1 = b.y1 + (b.swayY || 0) + 34;
      const netY2 = b.y2 + (b.swayY || 0) + 34;
      const midX = (b.x1 + b.x2) * 0.5;
      const midY = (netY1 + netY2) * 0.5 + (b.sag || 0) + 12;

      ctx.save();
      ctx.strokeStyle = "rgba(245, 158, 11, 0.35)";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(b.x1 - 8, netY1);
      ctx.quadraticCurveTo(midX, midY, b.x2 + 8, netY2);
      ctx.stroke();

      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(b.x1 - 8, netY1);
      ctx.quadraticCurveTo(midX, midY, b.x2 + 8, netY2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(b.x1 - 11, netY1 - 6, 6, 14);
      ctx.fillRect(b.x2 + 5, netY2 - 6, 6, 14);
      ctx.restore();
    });
  }

  function renderReleaseGate(ctx, hovered, canRelease, calibrationReady, marbleReleased, tutorialPulse) {
    const gx = state.releaseGate.x;
    const gy = state.releaseGate.y;
    const open = state.releaseGate.openAnim;
    const pulse = state.releaseGate.denyPulse;

    const statusColor = marbleReleased ? "#38bdf8"
      : pulse > 0 ? "#ef4444"
      : canRelease ? "#10b981"
      : calibrationReady ? "#38bdf8"
      : "#f59e0b";

    ctx.save();
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = hovered ? "#38bdf8" : statusColor;
    ctx.lineWidth = hovered ? 2.2 : 1.5;
    ctx.fillRect(gx - 10, gy - 26, 20, 26);
    ctx.strokeRect(gx - 10, gy - 26, 20, 26);

    ctx.save();
    ctx.translate(gx, gy - 22);
    ctx.rotate(-open * (Math.PI * 0.44));
    ctx.strokeStyle = statusColor;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -24);
    ctx.stroke();
    ctx.fillStyle = statusColor;
    ctx.beginPath();
    ctx.arc(0, -24, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = statusColor;
    ctx.beginPath();
    ctx.arc(gx, gy - 12, 3.5, 0, Math.PI * 2);
    ctx.fill();

    if (hovered || canRelease || pulse > 0 || (tutorialPulse && !marbleReleased)) {
      ctx.strokeStyle = hovered ? "#38bdf8" : statusColor;
      ctx.lineWidth = hovered || (tutorialPulse && !marbleReleased) ? 2.4 : 1.5;
      ctx.globalAlpha = hovered ? 0.95 : 0.72;
      ctx.beginPath();
      ctx.arc(gx, gy - 13, hovered ? 26 : 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const tag = marbleReleased ? "GATE OPEN"
      : canRelease ? "RELEASE [G]"
      : calibrationReady ? "COMMIT [K]"
      : "GATE LOCKED";
    ctx.font = "700 9.5px 'Consolas', monospace";
    const w = ctx.measureText(tag).width + 12;
    ctx.fillStyle = "rgba(10, 19, 31, 0.88)";
    roundRectPath(ctx, gx - w * 0.5, gy - 64, w, 16, 4);
    ctx.fill();
    ctx.strokeStyle = statusColor;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#e2e8f0";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tag, gx, gy - 56);
    ctx.restore();
  }

  function renderSwitchUnit(ctx, sw, isGameplay, isHovered, isDragging, isSelected) {
    const color = sw.isOn ? sw.onColor : sw.offColor;

    ctx.save();
    ctx.fillStyle = "#334155";
    ctx.fillRect(sw.x - 4, sw.y + 8, 8, sw.groundY - (sw.y + 8));

    ctx.fillStyle = "#0f1e30";
    ctx.strokeStyle = isDragging ? "#fbbf24" : isHovered ? "#38bdf8" : color;
    ctx.lineWidth = isDragging || isHovered ? 2.4 : 1.6;
    roundRectPath(ctx, sw.x - 15, sw.y - 11, 30, 22, 5);
    ctx.fill();
    ctx.stroke();

    const angle = sw.animTilt * 0.58;
    ctx.save();
    ctx.translate(sw.x, sw.y + 3);
    ctx.rotate(angle);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -CFG.LEVER_LEN);
    ctx.stroke();
    ctx.fillStyle = sw.isOn ? sw.onColor : "#e2e8f0";
    ctx.beginPath();
    ctx.arc(0, -CFG.LEVER_LEN, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = sw.isOn ? sw.onColor : "#475569";
    ctx.beginPath();
    ctx.arc(sw.x, sw.y + 5, 3, 0, Math.PI * 2);
    ctx.fill();

    if (isGameplay) {
      if (isDragging || isHovered || isSelected || sw.pulseTime > 0) {
        const ringColor = isDragging ? "#fbbf24" : isHovered ? "#38bdf8" : color;
        const r = isHovered || isDragging ? 26 : 22;
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = isHovered || isDragging ? 2.3 : 1.4;
        if (!isHovered && !isDragging) ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      let tag = `${sw.code} ${sw.isOn ? "ON" : "OFF"}`;
      let borderCol = isHovered || isSelected ? "#38bdf8" : color;
      if (sw.kind === "mirror" && globalScope.MirrorSystem) {
        const mp = globalScope.MirrorSystem.findBySwitch
          ? globalScope.MirrorSystem.findBySwitch(sw.id) : null;
        if (mp) {
          const aligned = globalScope.MirrorSystem.isMirrorPlaneAligned
            ? globalScope.MirrorSystem.isMirrorPlaneAligned(mp) : false;
          tag = `${sw.code}·${mp.angleDeg}°${aligned ? " ✓" : ""}`;
          if (aligned && !isHovered && !isSelected) borderCol = "#10b981";
        }
      }
      ctx.font = "700 9.5px 'Consolas', monospace";
      const tw = ctx.measureText(tag).width + 10;
      ctx.fillStyle = "rgba(10, 19, 31, 0.88)";
      roundRectPath(ctx, sw.x - tw * 0.5, sw.y - 43, tw, 15, 4);
      ctx.fill();
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = sw.isOn ? "#ecfdf5" : "#cbd5e1";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tag, sw.x, sw.y - 35.5);
    }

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

  // ---------------------------------------------------------------------------
  // Export — both InteractiveSwitches (Phase 8 API) and Switches (Phase 12 alias)
  // ---------------------------------------------------------------------------
  const api = {
    attach,
    rebuild,
    reset,
    update,
    render,
    getSwitches() { return state.switches; },
    getSelectedSwitch() { return state.switches[state.selectedIndex] || null; },
    getSelected() { return state.switches[state.selectedIndex] || null; },
    getAll() { return state.switches; },
    getSelectedIndex() { return state.selectedIndex; },
    getReleaseGate() { return state.releaseGate; },
    selectSwitch,
    selectSwitchByIndex,
    cycleSwitch,
    cycle(delta) { return selectSwitch(delta); },
    toggleSwitch,
    toggleSelected,
    toggleByIndex(idx) { return toggleSwitch(idx); },
    setSwitchState,
    setHoveredIndex(idx) { state.hoveredIndex = idx; },
    hitTest,
    hitTestReleaseGate,
    beginDrag,
    dragMove,
    endDrag,
    cancelDrag,
    isDragging() { return state.drag.active; },
    triggerGateDenied,
    isDamperOn,
    isLaserGuideOn,
    isCatchNetOn,
    isOn,
    CFG
  };

  globalScope.InteractiveSwitches = api;
  globalScope.Switches = api;
})(window);