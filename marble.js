/**
 * marble.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 4 + 5 + 12 + 13 + 19
 *
 * Phase 19 fixes:
 *   - D7: hopClearanceTimer now a substep COUNT (frame-rate independent)
 *   - D8: swept vertical collision (prevents tunneling at low FPS)
 *   - G7: wind force uses dt directly (no * 60 framerate assumption)
 *   - L6: performance.now() hoisted out of substep loop
 *   - M1: prevY parameter now actually used by swept collision
 */

(function initializeRollingMarble(globalScope) {
  "use strict";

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
    FALL_KILL_Y: 900,
    HOP_CLEARANCE: 2.0,
    HOP_CLEARANCE_SUBSTEPS: 3   // Bug D7: substep count, not seconds
  });

  const SPAWN_POINTS = {
    "LVL-01": { x: 130, y: 500 },
    "LVL-02": { x: 120, y: 500 },
    "LVL-03": { x: 140, y: 500 },
    "LVL-04": { x: 120, y: 500 },
    "LVL-05": { x: 130, y: 500 }
  };

  const state = {
    x: 0, y: 0, vx: 0, vy: 0,
    radius: PHYSICS.MARBLE_RADIUS,
    angle: 0, rollDir: 1,
    grounded: false, onSurfaceId: null, surfaceKind: null,
    hopCooldown: 0,
    hopClearanceTimer: 0,   // Bug D7: integer substep count
    respawnTimer: 0, isDead: false,
    spawnX: 0, spawnY: 0,
    driveMode: false,
    autoRoll: false,
    capturedAtGoal: false,
    goalTargetX: null,
    checkpointsReached: new Set(),
    input: { left: false, right: false, hop: false, brake: false },
    inputSources: { left: {}, right: {}, hop: {}, brake: {} },
    getLevel: null, getColliders: null,
    getTerrainYAt: null, getBridgeYAt: null, getCatchNetYAt: null,
    getActiveBarrier: null, getWindForce: null, getWindForceAt: null,
    onLand: null, onFall: null, onHop: null,
    onCatchNetBounce: null, onRespawn: null,
    onCheckpoint: null, onGoal: null,
    initialized: false
  };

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
    state.x = spawnX;
    state.y = spawnY;
    state.onSurfaceId = null;
    const surface = sampleSupportSurface(spawnX);
    if (surface && typeof surface.y === "number" && surface.y < PHYSICS.FALL_KILL_Y) {
      spawnY = surface.y - state.radius;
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
    state.hopClearanceTimer = 0;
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

  function setDriveMode(enabled) { state.driveMode = Boolean(enabled); }
  function isDriveMode() { return state.driveMode; }

  function canStandOnCandidate(candidateY, candidateId) {
    if (typeof candidateY !== "number" || candidateY >= PHYSICS.FALL_KILL_Y) return false;
    // Bug D7: hopClearanceTimer is now a substep count
    if (state.hopClearanceTimer > 0) {
      return candidateY >= state.y + state.radius - PHYSICS.HOP_CLEARANCE;
    }
    if (candidateY >= state.y - state.radius * 0.5) return true;
    if (state.onSurfaceId === candidateId &&
        candidateY <= state.y + state.radius + PHYSICS.HOP_CLEARANCE) {
      return true;
    }
    return false;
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

  // Bug D8 + M1 fix: swept vertical collision using prevY
  function resolveVerticalCollision(prevY) {
    const surface = sampleSupportSurface(state.x);
    if (surface.y === null) {
      state.grounded = false; state.onSurfaceId = null; state.surfaceKind = null;
      return;
    }
    const marbleBottom = state.y + state.radius;
    const prevBottom = prevY + state.radius;
    const surfaceTop = surface.y;
    const crossed = prevBottom <= surfaceTop && marbleBottom >= surfaceTop;
    const withinBand = marbleBottom >= surfaceTop && state.y < surfaceTop + state.radius * 2;
    if (crossed || withinBand) {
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
      if (marbleBottom <= colTop || marbleTop >= colBottom) return;
      if (tower.passableBase) {
        const archTop = colBottom - (tower.archClearance || 64);
        if (marbleBottom <= archTop) return;
      }
      if (state.x + r > colLeft && state.x - r < colRight) {
        if (prevX <= colLeft) {
          state.x = colLeft - r;
          state.vx = Math.min(0, state.vx) * 0.3;
        } else if (prevX >= colRight) {
          state.x = colRight + r;
          state.vx = Math.max(0, state.vx) * 0.3;
        }
      }
    });
  }

  function hopOnce() {
    if (state.hopCooldown > 0 || !state.grounded) return;
    state.vy = -PHYSICS.HOP_IMPULSE;
    state.hopCooldown = PHYSICS.HOP_COOLDOWN;
    // Bug D7: set as integer substep count
    state.hopClearanceTimer = PHYSICS.HOP_CLEARANCE_SUBSTEPS;
    state.grounded = false;
    if (state.onHop) { try { state.onHop(); } catch (_e) {} }
  }

  function releaseLaunch(power) {
    const p = typeof power === "number" ? power : 1;
    state.vx = Math.max(state.vx, 220 * p);
    state.autoRoll = true;
  }

  function captureAtGoal() {
    state.capturedAtGoal = true;
  }

  // Bug D7 + L6 fix: hoist performance.now(), decrement timer per substep
  function update(dt) {
    if (!state.initialized) return;
    if (!isFinite(dt) || dt <= 0) return;

    const nowSec = performance.now() / 1000;
    const steps = Math.min(PHYSICS.MAX_SUBSTEPS, Math.max(1, Math.ceil(dt / PHYSICS.SUBSTEP)));
    const sub = dt / steps;
    for (let i = 0; i < steps; i += 1) {
      if (state.hopClearanceTimer > 0) state.hopClearanceTimer -= 1;
      stepPhysics(sub, nowSec);
    }

    if (state.grounded && Math.abs(state.vx) > 1) {
      state.angle += (state.vx / state.radius) * dt;
      if (Math.abs(state.vx) > 4) state.rollDir = state.vx >= 0 ? 1 : -1;
    }
    if (state.hopCooldown > 0) state.hopCooldown = Math.max(0, state.hopCooldown - dt);

    if (state.y > PHYSICS.FALL_KILL_Y) {
      state.isDead = true;
      if (state.onFall) { try { state.onFall(); } catch (_e) {} }
      reset();
    }
  }

  // Bug G7 + L6 fix: wind uses dt directly, timestamp passed in
  function stepPhysics(dt, nowSec) {
    let accel = 0;
    if (state.driveMode) {
      if (state.input.right) accel += PHYSICS.ROLL_ACCEL;
      if (state.input.left) accel -= PHYSICS.ROLL_ACCEL;
      if (state.input.brake && state.grounded) {
        state.vx *= Math.max(0, 1 - PHYSICS.BRAKE_DAMPING * dt);
      }
    } else if (state.input.right || state.input.left) {
      if (state.input.right) accel += PHYSICS.ROLL_ACCEL;
      if (state.input.left) accel -= PHYSICS.ROLL_ACCEL;
    }
    if (state.autoRoll && state.grounded) {
      if (Math.abs(state.vx) < PHYSICS.AUTO_ROLL_MIN_CRUISE) {
        accel += PHYSICS.ROLL_ACCEL * 0.35 * (state.vx >= 0 ? 1 : -1);
      }
    }

    state.vx += accel * dt;

    if (state.grounded) {
      const friction = state.autoRoll ? PHYSICS.AUTO_ROLL_FRICTION : PHYSICS.ROLL_FRICTION;
      state.vx *= Math.max(0, 1 - friction * dt);
    } else {
      state.vx *= Math.max(0, 1 - PHYSICS.AIR_DRAG * dt);
    }

    state.vx = Math.max(-PHYSICS.MAX_SPEED, Math.min(PHYSICS.MAX_SPEED, state.vx));

    if (!state.grounded) state.vy += PHYSICS.GRAVITY * dt;

    // Bug G7 fix: windX is px/s² acceleration; no * 60 framerate hack
    if (state.getWindForceAt) {
      const windX = state.getWindForceAt(state.x, nowSec);
      if (isFinite(windX) && windX !== 0) {
        state.vx += windX * dt;
      }
    }

    const prevX = state.x;
    const prevY = state.y;
    state.x += state.vx * dt;
    state.y += state.vy * dt;

    resolveHorizontalCollision(prevX);
    resolveVerticalCollision(prevY);   // Bug M1: prevY now used
  }

  function hasReachedCheckpoint(id) { return state.checkpointsReached.has(id); }
  function getCheckpointsReached() { return state.checkpointsReached; }
  function allCheckpointsReached(level) {
    const cps = (level && level.checkpoints) || [];
    return cps.length > 0 && cps.every((cp) => state.checkpointsReached.has(cp.id));
  }

  function getSnapshot() {
    return {
      x: state.x, y: state.y, vx: state.vx, vy: state.vy,
      radius: state.radius, angle: state.angle, rollDir: state.rollDir,
      grounded: state.grounded, onSurfaceId: state.onSurfaceId,
      surfaceKind: state.surfaceKind, isDead: state.isDead,
      autoRoll: state.autoRoll, driveMode: state.driveMode,
      capturedAtGoal: state.capturedAtGoal,
      checkpointsReached: state.checkpointsReached
    };
  }

  globalScope.Marble = {
    attach, update, reset,
    setInput, clearAllInputs, setDriveMode, isDriveMode,
    hopOnce, releaseLaunch, captureAtGoal,
    getSnapshot, getCheckpointsReached, allCheckpointsReached,
    hasReachedCheckpoint,
    PHYSICS
  };
})(window);