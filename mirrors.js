/**
 * mirrors.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 10 + Phase 12 + Phase 13
 *
 * Phase 10: rotating mirror panels + optical laser relay (emitter → mirrors →
 *           receiver → barrier). Real 2D ray-segment reflections, 45° protractor
 *           bezels, animated rotation, barrier open/close animation.
 * Phase 12: per-mirror 45° switch rotation (each mirror has its own switchId),
 *           `allMirrorsAligned()`, `countAligned()`, `getActiveBarrier()`.
 * Phase 13: `MirrorPanels` alias kept for consumers that expect that name.
 *
 * SINGLE IIFE. Exposes `window.MirrorSystem` (Phase 10/12 API),
 * `window.Mirrors` (Phase 12 alias) and `window.MirrorPanels` (Phase 13 alias)
 * so all consumers work unchanged.
 */

(function initializeMirrorSystem(globalScope) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Configuration
  // ---------------------------------------------------------------------------
  const CFG = Object.freeze({
    PANEL_HALF_LEN: 27,
    BEZEL_RADIUS: 31,
    ROTATE_STEP_DEG: 45,
    ANIM_SPEED_DEG_PER_SEC: 320,
    MAX_BOUNCES: 8,
    MAX_RAY_DIST: 1800,
    RECEIVER_RADIUS: 18
  });

  // ---------------------------------------------------------------------------
  // 2. State
  // ---------------------------------------------------------------------------
  const state = {
    mirrors: [],
    emitter: null,
    receiver: null,
    barrier: null,
    beamSegments: [],
    hitMirrorIds: new Set(),
    receiverLit: false,
    barrierOpenAnim: 0,
    getLevel: null,
    onOpticalStateChange: null,
    initialized: false
  };

  // ---------------------------------------------------------------------------
  // 3. Helpers
  // ---------------------------------------------------------------------------
  function normalizeDeg(deg) {
    return ((Math.round(deg) % 360) + 360) % 360;
  }

  /**
   * Plane alignment: two mirror angles are equivalent if they differ by 0 or
   * 180 degrees (a mirror is a line, not an arrow). Normalized to [0, 180).
   */
  function normalizePlane(deg) {
    let a = normalizeDeg(deg) % 180;
    if (a < 0) a += 180;
    return Math.round(a);
  }

  function isMirrorPlaneAligned(m) {
    if (!m) return false;
    return normalizePlane(m.angleDeg) === normalizePlane(m.targetAngleDeg);
  }

  // ---------------------------------------------------------------------------
  // 4. Host wiring
  // ---------------------------------------------------------------------------
  function attach(host) {
    state.getLevel = host && host.getLevel ? host.getLevel : null;
    state.onOpticalStateChange = host && host.onOpticalStateChange
      ? host.onOpticalStateChange : null;
    state.initialized = true;
    rebuild();
  }

  // ---------------------------------------------------------------------------
  // 5. Rebuild
  // ---------------------------------------------------------------------------
  function rebuild() {
    const level = state.getLevel ? state.getLevel() : null;
    state.mirrors = [];
    state.emitter = null;
    state.receiver = null;
    state.barrier = null;
    state.beamSegments = [];
    state.hitMirrorIds = new Set();
    state.receiverLit = false;
    state.barrierOpenAnim = 0;

    if (!level || !Array.isArray(level.mirrors) || level.mirrors.length === 0) {
      return;
    }

    state.mirrors = level.mirrors.map((m, idx) => {
      const startDeg = normalizeDeg(
        m.initialAngleDeg != null ? m.initialAngleDeg :
        m.baseAngle != null ? m.baseAngle : 0
      );
      // Phase 12: each mirror gets its own switchId. If the level author
      // assigned the same switchId to all mirrors (LVL-04 legacy), fall back
      // to per-index SW1/SW2/SW3 so rotation is independent.
      let switchId = m.switchId;
      if (!switchId) switchId = `SW${idx + 1}`;
      // Detect the "all share SW2" legacy case and split them.
      if (Array.isArray(level.mirrors) &&
          level.mirrors.length > 1 &&
          level.mirrors.every((mm) => (mm.switchId || "SW2") === (m.switchId || "SW2")) &&
          (m.switchId || "SW2") === "SW2") {
        switchId = `SW${idx + 1}`;
      }
      const targetDeg = normalizeDeg(
        m.targetAngleDeg != null ? m.targetAngleDeg :
        m.targetDeg != null ? m.targetDeg : 45
      );
      return {
        id: m.id || `MP${idx + 1}`,
        index: idx,
        switchId,
        label: m.label || `Mirror ${idx + 1}`,
        x: m.x,
        y: m.y,
        halfLen: m.halfLen || CFG.PANEL_HALF_LEN,
        angleDeg: startDeg,
        totalAngleDeg: startDeg,
        visualAngleDeg: startDeg,
        targetAngleDeg: targetDeg,
        stepDeg: m.stepDeg || CFG.ROTATE_STEP_DEG,
        toggleCount: 0,
        isLit: false,
        aligned: false,
        pulseTime: 0
      };
    });

    if (level.laserEmitter) {
      const len = Math.hypot(level.laserEmitter.dx || 1, level.laserEmitter.dy || 0) || 1;
      state.emitter = {
        x: level.laserEmitter.x,
        y: level.laserEmitter.y,
        dx: (level.laserEmitter.dx != null ? level.laserEmitter.dx : 1) / len,
        dy: (level.laserEmitter.dy || 0) / len
      };
    }

    if (level.opticalReceiver) {
      state.receiver = {
        x: level.opticalReceiver.x,
        y: level.opticalReceiver.y,
        radius: level.opticalReceiver.radius || CFG.RECEIVER_RADIUS,
        label: level.opticalReceiver.label || "OPTICAL SENSOR"
      };
    }

    if (level.opticalBarrier) {
      state.barrier = { ...level.opticalBarrier };
    } else if (level.barrier) {
      state.barrier = {
        id: level.barrier.id || "OPT-BARRIER",
        x: level.barrier.x,
        topY: level.barrier.topY,
        bottomY: level.barrier.bottomY
      };
    }

    traceOpticalBeam();
  }

  function reset() {
    rebuild();
  }

  // ---------------------------------------------------------------------------
  // 6. Lookup
  // ---------------------------------------------------------------------------
  function findBySwitch(switchId) {
    return state.mirrors.find((m) => m.switchId === switchId) || null;
  }

  function findById(id) {
    return state.mirrors.find((m) => m.id === id) || null;
  }

  // ---------------------------------------------------------------------------
  // 7. Rotation
  // ---------------------------------------------------------------------------
  /**
   * Phase 12: rotate the mirror connected to `switchId` by `stepDeg` (default 45°).
   * Only ONE mirror per switchId is rotated — never all of them — so MP1/MP2/MP3
   * can reach 45°/90°/135° independently.
   */
  function rotateBySwitch(switchId, stepDeg) {
    const mirror = findBySwitch(switchId);
    if (!mirror) return null;
    const step = typeof stepDeg === "number" && isFinite(stepDeg)
      ? stepDeg : (mirror.stepDeg || CFG.ROTATE_STEP_DEG);
    mirror.totalAngleDeg += step;
    mirror.angleDeg = normalizeDeg(mirror.totalAngleDeg);
    mirror.toggleCount += 1;
    mirror.pulseTime = 0.45;
    traceOpticalBeam();
    return mirror;
  }

  /**
   * Legacy Phase-12 alias: rotateAll(switchId) rotates every mirror bound to
   * that switch. With per-mirror switchIds this rotates exactly one mirror.
   */
  function rotateAll(switchId) {
    let rotated = false;
    state.mirrors.forEach((m) => {
      if (m.switchId !== switchId) return;
      const step = m.stepDeg || CFG.ROTATE_STEP_DEG;
      m.totalAngleDeg += step;
      m.angleDeg = normalizeDeg(m.totalAngleDeg);
      m.toggleCount += 1;
      m.pulseTime = 0.45;
      rotated = true;
    });
    if (rotated) traceOpticalBeam();
    return rotated;
  }

  // ---------------------------------------------------------------------------
  // 8. Ray tracing
  // ---------------------------------------------------------------------------
  function intersectRaySegment(ox, oy, dx, dy, ax, ay, bx, by) {
    const sx = bx - ax;
    const sy = by - ay;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < 1e-6) return null;
    const qpx = ax - ox;
    const qpy = ay - oy;
    const t = (qpx * sy - qpy * sx) / denom;
    const u = (qpx * dy - qpy * dx) / denom;
    if (t > 2.5 && u >= -0.02 && u <= 1.02) {
      return { t, x: ox + dx * t, y: oy + dy * t };
    }
    return null;
  }

  function intersectRayCircle(ox, oy, dx, dy, cx, cy, r) {
    const fx = ox - cx;
    const fy = oy - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;
    const sq = Math.sqrt(disc);
    const t1 = (-b - sq) * 0.5;
    const t2 = (-b + sq) * 0.5;
    const t = t1 > 2.5 ? t1 : t2 > 2.5 ? t2 : null;
    if (t == null) return null;
    return { t, x: ox + dx * t, y: oy + dy * t };
  }

  function traceOpticalBeam() {
    const prevLit = state.receiverLit;
    state.beamSegments = [];
    state.hitMirrorIds = new Set();
    state.mirrors.forEach((m) => { m.isLit = false; });

    if (!state.emitter || state.mirrors.length === 0) {
      state.receiverLit = false;
      state.mirrors.forEach((m) => { m.aligned = isMirrorPlaneAligned(m); });
      return;
    }

    let ox = state.emitter.x;
    let oy = state.emitter.y;
    let dx = state.emitter.dx;
    let dy = state.emitter.dy;
    let lastMirrorId = null;
    let hitReceiver = false;

    for (let bounce = 0; bounce < CFG.MAX_BOUNCES; bounce += 1) {
      let bestT = CFG.MAX_RAY_DIST;
      let bestHit = null;
      let hitKind = "bounds";
      let hitMirror = null;

      // Test mirror panels using live visualAngleDeg so the beam visually sweeps
      for (let i = 0; i < state.mirrors.length; i += 1) {
        const m = state.mirrors[i];
        if (m.id === lastMirrorId) continue;
        const rad = (m.visualAngleDeg * Math.PI) / 180;
        const tx = Math.cos(rad) * m.halfLen;
        const ty = Math.sin(rad) * m.halfLen;
        const hit = intersectRaySegment(
          ox, oy, dx, dy,
          m.x - tx, m.y - ty, m.x + tx, m.y + ty
        );
        if (hit && hit.t < bestT) {
          bestT = hit.t;
          bestHit = hit;
          hitKind = "mirror";
          hitMirror = m;
        }
      }

      // Test optical receiver
      if (state.receiver) {
        const rHit = intersectRayCircle(
          ox, oy, dx, dy,
          state.receiver.x, state.receiver.y, state.receiver.radius
        );
        if (rHit && rHit.t < bestT) {
          bestT = rHit.t;
          bestHit = rHit;
          hitKind = "receiver";
          hitMirror = null;
        }
      }

      const endX = bestHit ? bestHit.x : ox + dx * CFG.MAX_RAY_DIST;
      const endY = bestHit ? bestHit.y : oy + dy * CFG.MAX_RAY_DIST;
      state.beamSegments.push({ x1: ox, y1: oy, x2: endX, y2: endY, hitKind });

      if (hitKind === "receiver") {
        hitReceiver = true;
        break;
      }

      if (hitKind === "mirror" && hitMirror) {
        hitMirror.isLit = true;
        state.hitMirrorIds.add(hitMirror.id);
        lastMirrorId = hitMirror.id;

        const rad = (hitMirror.visualAngleDeg * Math.PI) / 180;
        const nx = -Math.sin(rad);
        const ny = Math.cos(rad);
        const dot = dx * nx + dy * ny;
        dx = dx - 2 * dot * nx;
        dy = dy - 2 * dot * ny;
        const len = Math.hypot(dx, dy) || 1;
        dx /= len;
        dy /= len;
        ox = bestHit.x;
        oy = bestHit.y;
      } else {
        break;
      }
    }

    // Update per-mirror aligned flag
    state.mirrors.forEach((m) => {
      m.aligned = isMirrorPlaneAligned(m);
    });

    const allTargetAnglesMet = state.mirrors.every((m) => m.aligned);
    const allSettled = state.mirrors.every(
      (m) => Math.abs(m.visualAngleDeg - m.totalAngleDeg) < 1.5
    );
    state.receiverLit = Boolean(hitReceiver && (allTargetAnglesMet || allSettled));

    if (prevLit !== state.receiverLit && state.onOpticalStateChange) {
      try { state.onOpticalStateChange(state.receiverLit); } catch (_e) { /* ignore */ }
    }
  }

  // ---------------------------------------------------------------------------
  // 9. Update (animation + barrier)
  // ---------------------------------------------------------------------------
  function update(dt) {
    if (!state.initialized || !isFinite(dt) || dt <= 0) return;
    if (state.mirrors.length === 0) return;

    let anyMoving = false;
    state.mirrors.forEach((m) => {
      if (m.pulseTime > 0) m.pulseTime = Math.max(0, m.pulseTime - dt);
      const diff = m.totalAngleDeg - m.visualAngleDeg;
      if (Math.abs(diff) > 0.05) {
        const step = CFG.ANIM_SPEED_DEG_PER_SEC * dt;
        if (Math.abs(diff) <= step) {
          m.visualAngleDeg = m.totalAngleDeg;
        } else {
          m.visualAngleDeg += Math.sign(diff) * step;
        }
        anyMoving = true;
      }
    });

    const targetOpen = state.receiverLit ? 1 : 0;
    state.barrierOpenAnim += (targetOpen - state.barrierOpenAnim) * Math.min(1, dt * 10);

    if (anyMoving) {
      traceOpticalBeam();
    } else {
      // Keep receiverLit cleanly evaluated after settling
      traceOpticalBeam();
    }
  }

  // ---------------------------------------------------------------------------
  // 10. Status accessors
  // ---------------------------------------------------------------------------
  function isAligned() {
    if (state.mirrors.length === 0) return true;
    return state.mirrors.every((m) => m.aligned) && state.receiverLit;
  }

  function getAlignedCount() {
    return state.mirrors.filter((m) => m.aligned).length;
  }

  function allMirrorsAligned() {
    if (state.mirrors.length === 0) return true;
    return state.mirrors.every((m) => m.aligned);
  }

  function countAligned() {
    return getAlignedCount();
  }

  function isBarrierActive() {
    if (!state.barrier || state.mirrors.length === 0) return false;
    return !state.receiverLit;
  }

  function getActiveBarrier() {
    if (!isBarrierActive()) return null;
    if (!state.barrier) return null;
    return {
      x: state.barrier.x,
      topY: state.barrier.topY,
      bottomY: state.barrier.bottomY
    };
  }

  function getMirrors() { return state.mirrors; }
  function getBarrier() { return state.barrier; }
  function isReceiverLit() { return state.receiverLit; }

  // ---------------------------------------------------------------------------
  // 11. Rendering
  // ---------------------------------------------------------------------------
  function render(ctx, isGameplay, interactionState) {
    if (!state.initialized || state.mirrors.length === 0) return;

    const elapsed = interactionState && typeof interactionState.elapsed === "number"
      ? interactionState.elapsed : 0;

    if (state.emitter) renderEmitter(ctx, state.emitter);
    renderBeam(ctx, elapsed);
    if (state.receiver) renderReceiver(ctx, state.receiver, elapsed);
    if (state.barrier) renderBarrier(ctx, state.barrier, elapsed, isGameplay);

    state.mirrors.forEach((m) => {
      const hoveredSwitch = Boolean(
        interactionState &&
        interactionState.hoverTarget &&
        interactionState.hoverTarget.type === "switch" &&
        interactionState.hoverTarget.switchId === m.switchId
      );
      renderMirrorPanel(ctx, m, isGameplay, hoveredSwitch, elapsed);
    });
  }

  function renderEmitter(ctx, emitter) {
    ctx.save();
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.6;
    ctx.fillRect(emitter.x - 16, emitter.y - 9, 22, 18);
    ctx.strokeRect(emitter.x - 16, emitter.y - 9, 22, 18);

    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(emitter.x + 6, emitter.y, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(emitter.x - 5, emitter.y + 9);
    ctx.lineTo(emitter.x - 5, emitter.y + 92);
    ctx.stroke();

    ctx.font = "700 8.5px 'Consolas', monospace";
    ctx.fillStyle = "#7dd3fc";
    ctx.textAlign = "center";
    ctx.fillText("LASER", emitter.x - 5, emitter.y - 14);
    ctx.restore();
  }

  function renderBeam(ctx, elapsed) {
    if (state.beamSegments.length === 0) return;
    const beamColor = state.receiverLit ? "#10b981" : "#38bdf8";
    const glowColor = state.receiverLit
      ? "rgba(16, 185, 129, 0.32)"
      : "rgba(56, 189, 248, 0.28)";

    ctx.save();
    ctx.lineCap = "round";

    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 7;
    state.beamSegments.forEach((seg) => {
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
    });

    ctx.strokeStyle = beamColor;
    ctx.lineWidth = 2.2;
    state.beamSegments.forEach((seg) => {
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
    });

    const pulsePhase = (elapsed * 1.4) % 1;
    ctx.fillStyle = "#e0f2fe";
    state.beamSegments.forEach((seg) => {
      const px = seg.x1 + (seg.x2 - seg.x1) * pulsePhase;
      const py = seg.y1 + (seg.y2 - seg.y1) * pulsePhase;
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fill();

      if (seg.hitKind === "mirror" || seg.hitKind === "receiver") {
        ctx.fillStyle = state.receiverLit ? "#6ee7b7" : "#bae6fd";
        ctx.beginPath();
        ctx.arc(seg.x2, seg.y2, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();
  }

  function renderReceiver(ctx, recv, elapsed) {
    const color = state.receiverLit ? "#10b981" : "#f59e0b";
    ctx.save();
    ctx.fillStyle = "#0f1e30";
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(recv.x, recv.y, recv.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const pulse = 0.55 + 0.45 * Math.sin(elapsed * 5);
    ctx.fillStyle = state.receiverLit
      ? `rgba(16,185,129,${(0.45 + pulse * 0.45).toFixed(2)})`
      : "rgba(245,158,11,0.28)";
    ctx.beginPath();
    ctx.arc(recv.x, recv.y, recv.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();

    if (state.barrier) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(recv.x, recv.y + recv.radius);
      ctx.lineTo(recv.x, recv.y + 38);
      ctx.lineTo(state.barrier.x, recv.y + 38);
      ctx.lineTo(state.barrier.x, state.barrier.topY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const tag = state.receiverLit ? "SENSOR: ENERGIZED ✓" : "SENSOR: UNLIT";
    ctx.font = "700 9px 'Consolas', monospace";
    const tw = ctx.measureText(tag).width + 10;
    ctx.fillStyle = "rgba(10, 19, 31, 0.9)";
    roundRectPath(ctx, recv.x - tw * 0.5, recv.y + recv.radius + 6, tw, 15, 4);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = state.receiverLit ? "#a7f3d0" : "#fde68a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tag, recv.x, recv.y + recv.radius + 13.5);
    ctx.restore();
  }

  function renderBarrier(ctx, barrier, elapsed, isGameplay) {
    const open = state.barrierOpenAnim;
    const closedAmount = 1 - open;
    const color = state.receiverLit ? "#10b981" : "#ef4444";
    const bx = barrier.x;
    const topY = barrier.topY;
    const botY = barrier.bottomY;

    ctx.save();
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, bx - 10, topY - 12, 20, 12, 3);
    ctx.fill();
    ctx.stroke();

    if (closedAmount > 0.08) {
      const h = (botY - topY) * closedAmount;
      const flicker = 0.72 + 0.28 * Math.sin(elapsed * 14);
      ctx.strokeStyle = `rgba(239, 68, 68, ${(0.32 * closedAmount).toFixed(2)})`;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(bx, topY);
      ctx.lineTo(bx, topY + h);
      ctx.stroke();

      ctx.strokeStyle = `rgba(248, 113, 113, ${(flicker * closedAmount).toFixed(2)})`;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(bx, topY);
      ctx.lineTo(bx, topY + h);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (isGameplay) {
      const tag = state.receiverLit ? "BARRIER OPEN ✓" : "BARRIER LOCKED";
      ctx.font = "700 9px 'Consolas', monospace";
      const tw = ctx.measureText(tag).width + 10;
      ctx.fillStyle = "rgba(10, 19, 31, 0.9)";
      roundRectPath(ctx, bx - tw * 0.5, topY - 30, tw, 15, 4);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = state.receiverLit ? "#a7f3d0" : "#fecaca";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tag, bx, topY - 22.5);
    }
    ctx.restore();
  }

  function renderMirrorPanel(ctx, m, isGameplay, isHighlighted, elapsed) {
    const aligned = isMirrorPlaneAligned(m);
    const ringColor = aligned ? "#10b981" : m.isLit ? "#38bdf8" : "#f59e0b";

    ctx.save();
    ctx.strokeStyle = "rgba(100, 116, 139, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(m.x, m.y, CFG.BEZEL_RADIUS, 0, Math.PI * 2);
    ctx.stroke();

    for (let deg = 0; deg < 360; deg += 45) {
      const r = (deg * Math.PI) / 180;
      const isTargetTick = deg % 180 === m.targetAngleDeg % 180;
      const r1 = CFG.BEZEL_RADIUS - (isTargetTick ? 6 : 3);
      const r2 = CFG.BEZEL_RADIUS + (isTargetTick ? 4 : 1);
      ctx.strokeStyle = isTargetTick ? "#10b981" : "rgba(148, 163, 184, 0.45)";
      ctx.lineWidth = isTargetTick ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(m.x + Math.cos(r) * r1, m.y + Math.sin(r) * r1);
      ctx.lineTo(m.x + Math.cos(r) * r2, m.y + Math.sin(r) * r2);
      ctx.stroke();
    }

    if (isHighlighted || m.pulseTime > 0 || (isGameplay && aligned)) {
      ctx.strokeStyle = isHighlighted ? "#38bdf8" : ringColor;
      ctx.lineWidth = isHighlighted ? 2.4 : 1.5;
      ctx.globalAlpha = m.pulseTime > 0
        ? 0.5 + 0.5 * Math.sin(elapsed * 16)
        : 0.72;
      ctx.beginPath();
      ctx.arc(m.x, m.y, CFG.BEZEL_RADIUS + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate((m.visualAngleDeg * Math.PI) / 180);

    ctx.fillStyle = "#334155";
    roundRectPath(ctx, -m.halfLen, -5, m.halfLen * 2, 10, 4);
    ctx.fill();
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const glassGrad = ctx.createLinearGradient(-m.halfLen, -3, m.halfLen, 3);
    glassGrad.addColorStop(0, "#7dd3fc");
    glassGrad.addColorStop(0.5, "#f0f9ff");
    glassGrad.addColorStop(1, "#38bdf8");
    ctx.fillStyle = glassGrad;
    ctx.fillRect(-m.halfLen + 4, -2.5, m.halfLen * 2 - 8, 5);

    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    const angleText = `${m.id} · ${m.angleDeg}°${aligned ? " ✓" : ""}`;
    ctx.font = "700 9.5px 'Consolas', monospace";
    const tw = ctx.measureText(angleText).width + 10;
    const badgeY = m.y - CFG.BEZEL_RADIUS - 16;
    ctx.fillStyle = "rgba(10, 19, 31, 0.9)";
    roundRectPath(ctx, m.x - tw * 0.5, badgeY - 7.5, tw, 15, 4);
    ctx.fill();
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = aligned ? "#a7f3d0" : "#e0f2fe";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(angleText, m.x, badgeY);

    ctx.font = "600 8.5px 'Consolas', monospace";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(`[${m.switchId}]`, m.x, m.y + CFG.BEZEL_RADIUS + 11);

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
  // 12. Export — MirrorSystem (Phase 10/12), Mirrors (Phase 12 alias),
  //      MirrorPanels (Phase 13 alias)
  // ---------------------------------------------------------------------------
  const api = {
    attach,
    rebuild,
    reset,
    update,
    render,
    rotateBySwitch,
    rotateAll,
    findBySwitch,
    findById,
    isMirrorPlaneAligned,
    isAligned,
    getAlignedCount,
    allMirrorsAligned,
    countAligned,
    isBarrierActive,
    getActiveBarrier,
    getMirrors,
    getBarrier,
    isReceiverLit,
    CFG
  };

  /* Phase 13 aliases — consumers using `MirrorPanels` get the same live API. */
  const panelsApi = Object.assign({}, api, {
    getPanels: api.getMirrors,
    allAligned: api.allMirrorsAligned,
    alignedCount: api.getAlignedCount
  });

  globalScope.MirrorSystem = api;
  globalScope.Mirrors = api;
  globalScope.MirrorPanels = panelsApi;
})(window);