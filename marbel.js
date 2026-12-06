/**
 * marble.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 4: Rolling Marble Physics
 *
 * A self-contained 2D rolling marble physics module that integrates with
 * the existing engine via the global `RollingMarble` namespace.
 *
 * Features:
 *  1. Realistic marble sprite rendering with metallic sheen, highlight & shadow
 *  2. Gravity, velocity, acceleration integration (semi-implicit Euler)
 *  3. Rolling friction, air drag & momentum preservation
 *  4. Keyboard-assisted movement (roll left/right, hop, brake)
 *  5. Continuous collision detection against bridges, platforms & terrain
 *  6. Solid-object penetration prevention with position correction
 *  7. Bridge-fall detection (marble dropping between deck gaps or off edges)
 *  8. Reset-to-spawn functionality per level
 *  9. Rotation-based rolling animation proportional to travel distance
 * 10. Works across all five levels via level-specific spawn points
 */

(function initializeRollingMarble(globalScope) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Physics Constants
  // ---------------------------------------------------------------------------
  const PHYSICS = Object.freeze({
    GRAVITY: 1800,            // px/s^2 downward
    ROLL_ACCEL: 760,          // px/s^2 horizontal drive while keys held
    MAX_SPEED: 420,           // px/s horizontal speed cap
    ROLL_FRICTION: 1.8,       // deceleration multiplier per second (momentum)
    AIR_DRAG: 0.18,           // subtle air resistance per second
    HOP_IMPULSE: 560,         // px/s upward velocity from a hop
    HOP_COOLDOWN: 0.22,       // seconds between hops
    BRAKE_DAMPING: 6.0,       // extra damping when brake key held
    RESTITUTION: 0.18,        // bounciness on landing
    SURFACE_FRICTION: 0.86,   // velocity retention on grounded roll
    SUBSTEP: 1 / 240,         // fixed physics substep for stable CCD
    MAX_SUBSTEPS: 8,
    MARBLE_RADIUS: 11,
    SETTLE_SPEED: 6,          // speed below which marble is considered at rest
    FALL_KILL_Y: 900          // y threshold triggering "fell from bridge"
  });

  // Per-level spawn points (x, y) — sensible defaults on the base station.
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
    // World-space marble state
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: PHYSICS.MARBLE_RADIUS,
    angle: 0,          // visual rotation (radians)
    rollDir: 1,        // +1 right, -1 left
    grounded: false,
    onSurfaceId: null, // collider id the marble rests on
    surfaceKind: null, // 'terrain' | 'bridge' | 'platform' | 'station' | 'tower'
    hopCooldown: 0,
    respawnTimer: 0,
    isDead: false,

    // Spawn bookkeeping
    spawnX: 0,
    spawnY: 0,

    // Control mode: WASD drives marble when true, otherwise towers
    driveMode: false,

    // Input flags set by the host engine
    input: {
      left: false,
      right: false,
      hop: false,
      brake: false
    },

    // Host hooks
    getLevel: null,
    getColliders: null,
    getTerrainYAt: null,
    getBridgeYAt: null,
    onLand: null,
    onFall: null,
    onHop: null,

    initialized: false
  };

  // Scratch vectors to avoid GC churn in hot loop
  const _sample = { x: 0, y: 0 };

  // ---------------------------------------------------------------------------
  // 3. Host Wiring
  // ---------------------------------------------------------------------------
  /**
   * Attach the marble module to the host engine. Must be called once after
   * the engine has initialized its state.
   */
  function attach(host) {
    state.getLevel = host.getLevel;
    state.getColliders = host.getColliders;
    state.getTerrainYAt = host.getTerrainYAt;
    state.getBridgeYAt = host.getBridgeYAt;
    state.onLand = host.onLand || null;
    state.onFall = host.onFall || null;
    state.onHop = host.onHop || null;
    state.initialized = true;
    reset();
  }

  /**
   * Resolve the spawn point for the currently active level.
   */
  function resolveSpawn() {
    const level = state.getLevel ? state.getLevel() : null;
    const code = level && level.code ? level.code : "LVL-01";
    const preset = SPAWN_POINTS[code] || SPAWN_POINTS["LVL-01"];
    // Prefer a safe terrain surface at the spawn x
    let spawnY = preset.y;
    if (state.getTerrainYAt) {
      const terrainY = state.getTerrainYAt(preset.x);
      if (typeof terrainY === "number" && terrainY < PHYSICS.FALL_KILL_Y) {
        spawnY = terrainY - state.radius - 2;
      }
    }
    return { x: preset.x, y: spawnY };
  }

  /**
   * Reset the marble to its level spawn point, clearing all physics state.
   */
  function reset() {
    const spawn = resolveSpawn();
    state.x = spawn.x;
    state.y = spawn.y;
    state.spawnX = spawn.x;
    state.spawnY = spawn.y;
    state.vx = 0;
    state.vy = 0;
    state.angle = 0;
    state.rollDir = 1;
    state.grounded = false;
    state.onSurfaceId = null;
    state.surfaceKind = null;
    state.hopCooldown = 0;
    state.respawnTimer = 0;
    state.isDead = false;
    state.input.left = false;
    state.input.right = false;
    state.input.hop = false;
    state.input.brake = false;
  }

  // ---------------------------------------------------------------------------
  // 4. Surface Sampling — find highest support surface under the marble
  // ---------------------------------------------------------------------------
  /**
   * Returns the top surface Y at world x for the marble, considering terrain,
   * bridge decks, suspended platforms, and station roofs. Returns null if
   * nothing solid is below.
   */
  function sampleSupportSurface(x) {
    let bestY = null;
    let bestId = null;
    let bestKind = null;

    const level = state.getLevel ? state.getLevel() : null;
    if (!level) {
      return { y: null, id: null, kind: null };
    }

    // Terrain (always present)
    if (state.getTerrainYAt) {
      const terrainY = state.getTerrainYAt(x);
      if (typeof terrainY === "number" && terrainY < PHYSICS.FALL_KILL_Y) {
        bestY = terrainY;
        bestId = "terrain-surface";
        bestKind = "terrain";
      }
    }

    // Bridges — the deck is a parabolic curve between endpoints
    (level.bridges || []).forEach((bridge) => {
      if (x < bridge.x1 - 2 || x > bridge.x2 + 2) {
        return;
      }
      if (!state.getBridgeYAt) {
        return;
      }
      const deckY = state.getBridgeYAt(bridge, x);
      if (typeof deckY !== "number" || deckY === null) {
        return;
      }
      // Only consider deck if marble is above or near it
      if (deckY < PHYSICS.FALL_KILL_Y) {
        // Prefer the higher (smaller y) surface when overlapping terrain
        if (bestY === null || deckY < bestY - 0.5) {
          bestY = deckY;
          bestId = bridge.id;
          bestKind = "bridge";
        }
      }
    });

    // Suspended platforms
    (level.platforms || []).forEach((plat) => {
      const left = plat.currentX - plat.width * 0.5;
      const right = plat.currentX + plat.width * 0.5;
      if (x < left - 1 || x > right + 1) {
        return;
      }
      const topY = plat.currentY;
      if (topY < PHYSICS.FALL_KILL_Y) {
        if (bestY === null || topY < bestY - 0.5) {
          bestY = topY;
          bestId = plat.id;
          bestKind = "platform";
        }
      }
    });

    // Stations (flat rooftop)
    if (level.stations) {
      [level.stations.base, level.stations.summit].forEach((station) => {
        const left = station.x - station.width * 0.5;
        const right = station.x + station.width * 0.5;
        if (x < left || x > right) {
          return;
        }
        const roofY = station.groundY - station.height;
        if (roofY < PHYSICS.FALL_KILL_Y) {
          if (bestY === null || roofY < bestY - 0.5) {
            bestY = roofY;
            bestId = "station-" + (station === level.stations.base ? "base" : "summit");
            bestKind = "station";
          }
        }
      });
    }

    return { y: bestY, id: bestId, kind: bestKind };
  }

  // ---------------------------------------------------------------------------
  // 5. Vertical Collision — resolve marble resting/penetrating a surface
  // ---------------------------------------------------------------------------
  /**
   * After integrating position, determine if the marble penetrates any solid
   * surface and push it back out. Handles bridge decks and platform tops as
   * one-way (landing) surfaces and terrain as a solid floor.
   */
  function resolveVerticalCollision(prevY) {
    const surface = sampleSupportSurface(state.x);
    if (surface.y === null) {
      // No support below — marble is airborne/falling
      state.grounded = false;
      state.onSurfaceId = null;
      state.surfaceKind = null;
      return;
    }

    const marbleBottom = state.y + state.radius;
    const surfaceTop = surface.y;

    // Landing / penetration check: marble bottom crossed the surface top
    if (marbleBottom >= surfaceTop && state.y < surfaceTop + state.radius * 2) {
      // Push marble out so its bottom sits exactly on the surface
      state.y = surfaceTop - state.radius;

      if (state.vy > 0) {
        // Bounce with restitution, then settle
        const bounce = -state.vy * PHYSICS.RESTITUTION;
        if (Math.abs(bounce) < PHYSICS.SETTLE_SPEED) {
          state.vy = 0;
        } else {
          state.vy = bounce;
        }
      } else {
        state.vy = 0;
      }

      const wasAirborne = !state.grounded;
      state.grounded = true;
      state.onSurfaceId = surface.id;
      state.surfaceKind = surface.kind;

      if (wasAirborne && state.onLand) {
        try {
          state.onLand(surface.kind, surface.id);
        } catch (_e) {
          /* ignore host callback errors */
        }
      }
      return;
    }

    // Not touching support (either above it or falling through a gap)
    state.grounded = false;
    state.onSurfaceId = null;
    state.surfaceKind = null;
  }

  // ---------------------------------------------------------------------------
  // 6. Horizontal Collision — prevent passing through solid tower/pylon bases
  // ---------------------------------------------------------------------------
  /**
   * Sweep the marble against tower structures so it cannot pass through the
   * supporting pylon. Uses axis-aligned resolution against tower bases only;
   * bridges/platforms are one-way deck surfaces handled vertically.
   */
  function resolveHorizontalCollision(prevX) {
    const level = state.getLevel ? state.getLevel() : null;
    if (!level) {
      return;
    }
    const r = state.radius;

    // Tower bases (only the solid lower column, not the sheave saddle overhead)
    (level.towers || []).forEach((tower) => {
      const colLeft = tower.x - 22;
      const colRight = tower.x + 22;
      const colTop = tower.groundY - tower.height;
      const colBottom = tower.groundY;

      // Only collide if marble is within the column's vertical extent
      const marbleBottom = state.y + r;
      const marbleTop = state.y - r;
      if (marbleBottom <= colTop + 2 || marbleTop >= colBottom) {
        return;
      }

      // Overlap test
      if (state.x + r > colLeft && state.x - r < colRight) {
        // Decide push-out side based on previous x
        const goingRight = state.vx > 0 || state.x >= (colLeft + colRight) * 0.5;
        if (goingRight) {
          state.x = colRight + r + 0.5;
        } else {
          state.x = colLeft - r - 0.5;
        }
        state.vx *= -0.25;
      }
    });

    // Clamp to world bounds
    const minX = r + 2;
    const maxX = 1280 - r - 2;
    if (state.x < minX) {
      state.x = minX;
      if (state.vx < 0) state.vx *= -0.25;
    } else if (state.x > maxX) {
      state.x = maxX;
      if (state.vx > 0) state.vx *= -0.25;
    }
  }

  // ---------------------------------------------------------------------------
  // 7. Fall Detection
  // ---------------------------------------------------------------------------
  function checkFall() {
    if (state.isDead) {
      return;
    }
    // Fell below kill plane OR off world bottom
    if (state.y - state.radius > PHYSICS.FALL_KILL_Y) {
      triggerFall();
    }
  }

  function triggerFall() {
    if (state.isDead) {
      return;
    }
    state.isDead = true;
    state.respawnTimer = 0.9; // brief pause before auto-respawn
    state.vx = 0;
    state.vy = 0;
    state.grounded = false;
    state.onSurfaceId = null;
    state.surfaceKind = null;
    if (state.onFall) {
      try {
        state.onFall();
      } catch (_e) {
        /* ignore */
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 8. Integration Step
  // ---------------------------------------------------------------------------
  /**
   * Advance marble physics by dt seconds using fixed substeps for stability.
   * @param {number} dt
   */
  function update(dt) {
    if (!state.initialized) {
      return;
    }
    if (!isFinite(dt) || dt <= 0) {
      return;
    }

    // Cooldown timers run in wall-clock dt regardless of substeps
    if (state.hopCooldown > 0) {
      state.hopCooldown = Math.max(0, state.hopCooldown - dt);
    }

    // If dead, count down respawn
    if (state.isDead) {
      state.respawnTimer -= dt;
      if (state.respawnTimer <= 0) {
        reset();
      }
      return;
    }

    // Determine number of substeps
    const steps = Math.min(PHYSICS.MAX_SUBSTEPS, Math.max(1, Math.ceil(dt / PHYSICS.SUBSTEP)));
    const h = dt / steps;

    for (let i = 0; i < steps; i += 1) {
      stepPhysics(h);
      if (state.isDead) {
        break;
      }
    }
  }

  function stepPhysics(h) {
    const prevX = state.x;
    const prevY = state.y;

    // --- Horizontal drive ---
    let ax = 0;
    if (state.input.left) {
      ax -= PHYSICS.ROLL_ACCEL;
    }
    if (state.input.right) {
      ax += PHYSICS.ROLL_ACCEL;
    }

    // Apply drive acceleration
    state.vx += ax * h;

    // Ground vs air friction
    if (state.grounded) {
      // Rolling friction (proportional to speed) + brake damping
      const surfaceRetention = Math.pow(PHYSICS.SURFACE_FRICTION, h * 60);
      // Momentum retention: slow decay toward zero
      const decay = Math.exp(-PHYSICS.ROLL_FRICTION * h);
      state.vx *= surfaceRetention * decay;

      if (state.input.brake) {
        const brakeDecay = Math.exp(-PHYSICS.BRAKE_DAMPING * h);
        state.vx *= brakeDecay;
      }

      // Settle at rest
      if (Math.abs(state.vx) < PHYSICS.SETTLE_SPEED && ax === 0 && !state.input.brake) {
        state.vx = 0;
      }
    } else {
      // Air drag
      const airDecay = Math.exp(-PHYSICS.AIR_DRAG * h);
      state.vx *= airDecay;
    }

    // Clamp horizontal speed
    if (state.vx > PHYSICS.MAX_SPEED) state.vx = PHYSICS.MAX_SPEED;
    if (state.vx < -PHYSICS.MAX_SPEED) state.vx = -PHYSICS.MAX_SPEED;

    // --- Vertical gravity ---
    state.vy += PHYSICS.GRAVITY * h;

    // --- Integrate position ---
    state.x += state.vx * h;
    state.y += state.vy * h;

    // --- Resolve horizontal collision (walls, towers, world bounds) ---
    resolveHorizontalCollision(prevX);

    // --- Resolve vertical collision (ground, bridges, platforms) ---
    resolveVerticalCollision(prevY);

    // --- Rolling animation ---
    const dx = state.x - prevX;
    if (Math.abs(dx) > 0.001) {
      // angular displacement = dx / r (rolling without slipping)
      state.angle += dx / state.radius;
      state.rollDir = dx >= 0 ? 1 : -1;
    }
    // Normalize angle to avoid precision drift
    if (state.angle > Math.PI * 200 || state.angle < -Math.PI * 200) {
      state.angle = state.angle % (Math.PI * 2);
    }

    // --- Fall detection ---
    checkFall();
  }

  // ---------------------------------------------------------------------------
  // 9. Input Hooks
  // ---------------------------------------------------------------------------
  function setInput(action, pressed) {
    if (!Object.prototype.hasOwnProperty.call(state.input, action)) {
      return;
    }
    state.input[action] = Boolean(pressed);
  }

  function hop() {
    if (state.isDead) {
      return;
    }
    if (!state.grounded) {
      return;
    }
    if (state.hopCooldown > 0) {
      return;
    }
    state.vy = -PHYSICS.HOP_IMPULSE;
    state.grounded = false;
    state.onSurfaceId = null;
    state.surfaceKind = null;
    state.hopCooldown = PHYSICS.HOP_COOLDOWN;
    if (state.onHop) {
      try {
        state.onHop();
      } catch (_e) {
        /* ignore */
      }
    }
  }

  function hopOnce() {
    // Discrete hop triggered by key/button — respects cooldown
    hop();
  }

  // ---------------------------------------------------------------------------
  // 10. Read-only accessors for HUD
  // ---------------------------------------------------------------------------
  function getSnapshot() {
    return {
      x: state.x,
      y: state.y,
      vx: state.vx,
      vy: state.vy,
      speed: Math.hypot(state.vx, state.vy),
      grounded: state.grounded,
      surfaceKind: state.surfaceKind,
      surfaceId: state.onSurfaceId,
      isDead: state.isDead,
      radius: state.radius,
      driveMode: state.driveMode,
      spawnX: state.spawnX,
      spawnY: state.spawnY
    };
  }

  function setDriveMode(enabled) {
    state.driveMode = Boolean(enabled);
  }

  function isDriveMode() {
    return state.driveMode;
  }

  // ---------------------------------------------------------------------------
  // 11. Rendering
  // ---------------------------------------------------------------------------
  /**
   * Draw the marble with a metallic gradient, specular highlight and soft
   * ground shadow. Rotation is applied via the rolling angle.
   */
  function render(ctx) {
    if (!state.initialized) {
      return;
    }
    if (state.isDead) {
      // Fade the marble out while waiting to respawn
      const alpha = Math.max(0, state.respawnTimer / 0.9);
      ctx.save();
      ctx.globalAlpha = alpha * 0.6;
    }

    const r = state.radius;
    const cx = state.x;
    const cy = state.y;

    // Soft ground shadow (only if near a surface)
    if (state.grounded && !state.isDead) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = "#0b1220";
      ctx.beginPath();
      ctx.ellipse(cx, cy + r + 1.5, r * 0.95, r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Marble body with radial gradient
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.angle);

    const bodyGrad = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    bodyGrad.addColorStop(0, "#e8f4ff");
    bodyGrad.addColorStop(0.35, "#9fd0f2");
    bodyGrad.addColorStop(0.7, "#3b8fc4");
    bodyGrad.addColorStop(1, "#1a4f70");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Rolling stripe to visualize rotation
    ctx.strokeStyle = "rgba(15, 40, 60, 0.55)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, 0);
    ctx.lineTo(r * 0.85, 0);
    ctx.stroke();

    ctx.strokeStyle = "rgba(15, 40, 60, 0.35)";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
    ctx.stroke();

    // Specular highlight
    const spec = ctx.createRadialGradient(-r * 0.4, -r * 0.5, r * 0.05, -r * 0.3, -r * 0.4, r * 0.75);
    spec.addColorStop(0, "rgba(255,255,255,0.95)");
    spec.addColorStop(0.5, "rgba(255,255,255,0.25)");
    spec.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = spec;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Outline for crispness
    ctx.strokeStyle = "rgba(10, 30, 50, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();

    if (state.isDead) {
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // 12. Export
  // ---------------------------------------------------------------------------
  globalScope.RollingMarble = {
    attach,
    reset,
    update,
    render,
    hopOnce,
    setInput,
    setDriveMode,
    isDriveMode,
    getSnapshot,
    getState() {
      return state;
    }
  };
})(window);