/**
 * phase16.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 16: Complete Game HUD
 *
 * Displays:
 *   1. Current level            7. Mirror rotation angles
 *   2. Timer                    8. Crosswind strength & direction
 *   3. Micrometer measurement   9. Checkpoint indicators
 *   4. Target measurement      10. Success/failure notifications
 *   5. Bridge calibration      11. Educational hints
 *   6. Marble position/progress 12. Responsive layout
 *
 * All values are polled from live game state each frame — no duplicated state.
 * Exposes: window.Phase16HUD
 */

(function initializePhase16HUD(globalScope) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Configuration
  // ---------------------------------------------------------------------------
  const CFG = Object.freeze({
    UPDATE_HZ: 15,
    TOAST_DURATION_MS: 3200,
    TOAST_FADE_MS: 400,
    HINT_DURATION_MS: 7000,
    BREAKPOINT_COMPACT: 900,
    BREAKPOINT_NARROW: 640,
    WIND_ARROWS: ["\u2192", "\u2198", "\u2193", "\u2199", "\u2190", "\u2196", "\u2191", "\u2197"]
  });

  // ---------------------------------------------------------------------------
  // 2. State
  // ---------------------------------------------------------------------------
  const state = {
    root: null,
    el: {},
    host: null,
    initialized: false,
    lastUpdate: 0,
    elapsed: 0,
    levelStartTime: 0,
    levelCode: "LVL-01",
    levelName: "Alpine Valley Crossing",
    toastQueue: [],
    activeHint: null,
    hintTimer: 0,
    compact: false,
    narrow: false,
    resizeHandler: null,
    // Host getters
    getLevel: null,
    getLevelIndex: null,
    getMarble: null,
    getBridges: null,
    getMirrors: null,
    getSwitches: null,
    getWind: null,
    getMicrometer: null,
    getCheckpoints: null,
    getGameState: null,
    isPaused: null,
    getSelectedBridgeIndex: null
  };

  // ---------------------------------------------------------------------------
  // 3. Utility helpers
  // ---------------------------------------------------------------------------
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function formatTime(seconds) {
    const s = Math.max(0, seconds);
    const mins = Math.floor(s / 60);
    const secs = Math.floor(s % 60);
    const tenths = Math.floor((s % 1) * 10);
    return mins + ":" + secs.toString().padStart(2, "0") + "." + tenths;
  }

  function formatMM(mm) {
    if (!isFinite(mm)) return "\u2014.---";
    return mm.toFixed(3);
  }

  function formatPx(px) {
    if (!isFinite(px)) return "\u2014";
    return Math.round(px).toString();
  }

  function windArrow(angleRad) {
    const twoPi = Math.PI * 2;
    const a = ((angleRad % twoPi) + twoPi) % twoPi;
    const idx = Math.round(a / (Math.PI / 4)) % 8;
    return CFG.WIND_ARROWS[idx];
  }

  function windLabel(magnitude) {
    if (magnitude < 0.5) return "CALM";
    if (magnitude < 2.0) return "BREEZE";
    if (magnitude < 5.0) return "GUST";
    return "GALE";
  }

  function windColor(magnitude) {
    if (magnitude < 0.5) return "#10b981";
    if (magnitude < 2.0) return "#38bdf8";
    if (magnitude < 5.0) return "#f59e0b";
    return "#ef4444";
  }

  // ---------------------------------------------------------------------------
  // 4. DOM construction
  // ---------------------------------------------------------------------------
  function buildHUD() {
    const host = document.getElementById("game-container");
    if (!host) {
      console.warn("[Phase16] #game-container not found; HUD not mounted.");
      return null;
    }

    const existing = document.getElementById("p16-hud-root");
    if (existing) existing.remove();

    const root = document.createElement("div");
    root.id = "p16-hud-root";
    root.className = "p16-hud-root";
    root.setAttribute("aria-label", "Complete Game HUD");
    root.innerHTML = [
      '<header class="p16-topbar">',
      '  <div class="p16-topbar-left">',
      '    <span class="p16-level-badge" id="p16-level-badge">LVL-01</span>',
      '    <div class="p16-level-meta">',
      '      <strong id="p16-level-name">Alpine Valley Crossing</strong>',
      '      <span id="p16-level-sub">Sector 1 of 5</span>',
      '    </div>',
      '  </div>',
      '  <div class="p16-topbar-center">',
      '    <div class="p16-timer" id="p16-timer">',
      '      <span class="p16-timer-label">TIME</span>',
      '      <strong id="p16-timer-value">0:00.0</strong>',
      '    </div>',
      '  </div>',
      '  <div class="p16-topbar-right">',
      '    <div class="p16-wind" id="p16-wind">',
      '      <span class="p16-wind-arrow" id="p16-wind-arrow">\u2192</span>',
      '      <div class="p16-wind-meta">',
      '        <strong id="p16-wind-value">0.0 m/s</strong>',
      '        <span id="p16-wind-label">CALM</span>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</header>',
      '<aside class="p16-panel p16-panel-left" id="p16-panel-bridge" aria-label="Bridge Calibration Status">',
      '  <div class="p16-panel-title">BRIDGE CALIBRATION</div>',
      '  <div class="p16-bridge-list" id="p16-bridge-list"></div>',
      '</aside>',
      '<aside class="p16-panel p16-panel-right" id="p16-panel-right" aria-label="Micrometer and Mirror Status">',
      '  <div class="p16-panel-title">MICROMETER</div>',
      '  <div class="p16-micrometer" id="p16-micrometer">',
      '    <div class="p16-mic-row">',
      '      <span class="p16-mic-label">READING</span>',
      '      <strong class="p16-mic-value" id="p16-mic-reading">0.000 mm</strong>',
      '    </div>',
      '    <div class="p16-mic-row">',
      '      <span class="p16-mic-label">TARGET</span>',
      '      <strong class="p16-mic-target" id="p16-mic-target">0.000 mm</strong>',
      '    </div>',
      '    <div class="p16-mic-bar">',
      '      <div class="p16-mic-bar-fill" id="p16-mic-bar-fill"></div>',
      '    </div>',
      '    <div class="p16-mic-row p16-mic-row--small">',
      '      <span id="p16-mic-error">\u0394 0.000 mm</span>',
      '      <span id="p16-mic-status">OK</span>',
      '    </div>',
      '  </div>',
      '  <div class="p16-panel-title p16-panel-title--spaced">MIRRORS</div>',
      '  <div class="p16-mirror-list" id="p16-mirror-list"></div>',
      '</aside>',
      '<footer class="p16-bottombar" id="p16-bottombar">',
      '  <div class="p16-progress-wrap">',
      '    <div class="p16-progress-labels">',
      '      <span>BASE</span>',
      '      <span id="p16-progress-pct">0%</span>',
      '      <span>SUMMIT</span>',
      '    </div>',
      '    <div class="p16-progress-track" id="p16-progress-track">',
      '      <div class="p16-progress-fill" id="p16-progress-fill"></div>',
      '      <div class="p16-progress-marble" id="p16-progress-marble"></div>',
      '      <div class="p16-checkpoint-markers" id="p16-checkpoint-markers"></div>',
      '    </div>',
      '  </div>',
      '  <div class="p16-marble-readout">',
      '    <span class="p16-marble-label">MARBLE</span>',
      '    <strong id="p16-marble-pos">X: 0 \u00b7 Y: 0</strong>',
      '    <span id="p16-marble-surface">ON: TERRAIN</span>',
      '  </div>',
      '</footer>',
      '<div class="p16-toast-area" id="p16-toast-area" aria-live="polite" aria-atomic="true"></div>',
      '<div class="p16-hint" id="p16-hint" hidden>',
      '  <span class="p16-hint-icon">\ud83d\udca1</span>',
      '  <span id="p16-hint-text"></span>',
      '</div>'
    ].join("\n");

    host.appendChild(root);
    state.root = root;

    const ids = [
      "p16-level-badge", "p16-level-name", "p16-level-sub",
      "p16-timer", "p16-timer-value",
      "p16-wind", "p16-wind-arrow", "p16-wind-value", "p16-wind-label",
      "p16-bridge-list",
      "p16-micrometer", "p16-mic-reading", "p16-mic-target",
      "p16-mic-bar-fill", "p16-mic-error", "p16-mic-status",
      "p16-mirror-list",
      "p16-bottombar", "p16-progress-fill", "p16-progress-marble",
      "p16-progress-pct", "p16-checkpoint-markers",
      "p16-marble-pos", "p16-marble-surface",
      "p16-toast-area", "p16-hint", "p16-hint-text"
    ];
    ids.forEach(function (id) {
      state.el[id] = document.getElementById(id);
    });

    return root;
  }

  // ---------------------------------------------------------------------------
  // 5. Host wiring
  // ---------------------------------------------------------------------------
  function attach(host) {
    state.host = host || null;
    if (!host) return;

    state.getLevel = host.getLevel || null;
    state.getLevelIndex = host.getLevelIndex || null;
    state.getMarble = host.getMarble || null;
    state.getBridges = host.getBridges || null;
    state.getSelectedBridgeIndex = host.getSelectedBridgeIndex || null;
    state.getMirrors = host.getMirrors || null;
    state.getSwitches = host.getSwitches || null;
    state.getWind = host.getWind || null;
    state.getMicrometer = host.getMicrometer || null;
    state.getCheckpoints = host.getCheckpoints || null;
    state.getGameState = host.getGameState || null;
    state.isPaused = host.isPaused || null;

    state.initialized = true;
    refreshLevelInfo();
    bindResize();
    applyResponsiveLayout();
  }

  function refreshLevelInfo() {
    let level = null;
    if (state.getLevel) {
      try { level = state.getLevel(); } catch (_e) { level = null; }
    }
    if (!level) return;

    state.levelCode = level.code || "LVL-01";
    state.levelName = level.name || level.title || state.levelCode;

    let idx = 0;
    if (state.getLevelIndex) {
      try { idx = state.getLevelIndex() || 0; } catch (_e) { idx = 0; }
    }

    if (state.el["p16-level-badge"]) {
      state.el["p16-level-badge"].textContent = state.levelCode;
    }
    if (state.el["p16-level-name"]) {
      state.el["p16-level-name"].textContent = state.levelName;
    }
    if (state.el["p16-level-sub"]) {
      state.el["p16-level-sub"].textContent = "Sector " + (idx + 1) + " of 5";
    }
  }

  // ---------------------------------------------------------------------------
  // 6. Responsive layout
  // ---------------------------------------------------------------------------
  function bindResize() {
    if (state.resizeHandler) {
      globalScope.removeEventListener("resize", state.resizeHandler);
    }
    state.resizeHandler = function () {
      applyResponsiveLayout();
    };
    globalScope.addEventListener("resize", state.resizeHandler);
  }

  function applyResponsiveLayout() {
    if (!state.root) return;
    const w = globalScope.innerWidth || 1280;
    const compact = w < CFG.BREAKPOINT_COMPACT;
    const narrow = w < CFG.BREAKPOINT_NARROW;

    if (compact !== state.compact) {
      state.compact = compact;
      state.root.classList.toggle("is-compact", compact);
    }
    if (narrow !== state.narrow) {
      state.narrow = narrow;
      state.root.classList.toggle("is-narrow", narrow);
    }
  }

  // ---------------------------------------------------------------------------
  // 7. Toast notifications
  // ---------------------------------------------------------------------------
  function showToast(message, type, durationMs) {
    if (!state.el["p16-toast-area"]) return;
    const dur = typeof durationMs === "number" ? durationMs : CFG.TOAST_DURATION_MS;
    const toast = {
      message: message,
      type: type || "info",
      duration: dur,
      createdAt: performance.now()
    };

    if (state.toastQueue.length > 4) state.toastQueue.shift();
    state.toastQueue.push(toast);
    renderToasts();
  }

  function renderToasts() {
    const area = state.el["p16-toast-area"];
    if (!area) return;

    const now = performance.now();
    state.toastQueue = state.toastQueue.filter(function (t) {
      return now - t.createdAt < t.duration;
    });

    const wanted = state.toastQueue.length;
    while (area.children.length > wanted) {
      area.removeChild(area.lastChild);
    }
    for (let i = 0; i < wanted; i += 1) {
      const t = state.toastQueue[i];
      let el = area.children[i];
      if (!el) {
        el = document.createElement("div");
        area.appendChild(el);
      }
      el.className = "p16-toast p16-toast--" + t.type;
      const age = now - t.createdAt;
      if (age > t.duration - CFG.TOAST_FADE_MS) {
        el.classList.add("is-fading");
      } else {
        el.classList.remove("is-fading");
      }
      if (el.textContent !== t.message) el.textContent = t.message;
    }
  }

  // ---------------------------------------------------------------------------
  // 8. Educational hints
  // ---------------------------------------------------------------------------
  function showHint(text, durationMs) {
    if (!state.el["p16-hint"] || !state.el["p16-hint-text"]) return;
    state.el["p16-hint-text"].textContent = text;
    state.el["p16-hint"].hidden = false;
    state.activeHint = text;
    state.hintTimer = performance.now() + (durationMs || CFG.HINT_DURATION_MS);
  }

  function clearHint() {
    if (!state.el["p16-hint"]) return;
    state.el["p16-hint"].hidden = true;
    state.activeHint = null;
    state.hintTimer = 0;
  }

  // ---------------------------------------------------------------------------
  // 9. Bridge calibration panel
  // ---------------------------------------------------------------------------
  function renderBridgePanel() {
    const list = state.el["p16-bridge-list"];
    if (!list) return;

    let bridges = [];
    if (state.getBridges) {
      try { bridges = state.getBridges() || []; } catch (_e) { bridges = []; }
    }
    if (!Array.isArray(bridges) || bridges.length === 0) {
      list.innerHTML = '<div class="p16-empty">No bridges</div>';
      return;
    }

    if (list.children.length !== bridges.length) {
      list.innerHTML = "";
      bridges.forEach(function (b, i) {
        const row = document.createElement("div");
        row.className = "p16-bridge-row";
        row.dataset.bridgeIndex = String(i);
        row.innerHTML =
          '<div class="p16-bridge-head">' +
          '  <span class="p16-bridge-code">' + (b.code || ("B" + (i + 1))) + '</span>' +
          '  <span class="p16-bridge-state" data-role="state">UNKNOWN</span>' +
          '</div>' +
          '<div class="p16-bridge-metrics">' +
          '  <span data-role="width">W: \u2014</span>' +
          '  <span data-role="offset">H: \u2014</span>' +
          '  <span data-role="acc">0%</span>' +
          '</div>' +
          '<div class="p16-bridge-bar"><div data-role="bar"></div></div>';
        list.appendChild(row);
      });
    }

    let selectedIdx = -1;
    if (state.getSelectedBridgeIndex) {
      try { selectedIdx = state.getSelectedBridgeIndex(); } catch (_e) { selectedIdx = -1; }
    }

    bridges.forEach(function (b, i) {
      const row = list.children[i];
      if (!row) return;
      const c = b.calibration || {};
      const stateEl = row.querySelector('[data-role="state"]');
      const widthEl = row.querySelector('[data-role="width"]');
      const offsetEl = row.querySelector('[data-role="offset"]');
      const accEl = row.querySelector('[data-role="acc"]');
      const barEl = row.querySelector('[data-role="bar"]');

      const status = c.chainLocked ? "LOCKED" : (c.status || "UNKNOWN");
      if (stateEl) {
        stateEl.textContent = status;
        stateEl.className = "p16-bridge-state p16-bridge-state--" + status.toLowerCase();
      }

      const wNow = b.current ? b.current.widthPx : NaN;
      const wTgt = c.targetWidthPx;
      const oNow = b.deckOffset;
      const oTgt = b.targetDeckOffset;

      if (widthEl) widthEl.textContent = "W: " + formatPx(wNow) + "/" + formatPx(wTgt);
      if (offsetEl) offsetEl.textContent = "H: " + formatMM(oNow) + "/" + formatMM(oTgt);

      const acc = isFinite(c.accuracyPct) ? c.accuracyPct : 0;
      if (accEl) accEl.textContent = acc + "%";

      if (barEl) {
        barEl.style.width = clamp(acc, 0, 100) + "%";
        barEl.style.background =
          status === "SAFE" ? "#10b981" :
          status === "READY" ? "#38bdf8" :
          status === "WARN" ? "#f59e0b" :
          (status === "LOCKED" || status === "UNSAFE") ? "#ef4444" :
          "#94a3b8";
      }

      row.classList.toggle("is-selected", i === selectedIdx);
    });
  }

  // ---------------------------------------------------------------------------
  // 10. Micrometer panel
  // ---------------------------------------------------------------------------
  function renderMicrometer() {
    const el = state.el;
    if (!el["p16-mic-reading"]) return;

    let reading = NaN, target = NaN, status = "OK";

    if (state.getMicrometer) {
      let mic = null;
      try { mic = state.getMicrometer(); } catch (_e) { mic = null; }
      if (mic) {
        if (typeof mic.getReading === "function") {
          try { reading = mic.getReading(); } catch (_e) { reading = NaN; }
        } else if (typeof mic.readingMM === "number") {
          reading = mic.readingMM;
        }
        if (typeof mic.getTarget === "function") {
          try { target = mic.getTarget(); } catch (_e) { target = NaN; }
        } else if (typeof mic.targetMM === "number") {
          target = mic.targetMM;
        }
        if (mic.status) status = mic.status;
      }
    }

    if (!isFinite(reading) && state.getBridges) {
      let bridges = [];
      try { bridges = state.getBridges() || []; } catch (_e) { bridges = []; }
      let idx = 0;
      if (state.getSelectedBridgeIndex) {
        try { idx = state.getSelectedBridgeIndex(); } catch (_e) { idx = 0; }
      }
      const b = bridges[idx];
      if (b) {
        reading = b.deckOffset;
        target = b.targetDeckOffset;
        status = b.state || "OK";
      }
    }

    el["p16-mic-reading"].textContent = formatMM(reading) + " mm";
    el["p16-mic-target"].textContent = formatMM(target) + " mm";

    const err = isFinite(reading) && isFinite(target) ? Math.abs(reading - target) : NaN;
    el["p16-mic-error"].textContent = "\u0394 " + formatMM(err) + " mm";
    el["p16-mic-status"].textContent = status;

    const statusColor =
      (status === "SAFE" || status === "OK") ? "#10b981" :
      status === "WARN" ? "#f59e0b" :
      (status === "UNSAFE" || status === "BAD") ? "#ef4444" :
      "#94a3b8";

    el["p16-mic-status"].style.color = statusColor;
    el["p16-mic-error"].style.color = statusColor;

    if (el["p16-mic-bar-fill"]) {
      const tol = 0.5;
      const frac = isFinite(err) ? clamp(1 - err / tol, 0, 1) : 0;
      el["p16-mic-bar-fill"].style.width = (frac * 100) + "%";
      el["p16-mic-bar-fill"].style.background = statusColor;
    }
  }

  // ---------------------------------------------------------------------------
  // 11. Mirror panel
  // ---------------------------------------------------------------------------
  function renderMirrorPanel() {
    const list = state.el["p16-mirror-list"];
    if (!list) return;

    let mirrors = [];
    if (state.getMirrors) {
      try { mirrors = state.getMirrors() || []; } catch (_e) { mirrors = []; }
    }
    if (!Array.isArray(mirrors) || mirrors.length === 0) {
      list.innerHTML = '<div class="p16-empty">No mirrors</div>';
      return;
    }

    if (list.children.length !== mirrors.length) {
      list.innerHTML = "";
      mirrors.forEach(function (_m, i) {
        const row = document.createElement("div");
        row.className = "p16-mirror-row";
        row.innerHTML =
          '<span class="p16-mirror-id">M' + (i + 1) + '</span>' +
          '<span class="p16-mirror-angle" data-role="angle">0\u00b0</span>' +
          '<span class="p16-mirror-state" data-role="state">IDLE</span>';
        list.appendChild(row);
      });
    }

    mirrors.forEach(function (m, i) {
      const row = list.children[i];
      if (!row) return;
      const angleEl = row.querySelector('[data-role="angle"]');
      const stateEl = row.querySelector('[data-role="state"]');

      const deg = typeof m.angle === "number" ? m.angle
        : (typeof m.angleDeg === "number" ? m.angleDeg : 0);

      if (angleEl) angleEl.textContent = Math.round(deg) + "\u00b0";
      const aligned = m.aligned === true;
      if (stateEl) {
        stateEl.textContent = aligned ? "ALIGNED" : "OFF";
        stateEl.className = "p16-mirror-state " + (aligned ? "is-aligned" : "is-off");
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 12. Marble progress + checkpoints
  // ---------------------------------------------------------------------------
  function renderMarbleProgress() {
    const el = state.el;
    if (!el["p16-progress-fill"]) return;

    let level = null;
    if (state.getLevel) {
      try { level = state.getLevel(); } catch (_e) { level = null; }
    }
    if (!level || !level.stations) return;

    const baseX = level.stations.base.x;
    const summitX = level.stations.summit.x;
    const span = Math.max(1, summitX - baseX);

    let marble = null;
    if (state.getMarble) {
      try { marble = state.getMarble(); } catch (_e) { marble = null; }
    }

    const mx = marble && isFinite(marble.x) ? marble.x : baseX;
    const my = marble && isFinite(marble.y) ? marble.y : 0;
    const progress = clamp((mx - baseX) / span, 0, 1);

    el["p16-progress-fill"].style.width = (progress * 100) + "%";
    el["p16-progress-marble"].style.left = (progress * 100) + "%";
    el["p16-progress-pct"].textContent = Math.round(progress * 100) + "%";

    el["p16-marble-pos"].textContent = "X: " + formatPx(mx) + " \u00b7 Y: " + formatPx(my);
    const surface = marble && marble.surfaceKind
      ? marble.surfaceKind.toUpperCase()
      : "\u2014";
    el["p16-marble-surface"].textContent = "ON: " + surface;

    const cpContainer = el["p16-checkpoint-markers"];
    if (cpContainer && level.checkpoints) {
      if (cpContainer.children.length !== level.checkpoints.length) {
        cpContainer.innerHTML = "";
        level.checkpoints.forEach(function (_cp, i) {
          const marker = document.createElement("div");
          marker.className = "p16-checkpoint-marker";
          marker.dataset.cpIndex = String(i);
          cpContainer.appendChild(marker);
        });
      }
      const reached = marble && marble.checkpointsReached ? marble.checkpointsReached : null;
      level.checkpoints.forEach(function (cp, i) {
        const marker = cpContainer.children[i];
        if (!marker) return;
        const p = clamp((cp.x - baseX) / span, 0, 1);
        marker.style.left = (p * 100) + "%";
        let isReached = false;
        if (reached) {
          if (typeof reached.has === "function") {
            isReached = reached.has(cp.id);
          } else if (reached[cp.id]) {
            isReached = true;
          }
        }
        marker.classList.toggle("is-reached", isReached);
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 13. Wind
  // ---------------------------------------------------------------------------
  function renderWind() {
    const el = state.el;
    if (!el["p16-wind-value"]) return;

    let wind = null;
    if (state.getWind) {
      try { wind = state.getWind(); } catch (_e) { wind = null; }
    }

    if (!wind) {
      el["p16-wind-value"].textContent = "0.0 m/s";
      el["p16-wind-label"].textContent = "CALM";
      el["p16-wind-arrow"].textContent = "\u2192";
      el["p16-wind-arrow"].style.color = "#10b981";
      el["p16-wind-value"].style.color = "#10b981";
      el["p16-wind-label"].style.color = "#10b981";
      return;
    }

    const mag = typeof wind.magnitude === "number" ? wind.magnitude
      : (typeof wind.strength === "number" ? wind.strength
        : (typeof wind.speed === "number" ? wind.speed : 0));

    const angle = typeof wind.angle === "number" ? wind.angle
      : (typeof wind.direction === "number" ? wind.direction : 0);

    el["p16-wind-value"].textContent = mag.toFixed(1) + " m/s";
    el["p16-wind-label"].textContent = windLabel(mag);
    el["p16-wind-arrow"].textContent = windArrow(angle);

    const color = windColor(mag);
    el["p16-wind-arrow"].style.color = color;
    el["p16-wind-value"].style.color = color;
    el["p16-wind-label"].style.color = color;
  }

  // ---------------------------------------------------------------------------
  // 14. Timer
  // ---------------------------------------------------------------------------
  function renderTimer() {
    if (!state.el["p16-timer-value"]) return;
    const now = performance.now();
    const elapsed = (now - state.levelStartTime) / 1000;
    state.elapsed = elapsed;
    state.el["p16-timer-value"].textContent = formatTime(elapsed);
  }

  // ---------------------------------------------------------------------------
  // 15. Event hooks
  // ---------------------------------------------------------------------------
  const LEVEL_HINTS = {
    "LVL-01": "Match bridge width and deck height to the cyan target guides. Press K to commit when READY.",
    "LVL-02": "Two spans \u2014 calibrate each independently. Rotate mirrors to 45\u00b0 to release the barrier.",
    "LVL-03": "Crosswind is active. Wait for a LULL before releasing the marble (G).",
    "LVL-04": "Chained bridges: commit the WEST chain before EAST unlocks.",
    "LVL-05": "Five spans, two chains. Precision matters \u2014 use fine micrometer steps."
  };

  function onLevelStart(level, levelIndex) {
    state.levelStartTime = performance.now();
    state.elapsed = 0;
    refreshLevelInfo();
    const code = level && level.code ? level.code : state.levelCode;
    const name = level && (level.name || level.title) ? (level.name || level.title) : state.levelName;
    showToast("Level " + code + " \u2014 " + name, "info", 2200);
    const hint = LEVEL_HINTS[code] || "Calibrate bridges, align mirrors, and guide the marble to the summit.";
    setTimeout(function () { showHint(hint); }, 400);
  }

  function onLevelComplete(stats) {
    const acc = stats && isFinite(stats.accuracyPct) ? stats.accuracyPct : 0;
    const time = stats && isFinite(stats.time) ? stats.time : state.elapsed;
    showToast("\u2713 LEVEL COMPLETE \u2014 " + acc + "% accuracy \u00b7 " + formatTime(time), "success", 4000);
    clearHint();
  }

  function onLevelFailed(reason) {
    showToast("\u2717 " + (reason || "Calibration failed"), "error", 4000);
    clearHint();
  }

  function onCheckpointReached(checkpoint) {
    const name = checkpoint && (checkpoint.name || checkpoint.id) ? (checkpoint.name || checkpoint.id) : "Checkpoint";
    showToast("\u25c6 Checkpoint: " + name, "info", 2000);
  }

  function onBridgeCommitted(bridge) {
    const c = bridge && bridge.calibration ? bridge.calibration : {};
    const code = bridge && (bridge.code || bridge.id) ? (bridge.code || bridge.id) : "Bridge";
    if (c.status === "SAFE") {
      showToast("\u2713 " + code + " node SAFE (" + (c.accuracyPct || 0) + "%)", "success", 2400);
    } else if (c.status === "READY") {
      showToast(code + " READY \u2014 press K to commit", "info", 2200);
    }
  }

  function onMirrorAligned(mirror) {
    const deg = mirror && isFinite(mirror.angle) ? mirror.angle : 0;
    showToast("Mirror aligned: " + Math.round(deg) + "\u00b0", "success", 2000);
  }

  function onAllMirrorsAligned() {
    showToast("All mirrors aligned \u2014 barrier released", "success", 2600);
  }

  function onMarbleReleased() {
    showToast("Marble released \u2014 guide it to the summit", "info", 2200);
  }

  function onMarbleLost() {
    showToast("Marble lost \u2014 respawning", "error", 2200);
  }

  // ---------------------------------------------------------------------------
  // 16. Update loop
  // ---------------------------------------------------------------------------
  function update(dt) {
    if (!state.initialized || !state.root) return;
    const now = performance.now();
    if (now - state.lastUpdate < 1000 / CFG.UPDATE_HZ) return;
    state.lastUpdate = now;

    let paused = false;
    if (state.isPaused) {
      try { paused = Boolean(state.isPaused()); } catch (_e) { paused = false; }
    }
    state.root.classList.toggle("is-paused", paused);

    renderTimer();
    renderBridgePanel();
    renderMicrometer();
    renderMirrorPanel();
    renderMarbleProgress();
    renderWind();
    renderToasts();

    if (state.activeHint && state.hintTimer && now > state.hintTimer) {
      clearHint();
    }
  }

  // ---------------------------------------------------------------------------
  // 17. Public API
  // ---------------------------------------------------------------------------
  function init(host) {
    if (!buildHUD()) return false;
    attach(host);
    showHint("Welcome \u2014 calibrate bridges, align mirrors, and guide the marble.", 6000);
    return true;
  }

  globalScope.Phase16HUD = {
    init: init,
    update: update,
    showToast: showToast,
    showHint: showHint,
    clearHint: clearHint,
    onLevelStart: onLevelStart,
    onLevelComplete: onLevelComplete,
    onLevelFailed: onLevelFailed,
    onCheckpointReached: onCheckpointReached,
    onBridgeCommitted: onBridgeCommitted,
    onMirrorAligned: onMirrorAligned,
    onAllMirrorsAligned: onAllMirrorsAligned,
    onMarbleReleased: onMarbleReleased,
    onMarbleLost: onMarbleLost,
    CFG: CFG
  };
})(window);