/**
 * marble.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 4 + 5 + 12
 *
 * Phase 4  : rolling marble physics (gravity, slope, friction, hop, auto-roll)
 * Phase 5  : live bridge geometry from level.bridges (AdjustableBridge sync)
 * Phase 12 : checkpoint detection, goal capture, wind-zone force, completion
 *
 * SINGLE IIFE. The duplicate Phase-4-only IIFE that used to overwrite this
 * module has been removed. All exports from both versions are preserved:
 *   hopOnce, releaseLaunch, captureAtGoal, clearAllInputs,
 *   setDriveMode, isDriveMode, getSnapshot,
 *   getCheckpointsReached, allCheckpointsReached, ...
 */

(function initializeRollingMarble(globalScope) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Physics constants
  // ---------------------------------------------------------------------------
  const PHYSICS = Object.freeze({
    GRAVITY: 1800,
    ROLL_ACCEL: 760,
    MAX_SPEED: 420,
    ROLL_FRICTION: 0.28,
    AUTO_ROLL_FRICTION: 0.12,
    AUTO_ROLL_MIN_CRUISE: 175,
    HOP_IMPULSE: 560,
    HOP_COOLDOWN: 0.22,
    BRAKE_DAMPING: 6.0,
    RESTITUTION: 0.18,
    SURFACE_FRICTION: 0.992,
    AIR_DRAG: 0.18,
    SUBSTEP: 1 / 240,
    MAX_SUBSTEPS: 8,
    MARBLE_RADIUS: 11,
    SETTLE_SPEED: 6,
    FALL_KILL_Y: 900
  });

  const SPAWN_POINTS = {
    "LVL-01": { x: 130, y: 500 },
    "LVL-02": { x: 120, y: 500 },
    "LVL-03": { x: 140, y: 500 },
    "LVL-04": { x: 120, y: 500 },
    "LVL-05": { x: 130, y: 500 }
  };

  // ---------------------------------------------------------------------------
  // 2. State
  // ---------------------------------------------------------------------------
  const state = {
    x: 0, y: 0, vx: 0, vy: 0,
    radius: PHYSICS.MARBLE_RADIUS,
    angle: 0, rollDir: 1,
    grounded: false, onSurfaceId: null, surfaceKind: null,
    hopCooldown: 0, respawnTimer: 0, isDead: false,
    spawnX: 0, spawnY: 0,
    driveMode: false,
    autoRoll: false,
    capturedAtGoal: false,
    goalTargetX: null,
    checkpointsReached: new Set(),
    input: { left: false, right: false, hop: false, brake: false },
    inputSources: { left: {}, right: {}, hop: {}, brake: {} },
    // Host hooks
    getLevel: null, getColliders: null,
    getTerrainYAt: null, getBridgeYAt: null, getCatchNetYAt: null,
    getActiveBarrier: null, getWindForce: null, getWindForceAt: null,
    onLand: null, onFall: null, onHop: null,
    onCatchNetBounce: null, onRespawn: null,
    onCheckpoint: null, onGoal: null,
    initialized: false
  };

  // ---------------------------------------------------------------------------
  // 3. Host wiring
  // ---------------------------------------------------------------------------
  function attach(host) {
    state.getLevel = host.getLevel;
    state.getColliders = host.getColliders;
    state.getTerrainYAt = host.getTerrainYAt;
    state.getBridgeYAt = host.getBridgeYAt;
    state.getCatchNetYAt = host.getCatchNetYAt || null;
    state.getActiveBarrier = host.getActiveBarrier || null;
    state.getWindForce = host.getWindForce || null;
    state.getWindForceAt = host.getWindForceAt || null;
    state.onLand = host.onLand || null;
    state.onFall = host.onFall || null;
    state.onHop = host.onHop || null;
    state.onCatchNetBounce = host.onCatchNetBounce || null;
    state.onRespawn = host.onRespawn || null;
    state.onCheckpoint = host.onCheckpoint || null;
    state.onGoal = host.onGoal || null;
    state.initialized = true;
    reset();
  }

  // ---------------------------------------------------------------------------
  // 4. Spawn / reset
  // ---------------------------------------------------------------------------
  function resolveSpawn() {
    const level = state.getLevel ? state.getLevel() : null;
    const code = level && level.code ? level.code : "LVL-01";
    const preset = SPAWN_POINTS[code] || SPAWN_POINTS["LVL-01"];
    let spawnX = preset.x;
    if (level && level.stations && level.stations.base) {
      spawnX = level.stations.base.x + level.stations.base.width * 0.5 + 16;
    }
    let spawnY = preset.y;
    if (state.getTerrainYAt) {
      const terrainY = state.getTerrainYAt(spawnX);
      if (typeof terrainY === "number" && terrainY < PHYSICS.FALL_KILL_Y) {
        spawnY = terrainY - state.radius;
      }
    }
    return { x: spawnX, y: spawnY };
  }

  function reset() {
    const spawn = resolveSpawn();
    state.x = spawn.x; state.y = spawn.y;
    state.spawnX = spawn.x; state.spawnY = spawn.y;
    state.vx = 0; state.vy = 0; state.angle = 0; state.rollDir = 1;
    state.grounded = true;
    state.onSurfaceId = "terrain-surface";
    state.surfaceKind = "terrain";
    state.hopCooldown = 0;
    state.respawnTimer = 0;
    state.isDead = false;
    state.autoRoll = false;
    state.capturedAtGoal = false;
    state.goalTargetX = null;
    state.checkpointsReached.clear();
    clearAllInputs();
  }

  function clearAllInputs() {
    ["left", "right", "hop", "brake"].forEach((act) => {
      state.input[act] = false;
      state.inputSources[act] = {};
    });
  }

  // ---------------------------------------------------------------------------
  // 5. Input
  // ---------------------------------------------------------------------------
  /**
   * setInput(action, pressed, source) — supports both call shapes:
   *   setInput("left", true, "key")
   *   setInput("left", "btn", true)     ← legacy order from Phase 12 script.js
   */
  function setInput(action, a, b) {
    if (!Object.prototype.hasOwnProperty.call(state.input, action)) return;
    let pressed, source;
    if (typeof a === "boolean") {
      pressed = a;
      source = typeof b === "string" ? b : "default";
    } else {
      source = typeof a === "string" ? a : "default";
      pressed = Boolean(b);
    }
    const map = state.inputSources[action];
    if (pressed) map[source] = true;
    else delete map[source];
    state.input[action] = Object.keys(map).length > 0;
  }

  // ---------------------------------------------------------------------------
  // 6. Surface sampling
  // ---------------------------------------------------------------------------
  function canStandOnCandidate(candidateY, candidateId) {
    if (typeof candidateY !== "number" || candidateY >= PHYSICS.FALL_KILL_Y) return false;
    return candidateY >= state.y - state.radius * 0.5 || state.onSurfaceId === candidateId;
  }

  function sampleSupportSurface(x) {
    let bestY = null, bestId = null, bestKind = null;
    const level = state.getLevel ? state.getLevel() : null;
    if (!level) return { y: null, id: null, kind: null };

    if (state.getTerrainYAt) {
      const terrainY = state.getTerrainYAt(x);
      if (canStandOnCandidate(terrainY, "terrain-surface")) {
        bestY = terrainY; bestId = "terrain-surface"; bestKind = "terrain";
      }
    }

    // Bridge decks — live geometry from AdjustableBridge.applyToLevelBridges()
    (level.bridges || []).forEach((bridge) => {
      if (x < bridge.x1 - 2 || x > bridge.x2 + 2) return;
      if (!state.getBridgeYAt) return;
      const deckY = state.getBridgeYAt(bridge, x);
      if (canStandOnCandidate(deckY, bridge.id)) {
        if (bestY === null || deckY < bestY - 0.5) {
          bestY = deckY; bestId = bridge.id; bestKind = "bridge";
        }
      }
    });

    (level.platforms || []).forEach((plat) => {
      const left = plat.currentX - plat.width * 0.5;
      const right = plat.currentX + plat.width * 0.5;
      if (x < left - 1 || x > right + 1) return;
      const topY = plat.currentY;
      if (canStandOnCandidate(topY, plat.id)) {
        if (bestY === null || topY < bestY - 0.5) {
          bestY = topY; bestId = plat.id; bestKind = "platform";
        }
      }
    });

    if (level.stations) {
      [level.stations.base, level.stations.summit].forEach((station) => {
        const left = station.x - station.width * 0.5;
        const right = station.x + station.width * 0.5;
        if (x < left || x > right) return;
        const roofY = station.groundY - station.height;
        const sid = "station-" + (station === level.stations.base ? "base" : "summit");
        if (canStandOnCandidate(roofY, sid)) {
          if (bestY === null || roofY < bestY - 0.5) {
            bestY = roofY; bestId = sid; bestKind = "station";
          }
        }
      });
    }

    if (state.getCatchNetYAt) {
      const netY = state.getCatchNetYAt(x);
      if (canStandOnCandidate(netY, "catch-net")) {
        if (bestY === null || netY < bestY - 0.5) {
          bestY = netY; bestId = "catch-net"; bestKind = "catch-net";
        }
      }
    }
    return { y: bestY, id: bestId, kind: bestKind };
  }

  function resolveVerticalCollision(prevY) {
    const surface = sampleSupportSurface(state.x);
    if (surface.y === null) {
      state.grounded = false; state.onSurfaceId = null; state.surfaceKind = null;
      return;
    }
    const marbleBottom = state.y + state.radius;
    const surfaceTop = surface.y;
    if (marbleBottom >= surfaceTop && state.y < surfaceTop + state.radius * 2) {
      state.y = surfaceTop - state.radius;
      if (surface.kind === "catch-net" && state.vy > 40) {
        state.vy = -Math.max(260, Math.min(480, state.vy * 0.72));
        state.grounded = false;
        state.onSurfaceId = null;
        state.surfaceKind = null;
        if (state.onCatchNetBounce) { try { state.onCatchNetBounce(); } catch (_e) {} }
        return;
      }
      if (state.vy > 0) {
        const bounce = -state.vy * PHYSICS.RESTITUTION;
        state.vy = Math.abs(bounce) < PHYSICS.SETTLE_SPEED ? 0 : bounce;
      } else {
        state.vy = 0;
      }
      const wasAirborne = !state.grounded;
      state.grounded = true;
      state.onSurfaceId = surface.id;
      state.surfaceKind = surface.kind;
      if (wasAirborne && state.onLand) {
        try { state.onLand(surface.kind, surface.id); } catch (_e) {}
      }
      return;
    }
    state.grounded = false; state.onSurfaceId = null; state.surfaceKind = null;
  }

  function resolveHorizontalCollision(prevX) {
    const level = state.getLevel ? state.getLevel() : null;
    if (!level) return;
    const r = state.radius;
    (level.towers || []).forEach((tower) => {
      const colLeft = tower.x - 22;
      const colRight = tower.x + 22;
      const colTop = tower.groundY - tower.height;
      const colBottom = tower.groundY;
      const marbleBottom = state.y + r;
      const marbleTop = state.y - r;
      if (marbleBottom <= colTop + 2 || marbleTop >= colBottom) return;
      if (tower.passableBase && marbleTop >= colBottom - (tower.archClearance || 48)) return;
      if (state.x + r > colLeft && state.x - r < colRight) {
        const goingRight = state.vx > 0 || state.x >= (colLeft + colRight) * 0.5;
        state.x = goingRight ? colRight + r + 0.5 : colLeft - r - 0.5;
        state.vx *= -0.25;
      }
    });
    const minX = r + 2;
    const maxX = 1280 - r - 2;
    if (state.x < minX) { state.x = minX; if (state.vx < 0) state.vx *= -0.25; }
    else if (state.x > maxX) { state.x = maxX; if (state.vx > 0) state.vx *= -0.25; }
  }

  // ---------------------------------------------------------------------------
  // 7. Hazard / fall / barrier / checkpoints / goal
  // ---------------------------------------------------------------------------
  function checkFall() {
    if (state.isDead) return;
    const wind = state.getWindForce ? state.getWindForce() : null;
    const isStrongHeadwind = Boolean(wind && wind.enabled && !wind.isSafeWindow && wind.accelX < -120);
    if (state.y - state.radius > PHYSICS.FALL_KILL_Y) {
      triggerFall(isStrongHeadwind ? "wind" : "fall",
        isStrongHeadwind ? "Crosswind gale pushed marble out of bounds!" : "Fell out of bounds");
      return;
    }
    if (state.getActiveBarrier) {
      const bar = state.getActiveBarrier();
      if (bar &&
          state.x + state.radius >= bar.x - 6 &&
          state.x - state.radius <= bar.x + 6 &&
          state.y + state.radius > bar.topY &&
          state.y - state.radius < bar.bottomY) {
        triggerFall("barrier", "Optical Barrier Locked — align mirrors MP1–MP3!");
        return;
      }
    }
    const level = state.getLevel ? state.getLevel() : null;
    if (level && Array.isArray(level.hazards)) {
      for (let i = 0; i < level.hazards.length; i += 1) {
        const hz = level.hazards[i];
        if (state.x >= hz.x1 && state.x <= hz.x2 && state.y + state.radius >= hz.killY) {
          triggerFall(isStrongHeadwind ? "wind" : "hazard", hz.label || "Hazard");
          return;
        }
      }
    }
  }

  function triggerFall(reason, detail) {
    if (state.isDead) return;
    state.isDead = true;
    state.autoRoll = false;
    state.respawnTimer = 0.9;
    state.vx = 0; state.vy = 0;
    state.grounded = false;
    state.onSurfaceId = null;
    state.surfaceKind = null;
    if (state.onFall) { try { state.onFall(reason || "fall", detail || ""); } catch (_e) {} }
  }

  function checkCheckpoints() {
    const level = state.getLevel ? state.getLevel() : null;
    if (!level || !Array.isArray(level.checkpoints)) return;
    level.checkpoints.forEach((cp) => {
      if (state.checkpointsReached.has(cp.id)) return;
      if (Math.hypot(state.x - cp.x, state.y - cp.y) <= 30) {
        state.checkpointsReached.add(cp.id);
        if (state.onCheckpoint) {
          try { state.onCheckpoint(cp.id, cp.label); } catch (_e) {}
        }
      }
    });
  }

  function checkGoal() {
    const level = state.getLevel ? state.getLevel() : null;
    if (!level || !level.completion) return;
    const c = level.completion;
    if (typeof c.goalX === "number" &&
        Math.abs(state.x - c.goalX) <= 40 &&
        Math.abs(state.y - c.goalY) <= 80) {
      if (!state.capturedAtGoal) {
        state.capturedAtGoal = true;
        state.goalTargetX = c.goalX;
        if (state.onGoal) { try { state.onGoal(); } catch (_e) {} }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 8. Slope + physics step
  // ---------------------------------------------------------------------------
  function sampleActiveSlopeAngle() {
    if (!state.grounded) return 0;
    if (state.surfaceKind === "terrain" && state.getTerrainYAt) {
      const yL = state.getTerrainYAt(state.x - 2);
      const yR = state.getTerrainYAt(state.x + 2);
      return Math.atan2(yR - yL, 4);
    }
    if (state.surfaceKind === "bridge" && state.getBridgeYAt && state.getLevel) {
      const level = state.getLevel();
      const b = level && Array.isArray(level.bridges)
        ? level.bridges.find((item) => item.id === state.onSurfaceId)
        : null;
      if (b) {
        const lx = Math.max(b.x1, state.x - 2);
        const rx = Math.min(b.x2, state.x + 2);
        const dx = Math.max(0.5, rx - lx);
        const yL = state.getBridgeYAt(b, lx);
        const yR = state.getBridgeYAt(b, rx);
        if (typeof yL === "number" && typeof yR === "number") {
          return Math.atan2(yR - yL, dx);
        }
      }
    }
    return 0;
  }

  function stepPhysics(h) {
    const prevX = state.x;

    if (state.capturedAtGoal) {
      // Spring-damper settle at goal
      state.autoRoll = false;
      if (typeof state.goalTargetX === "number") {
        const errX = state.goalTargetX - state.x;
        state.vx += errX * 12 * h;
      }
      state.vx *= Math.exp(-8.5 * h);
      if (Math.abs(state.vx) < 3) state.vx = 0;
    } else {
      let ax = 0;
      if (state.input.left) { ax -= PHYSICS.ROLL_ACCEL; state.autoRoll = false; }
      if (state.input.right) ax += PHYSICS.ROLL_ACCEL;
      if (state.input.brake) state.autoRoll = false;
      state.vx += ax * h;

      // Wind (only when marble is actually moving / airborne, so resting marble
      // at the base station isn't blown off before release)
      const wind = state.getWindForce ? state.getWindForce() : null;
      const windActiveOnMarble = Boolean(
        wind && wind.enabled && Math.abs(wind.accelX) > 0.1 &&
        (state.autoRoll || state.input.left || state.input.right ||
         !state.grounded || Math.abs(state.vx) > 2)
      );
      if (windActiveOnMarble) {
        let accelX = wind.accelX;
        if (state.getWindForceAt) {
          accelX = state.getWindForceAt(state.x);
        }
        const airScale = state.grounded ? 0.92 : 1.35;
        state.vx += accelX * airScale * h;
      }

      if (state.grounded) {
        const slopeAngle = sampleActiveSlopeAngle();
        state.vx += PHYSICS.GRAVITY * Math.sin(slopeAngle) * h;

        const frictionRate = state.autoRoll ? PHYSICS.AUTO_ROLL_FRICTION : PHYSICS.ROLL_FRICTION;
        const surfaceRetention = Math.pow(PHYSICS.SURFACE_FRICTION, h * 60);
        const decay = Math.exp(-frictionRate * h);
        state.vx *= surfaceRetention * decay;

        const suppressCruiseForGale = Boolean(
          wind && wind.enabled && !wind.isSafeWindow && wind.accelX < -90
        );
        if (state.autoRoll && !suppressCruiseForGale &&
            !state.input.left && !state.input.brake &&
            state.vx > 0 && state.vx < PHYSICS.AUTO_ROLL_MIN_CRUISE) {
          state.vx += (PHYSICS.AUTO_ROLL_MIN_CRUISE - state.vx) * Math.min(1, 2.2 * h);
        }
        if (state.input.brake) state.vx *= Math.exp(-PHYSICS.BRAKE_DAMPING * h);
        if (Math.abs(state.vx) < PHYSICS.SETTLE_SPEED &&
            ax === 0 && !windActiveOnMarble && !state.autoRoll &&
            !state.input.brake && Math.abs(slopeAngle) < 0.02) {
          state.vx = 0;
        }
      } else {
        state.vx *= Math.exp(-PHYSICS.AIR_DRAG * h);
      }
    }

    if (state.vx > PHYSICS.MAX_SPEED) state.vx = PHYSICS.MAX_SPEED;
    if (state.vx < -PHYSICS.MAX_SPEED) state.vx = -PHYSICS.MAX_SPEED;

    state.vy += PHYSICS.GRAVITY * h;
    state.x += state.vx * h;
    state.y += state.vy * h;

    resolveHorizontalCollision(prevX);
    resolveVerticalCollision(state.y);

    const dx = state.x - prevX;
    if (Math.abs(dx) > 0.001) {
      state.angle += dx / state.radius;
      state.rollDir = dx >= 0 ? 1 : -1;
    }
    if (state.angle > Math.PI * 200 || state.angle < -Math.PI * 200) {
      state.angle = state.angle % (Math.PI * 2);
    }

    checkFall();
    checkCheckpoints();
    checkGoal();
  }

  // ---------------------------------------------------------------------------
  // 9. Update
  // ---------------------------------------------------------------------------
  function update(dt) {
    if (!state.initialized) return;
    if (!isFinite(dt) || dt <= 0) return;

    if (state.hopCooldown > 0) state.hopCooldown = Math.max(0, state.hopCooldown - dt);

    if (state.isDead) {
      state.respawnTimer -= dt;
      if (state.respawnTimer <= 0) {
        state.isDead = false;
        reset();
        if (state.onRespawn) { try { state.onRespawn(); } catch (_e) {} }
      }
      return;
    }

    const steps = Math.min(PHYSICS.MAX_SUBSTEPS, Math.max(1, Math.ceil(dt / PHYSICS.SUBSTEP)));
    const h = dt / steps;
    for (let i = 0; i < steps; i += 1) {
      stepPhysics(h);
      if (state.isDead) break;
    }
  }

  // ---------------------------------------------------------------------------
  // 10. Programmatic actions (exported)
  // ---------------------------------------------------------------------------
  function hopOnce() {
    if (state.isDead || !state.grounded || state.hopCooldown > 0) return;
    state.vy = -PHYSICS.HOP_IMPULSE;
    state.grounded = false;
    state.onSurfaceId = null;
    state.surfaceKind = null;
    state.hopCooldown = PHYSICS.HOP_COOLDOWN;
    if (state.onHop) { try { state.onHop(); } catch (_e) {} }
  }

  function releaseLaunch() {
    if (state.isDead) reset();
    state.capturedAtGoal = false;
    state.goalTargetX = null;
    state.autoRoll = true;
    state.vx = Math.max(state.vx, 210);
  }

  function captureAtGoal(targetX) {
    state.capturedAtGoal = true;
    state.autoRoll = false;
    state.goalTargetX = typeof targetX === "number" ? targetX : state.x;
  }

  function setDriveMode(enabled) { state.driveMode = Boolean(enabled); }
  function isDriveMode() { return state.driveMode; }

  function getSnapshot() {
    return {
      x: state.x, y: state.y, vx: state.vx, vy: state.vy,
      speed: Math.hypot(state.vx, state.vy),
      grounded: state.grounded,
      surfaceKind: state.surfaceKind,
      surfaceId: state.onSurfaceId,
      isDead: state.isDead,
      radius: state.radius,
      driveMode: state.driveMode,
      spawnX: state.spawnX, spawnY: state.spawnY
    };
  }

  function getCheckpointsReached() {
    return Array.from(state.checkpointsReached);
  }

  function allCheckpointsReached(level) {
    if (!level || !Array.isArray(level.checkpoints)) return true;
    return level.checkpoints.every((cp) => state.checkpointsReached.has(cp.id));
  }

  // ---------------------------------------------------------------------------
  // 11. Render (polished marble + wind streaks + shadow)
  // ---------------------------------------------------------------------------
  function render(ctx) {
    if (!state.initialized) return;

    if (state.isDead) {
      const alpha = Math.max(0, state.respawnTimer / 0.9);
      ctx.save();
      ctx.globalAlpha = alpha * 0.6;
    }

    const r = state.radius, cx = state.x, cy = state.y;

    if (state.grounded && !state.isDead) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = "#0b1220";
      ctx.beginPath();
      ctx.ellipse(cx, cy + r + 1.5, r * 0.95, r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const wind = state.getWindForce ? state.getWindForce() : null;
    if (wind && wind.enabled && wind.speedMs >= 5.5 && !state.isDead) {
      ctx.save();
      ctx.strokeStyle = wind.isSafeWindow
        ? "rgba(110, 231, 183, 0.55)"
        : "rgba(248, 113, 113, 0.72)";
      ctx.lineWidth = 1.6;
      const wd = wind.direction || 1;
      for (let i = -1; i <= 1; i += 1) {
        const wy = cy + i * 7;
        ctx.beginPath();
        ctx.moveTo(cx - wd * (r + 3), wy);
        ctx.lineTo(cx - wd * (r + 18 + Math.min(12, wind.speedMs)), wy);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.angle);

    const bodyGrad = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    bodyGrad.addColorStop(0, "#e8f4ff");
    bodyGrad.addColorStop(0.35, "#9fd0f2");
    bodyGrad.addColorStop(0.7, "#3b8fc4");
    bodyGrad.addColorStop(1, "#1a4f70");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = "rgba(15, 40, 60, 0.55)";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-r * 0.85, 0); ctx.lineTo(r * 0.85, 0); ctx.stroke();

    ctx.strokeStyle = "rgba(15, 40, 60, 0.35)";
    ctx.beginPath(); ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2); ctx.stroke();

    const spec = ctx.createRadialGradient(-r * 0.4, -r * 0.5, r * 0.05, -r * 0.3, -r * 0.4, r * 0.75);
    spec.addColorStop(0, "rgba(255,255,255,0.95)");
    spec.addColorStop(0.5, "rgba(255,255,255,0.25)");
    spec.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = spec;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = "rgba(10, 30, 50, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2); ctx.stroke();

    ctx.restore();

    if (state.isDead) ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 12. Export
  // ---------------------------------------------------------------------------
  globalScope.RollingMarble = {
    attach, reset, update, render,
    hopOnce, releaseLaunch, captureAtGoal,
    setInput, clearAllInputs,
    setDriveMode, isDriveMode, getSnapshot,
    getCheckpointsReached, allCheckpointsReached,
    getState() { return state; },
    PHYSICS
  };
})(window);