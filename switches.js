/**
 * switches.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 8: Interactive Switches & Release Gate
 *
 * Provides per-level physical switches on the canvas plus keyboard/mouse
 * click & drag operation:
 *   - SW1 ("DAMPER"):  Reduces bridge & platform wind sway and speeds stability recovery
 *   - SW2 ("LASER"):   Projects live precision alignment laser guides & deltas on canvas
 *   - SW3 ("NET"):     Engages an under-bridge safety catch-net that rebounds falling marbles
 *
 * Also manages the physical Marble Release Gate lever near the spawn pad so
 * players can click/hover/highlight the gate directly in the game world.
 */

(function initializeInteractiveSwitches(globalScope) {
  "use strict";

  const CFG = Object.freeze({
    SWITCH_RADIUS: 22,
    HIT_RADIUS: 30,
    POST_HEIGHT: 34,
    LEVER_LEN: 20,
    GATE_HIT_RADIUS: 28,
    DRAG_SNAP_PX: 10
  });

  const SWITCH_DEFS = Object.freeze([
    {
      id: "SW1",
      code: "SW1",
      kind: "damper",
      name: "Sway Damper",
      shortLabel: "DAMPER",
      description: "Reduces bridge & platform wind sway by 85%",
      onColor: "#10b981",
      offColor: "#64748b"
    },
    {
      id: "SW2",
      code: "SW2",
      kind: "laser",
      name: "Guide Laser",
      shortLabel: "LASER",
      description: "Projects alignment laser guides & numeric deltas",
      onColor: "#38bdf8",
      offColor: "#64748b"
    },
    {
      id: "SW3",
      code: "SW3",
      kind: "net",
      name: "Catch Net",
      shortLabel: "CATCH NET",
      description: "Activates safety catch-net beneath bridge spans",
      onColor: "#f59e0b",
      offColor: "#64748b"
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
      previewTilt: 0 // -1 (OFF) .. +1 (ON)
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

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function attach(host) {
    state.getLevel = host && host.getLevel ? host.getLevel : null;
    state.getTerrainYAt = host && host.getTerrainYAt ? host.getTerrainYAt : null;
    state.onToggle = host && host.onToggle ? host.onToggle : null;
    state.initialized = true;
    rebuild();
  }

  function collectBlockedXs(level) {
    const blocked = [];
    if (!level) return blocked;
    if (level.stations) {
      if (level.stations.base) blocked.push({ x: level.stations.base.x, pad: level.stations.base.width * 0.5 + 24 });
      if (level.stations.summit) blocked.push({ x: level.stations.summit.x, pad: level.stations.summit.width * 0.5 + 24 });
    }
    (level.towers || []).forEach((t) => blocked.push({ x: t.x, pad: 46 }));
    (level.bridges || []).forEach((b) => {
      blocked.push({ x: b.x1, pad: 44 });
      blocked.push({ x: b.x2, pad: 44 });
    });
    (level.sceneryProps || []).forEach((p) => {
      if (p.collidable || p.kind === "chalet") blocked.push({ x: p.x, pad: 30 });
    });
    if (level.destination) {
      blocked.push({ x: level.destination.x, pad: 64 });
    }
    if (level.opticalBarrier) {
      blocked.push({ x: level.opticalBarrier.x, pad: 38 });
    }
    if (level.laserEmitter) {
      blocked.push({ x: level.laserEmitter.x, pad: 28 });
    }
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

  function rebuild() {
    const level = state.getLevel ? state.getLevel() : null;
    if (!level) {
      state.switches = [];
      return;
    }

    const blocked = collectBlockedXs(level);
    const takenXs = [];
    const baseRight = level.stations && level.stations.base
      ? level.stations.base.x + level.stations.base.width * 0.5
      : 176;
    const summitLeft = level.stations && level.stations.summit
      ? level.stations.summit.x - level.stations.summit.width * 0.5
      : 1100;

    // Position the physical Marble Release Gate near the base approach
    const gateX = clamp(baseRight + 32, 170, 240);
    const gateGroundY = state.getTerrainYAt ? state.getTerrainYAt(gateX) : 545;
    state.releaseGate.x = gateX;
    state.releaseGate.y = Math.min(gateGroundY, 558);
    state.releaseGate.hovered = false;
    state.releaseGate.denyPulse = 0;
    state.releaseGate.openAnim = 0;
    takenXs.push(gateX);

    const defs = Array.isArray(level.switches) && level.switches.length > 0
      ? level.switches
      : SWITCH_DEFS;

    const firstBridge = (level.bridges && level.bridges[0]) || null;
    const lastBridge = (level.bridges && level.bridges[level.bridges.length - 1]) || firstBridge;
    const preferredXs = [
      firstBridge ? Math.min(summitLeft - 140, firstBridge.x2 + 54) : 520,
      level.towers && level.towers[0] ? level.towers[0].x + 68 : 710,
      lastBridge ? Math.min(summitLeft - 45, Math.max(840, lastBridge.x2 + 56)) : 920
    ];

    state.switches = defs.map((def, idx) => {
      const targetX = typeof def.preferredX === "number" ? def.preferredX : preferredXs[idx % preferredXs.length];
      const x = findClearX(targetX, blocked, gateX + 42, summitLeft - 38, takenXs);
      takenXs.push(x);
      const groundY = state.getTerrainYAt ? state.getTerrainYAt(x) : 540;
      // Keep switch housings well above the bottom dock strip (y <= 532 in 720p)
      const y = Math.min(groundY - CFG.POST_HEIGHT, 526);
      return {
        id: def.id || `SW${idx + 1}`,
        code: def.code || def.id || `SW${idx + 1}`,
        kind: def.kind || "damper",
        name: def.name || `Switch ${idx + 1}`,
        shortLabel: def.shortLabel || def.id || `SW${idx + 1}`,
        description: def.description || "",
        mirrorId: def.mirrorId || null,
        rotateStepDeg: def.rotateStepDeg || 45,
        onColor: def.onColor || "#38bdf8",
        offColor: def.offColor || "#64748b",
        index: idx,
        x,
        groundY,
        y,
        isOn: false,
        toggleCount: 0,
        animTilt: -1, // -1 (OFF) to +1 (ON)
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

  function findSwitch(idOrIndex) {
    if (typeof idOrIndex === "number") return state.switches[idOrIndex] || null;
    return (
      state.switches.find((sw) => sw.id === idOrIndex) ||
      state.switches.find((sw) => sw.kind === idOrIndex) ||
      null
    );
  }

  function selectSwitch(delta) {
    if (state.switches.length === 0) return null;
    state.selectedIndex = (state.selectedIndex + delta + state.switches.length) % state.switches.length;
    return state.switches[state.selectedIndex];
  }

  function selectSwitchByIndex(index) {
    if (index < 0 || index >= state.switches.length) return null;
    state.selectedIndex = index;
    return state.switches[index];
  }

  function setSwitchState(idOrIndex, nextOn) {
    const sw = findSwitch(idOrIndex);
    if (!sw) return null;
    const boolNext = Boolean(nextOn);
    if (sw.isOn === boolNext) return sw;
    sw.isOn = boolNext;
    sw.toggleCount += 1;
    sw.pulseTime = 0.4;
    if (state.onToggle) {
      try {
        state.onToggle(sw);
      } catch (_e) { /* ignore host errors */ }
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

  function hitTest(x, y) {
    let bestIdx = -1;
    let bestDist = CFG.HIT_RADIUS;
    state.switches.forEach((sw, idx) => {
      const d = Math.hypot(x - sw.x, y - sw.y);
      if (d <= bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }

  function hitTestReleaseGate(x, y) {
    const gx = state.releaseGate.x;
    const gy = state.releaseGate.y - 24;
    return Math.hypot(x - gx, y - gy) <= CFG.GATE_HIT_RADIUS;
  }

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
    if (!moved) {
      return toggleSwitch(sw.index);
    }
    const targetOn = tilt >= 0;
    if (targetOn !== sw.isOn) {
      return setSwitchState(sw.index, targetOn);
    }
    return sw;
  }

  function cancelDrag() {
    state.drag.active = false;
    state.drag.index = -1;
    state.drag.moved = false;
  }

  function triggerGateDenied() {
    state.releaseGate.denyPulse = 0.55;
  }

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

  function render(ctx, isGameplay, interactionState) {
    if (!state.initialized) return;

    const hoverTarget = interactionState && interactionState.hoverTarget ? interactionState.hoverTarget : null;
    const activeDrag = interactionState && interactionState.activeDrag ? interactionState.activeDrag : null;
    const canRelease = Boolean(interactionState && interactionState.canRelease);
    const calibrationReady = Boolean(interactionState && interactionState.calibrationReady);
    const marbleReleased = Boolean(interactionState && interactionState.marbleReleased);
    const tutorialMarble = Boolean(interactionState && interactionState.tutorialHighlight === "marble");

    // 1. Render Catch Net if SW3 is ON
    if (isGameplay && isCatchNetOn() && state.getLevel) {
      const level = state.getLevel();
      if (level && Array.isArray(level.bridges)) {
        renderCatchNets(ctx, level.bridges);
      }
    }

    // 2. Render physical Marble Release Gate near Base Station
    if (isGameplay) {
      const gateHovered = Boolean(hoverTarget && hoverTarget.type === "release-gate");
      renderReleaseGate(ctx, gateHovered, canRelease, calibrationReady, marbleReleased, tutorialMarble);
    }

    // 3. Render interactive switches (SW1..SW3)
    state.switches.forEach((sw, idx) => {
      const isHovered = isGameplay && ((hoverTarget && hoverTarget.type === "switch" && hoverTarget.index === idx) || state.hoveredIndex === idx);
      const isDragging = isGameplay && ((activeDrag && activeDrag.type === "switch" && activeDrag.index === idx) || (state.drag.active && state.drag.index === idx));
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
      // Safety net glow band
      ctx.strokeStyle = "rgba(245, 158, 11, 0.35)";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(b.x1 - 8, netY1);
      ctx.quadraticCurveTo(midX, midY, b.x2 + 8, netY2);
      ctx.stroke();

      // Main net cable
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(b.x1 - 8, netY1);
      ctx.quadraticCurveTo(midX, midY, b.x2 + 8, netY2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Anchor pylons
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

    const statusColor = marbleReleased
      ? "#38bdf8"
      : pulse > 0
      ? "#ef4444"
      : canRelease
      ? "#10b981"
      : calibrationReady
      ? "#38bdf8"
      : "#f59e0b";

    ctx.save();
    // Base pedestal
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = hovered ? "#38bdf8" : statusColor;
    ctx.lineWidth = hovered ? 2.2 : 1.5;
    ctx.fillRect(gx - 10, gy - 26, 20, 26);
    ctx.strokeRect(gx - 10, gy - 26, 20, 26);

    // Gate arm (rotates up when open)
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

    // Status LED
    ctx.fillStyle = statusColor;
    ctx.beginPath();
    ctx.arc(gx, gy - 12, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Hover / readiness ring
    if (hovered || canRelease || pulse > 0 || (tutorialPulse && !marbleReleased)) {
      ctx.strokeStyle = hovered ? "#38bdf8" : statusColor;
      ctx.lineWidth = hovered || (tutorialPulse && !marbleReleased) ? 2.4 : 1.5;
      ctx.globalAlpha = hovered ? 0.95 : 0.72;
      ctx.beginPath();
      ctx.arc(gx, gy - 24, hovered ? 28 : 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Compact label chip
    const tag = marbleReleased
      ? "GATE OPEN"
      : canRelease
      ? "RELEASE [G]"
      : calibrationReady
      ? "COMMIT [K]"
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
    // Steel mounting post
    ctx.fillStyle = "#334155";
    ctx.fillRect(sw.x - 4, sw.y + 8, 8, sw.groundY - (sw.y + 8));

    // Switch box housing
    ctx.fillStyle = "#0f1e30";
    ctx.strokeStyle = isDragging ? "#fbbf24" : isHovered ? "#38bdf8" : color;
    ctx.lineWidth = isDragging || isHovered ? 2.4 : 1.6;
    roundRectPath(ctx, sw.x - 15, sw.y - 11, 30, 22, 5);
    ctx.fill();
    ctx.stroke();

    // Lever arm tilted by animTilt (-1..+1)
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

    // Indicator LED dot
    ctx.fillStyle = sw.isOn ? sw.onColor : "#475569";
    ctx.beginPath();
    ctx.arc(sw.x, sw.y + 5, 3, 0, Math.PI * 2);
    ctx.fill();

    if (isGameplay) {
      // Selection / Hover / Drag highlight ring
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

      // Label above switch
      let tag = `${sw.code} ${sw.isOn ? "ON" : "OFF"}`;
      let borderCol = isHovered || isSelected ? "#38bdf8" : color;
      if (sw.kind === "mirror" && globalScope.MirrorSystem) {
        const mp = globalScope.MirrorSystem.findBySwitch(sw.id);
        if (mp) {
          const aligned = globalScope.MirrorSystem.isMirrorPlaneAligned(mp);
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

  globalScope.InteractiveSwitches = {
    attach,
    rebuild,
    reset,
    update,
    render,
    getSwitches() { return state.switches; },
    getSelectedSwitch() { return state.switches[state.selectedIndex] || null; },
    getSelectedIndex() { return state.selectedIndex; },
    getReleaseGate() { return state.releaseGate; },
    selectSwitch,
    selectSwitchByIndex,
    toggleSwitch,
    toggleSelected,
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
    CFG
  };
})(window);
