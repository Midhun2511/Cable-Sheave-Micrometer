/**
 * phase17.js — Scoring & Educational Learning System
 * Single IIFE. No dependencies. Load after core modules.
 */
(function initializeScoringEducation(globalScope) {
  "use strict";

  // =========================================================================
  // 1. Configuration
  // =========================================================================
  const CFG = Object.freeze({
    STORAGE_KEY: "cscc_phase17_progress_v1",
    STORAGE_VERSION: 1,

    POINTS_PER_SAFE_NODE: 250,
    POINTS_PER_READY_NODE: 40,
    POINTS_MARBLE_COMPLETE: 300,
    POINTS_MARBLE_PARTIAL_PER_CHECKPOINT: 60,
    POINTS_TIME_BONUS_MAX: 200,
    TIME_PAR_SECONDS: 120,
    TIME_ZERO_BONUS_SECONDS: 420,
    POINTS_PER_FAILED_ATTEMPT: -75,
    POINTS_PER_UNCALIBRATED_NODE: -40,
    POINTS_MIRROR_ALIGNED: 30,

    STAR_2_RATIO: 0.55,
    STAR_3_RATIO: 0.82,

    GRADE_S_RATIO: 0.92,
    GRADE_A_RATIO: 0.75,
    GRADE_B_RATIO: 0.50,

    HINT_DEFAULT_MS: 5200,
    HINT_SHORT_MS: 3200,

    MICRON_TOL_OK_MM: 0.08,
    MICRON_TOL_WARN_MM: 0.50
  });

  // =========================================================================
  // 2. Educational content (accurate, beginner-friendly)
  // =========================================================================
  const EDUCATION = Object.freeze({
    micrometer: {
      title: "How a Screw-Thimble Micrometer Works",
      summary:
        "A micrometer converts a tiny rotation of your hand into a precisely " +
        "measured linear distance using a finely threaded screw. It is the " +
        "go-to instrument when you need to measure to the nearest micron (0.001 mm).",
      points: [
        "The barrel (sleeve) carries a horizontal datum line and millimetre marks. " +
          "Each full turn of the thimble advances the spindle by exactly one thread " +
          "pitch — in this instrument, 0.5 mm per revolution.",
        "The thimble edge is divided into 50 equal ticks. One tick therefore equals " +
          "0.5 mm ÷ 50 = 0.01 mm (10 µm). Total reading = barrel mm + (thimble ticks × 0.01 mm).",
        "A ratchet or friction thimble slips at a set torque so you never crush the " +
          "part or over-tighten the spindle. That is why the reading stays repeatable " +
          "from person to person.",
        "In this simulation the dial maps the bridge's deck offset directly to " +
          "millimetres. A 5 µm nudge is 0.005 mm — exactly half of one thimble tick, " +
          "which is why the fine-adjust controls move in 5 µm steps."
      ],
      formula: "Reading (mm) = Barrel mm + (Thimble ticks × 0.01 mm)",
      tip:
        "Always approach the target from one direction. Backlash (play in the screw) " +
        "means a reading taken while reversing can be off by a few microns."
    },
    bridge: {
      title: "Bridge Measurement & Tolerance",
      summary:
        "Every bridge in this game has two calibration targets: span width (px) and " +
        "deck height (mm). You must bring both inside their tolerance bands for the " +
        "node to become SAFE.",
      points: [
        "Tolerance is the allowed error around a target. If the target deck height is " +
          "10.000 mm and the tolerance is ±0.08 mm, any reading from 9.920 to 10.080 mm " +
          "is accepted as SAFE.",
        "Width tolerance works the same way in pixels: a 220 px target with ±4 px " +
          "tolerance accepts 216–224 px.",
        "The coloured band on the guide line shows the SAFE zone. Amber (WARN) means " +
          "you are close but not yet inside; red (UNSAFE) means you are outside.",
        "A node becomes READY when both width and height are inside tolerance. Press " +
          "Commit (K) to lock it in. Committed nodes stay SAFE only while you keep " +
          "them inside tolerance — moving the deck afterwards can un-commit them.",
        "Chained bridges (WEST / EAST groups) unlock in order: you must commit the " +
          "first bridge in a chain before the next one can be committed."
      ],
      formula: "Accepted range = Target ± Tolerance",
      tip:
        "Use the wide-span controls (Q/E) for width and the deck controls (=/-) for " +
        "height. Adjust one axis at a time so you can see which error you are fixing."
    },
    stars: {
      title: "Scoring & Star Rating",
      summary:
        "Each level is scored out of a maximum determined by the number of bridges " +
        "and mirrors in that sector. Your star rating reflects how close you came " +
        "to a perfect run.",
      points: [
        "Committed SAFE node: +250 pts. READY but uncommitted: +40 pts.",
        "Marble reaches the summit gate: +300 pts (+60 per checkpoint if partial).",
        "Time bonus: up to +200 pts — full at ≤120 s, zero at ≥420 s.",
        "Each failed marble attempt: −75 pts. Each uncalibrated node: −40 pts.",
        "Each mirror aligned: +30 pts.",
        "★★★ at ≥82% of max, ★★ at ≥55%, ★ otherwise.",
        "Grade badge: S at ≥92%, A at ≥75%, B at ≥50%, C below."
      ],
      formula: "Stars = f(score / maxScore)",
      tip:
        "Speed matters, but accuracy matters more. A clean, fast run with all nodes " +
        "committed beats a fast run with missed calibrations."
    },
    hints: {
      selectBridge: "Select a bridge with [ and ] or click it. Each bridge has its own width and height targets.",
      adjustWidth: "Widen or narrow the span with Q / E, or drag an anchor dot. Watch the width readout.",
      adjustDeck: "Raise or lower the deck with = / - or drag the deck. The micrometer shows the height in mm.",
      waitReady: "When both width and height are inside the tolerance band the node turns READY (cyan).",
      commit: "Press K (or the Commit button) while the node is READY to lock the calibration.",
      chainLocked: "This bridge is chained behind another. Commit the earlier bridge in its group first.",
      mirrors: "Rotate mirrors to 45° with M / N or the mirror panel. All mirrors must be ALIGNED before the marble can pass.",
      releaseMarble: "Press G to release the marble. Wait for a lull in the wind for a steadier run.",
      wind: "Crosswind pushes the marble sideways. The damper switch cuts wind to 25%.",
      failedAttempt: "The marble fell. Each lost marble costs 75 points — check your deck height and wind before retrying.",
      timeBonus: "Faster completion earns a time bonus. Par time is 120 s; bonus fades to zero at 420 s.",
      micrometer: "Each full thimble turn = 0.5 mm. One tick = 0.01 mm. Read barrel mm + (ticks × 0.01).",
      tolerance: "Tolerance is the allowed error around a target. Stay inside the coloured band to reach SAFE.",
      firstBridge: "Start by matching the width (Q/E), then fine-tune the height (=/-) with the micrometer.",
      allSafe: "All nodes are SAFE! Commit them and release the marble with G."
    }
  });

  // =========================================================================
  // 3. State
  // =========================================================================
  const state = {
    initialized: false,
    host: null,
    getLevel: null, getLevelIndex: null, getBridges: null, getMirrors: null,
    getMarbleSnapshot: null, getElapsed: null, getLives: null,
    levelCode: null, levelStartTime: 0, elapsed: 0,
    failedAttempts: 0, marbleCompleted: false,
    checkpointsHit: 0, totalCheckpoints: 0,
    mirrorsAlignedAtEnd: 0, totalMirrors: 0,
    levelActive: false,
    nodeLedger: {},
    progress: { levels: {}, totalScore: 0, lastLevel: null },
    hintTimer: 0, currentHintKey: null,
    summaryOpen: false, educationOpen: false,
    lastSummary: null, dom: {}
  };

  // =========================================================================
  // 4. Helpers
  // =========================================================================
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function now() { return performance.now(); }
  function formatSeconds(s) { return !isFinite(s) ? "—" : s.toFixed(1) + "s"; }
  function formatScore(n) { return !isFinite(n) ? "0" : Math.round(n).toLocaleString("en-US"); }
  function el(id) { return document.getElementById(id); }

  // =========================================================================
  // 5. Persistence
  // =========================================================================
  function loadProgress() {
    try {
      const raw = globalScope.localStorage.getItem(CFG.STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        if (parsed.levels && typeof parsed.levels === "object") state.progress.levels = parsed.levels;
        state.progress.totalScore = typeof parsed.totalScore === "number" ? parsed.totalScore : 0;
        state.progress.lastLevel = parsed.lastLevel || null;
      }
    } catch (_e) { /* ignore */ }
  }

  function saveProgress() {
    try {
      globalScope.localStorage.setItem(CFG.STORAGE_KEY, JSON.stringify({
        version: CFG.STORAGE_VERSION,
        levels: state.progress.levels,
        totalScore: state.progress.totalScore,
        lastLevel: state.progress.lastLevel,
        savedAt: Date.now()
      }));
    } catch (_e) { /* ignore */ }
  }

  function resetProgress() {
    state.progress.levels = {};
    state.progress.totalScore = 0;
    state.progress.lastLevel = null;
    saveProgress();
    renderProgressBadge();
  }

  // =========================================================================
  // 6. Host wiring
  // =========================================================================
  function attach(host) {
    state.host = host || null;
    if (host) {
      state.getLevel = host.getLevel || null;
      state.getLevelIndex = host.getLevelIndex || null;
      state.getBridges = host.getBridges || null;
      state.getMirrors = host.getMirrors || null;
      state.getMarbleSnapshot = host.getMarbleSnapshot || null;
      state.getElapsed = host.getElapsed || null;
      state.getLives = host.getLives || null;
    }
    state.initialized = true;
    cacheDom();
    renderProgressBadge();
    bindUiEvents();
  }

  function cacheDom() {
    state.dom.hint = el("phase17-hint");
    state.dom.hintText = el("phase17-hint-text");
    state.dom.summary = el("phase17-summary");
    state.dom.summaryStars = el("phase17-summary-stars");
    state.dom.summaryScore = el("phase17-summary-score");
    state.dom.summaryMax = el("phase17-summary-max");
    state.dom.summaryGrade = el("phase17-summary-grade");
    state.dom.summaryBreakdown = el("phase17-summary-breakdown");
    state.dom.summaryEducation = el("phase17-summary-education");
    state.dom.progressBadge = el("phase17-progress-badge");
    state.dom.educationModal = el("phase17-education-modal");
    state.dom.educationBody = el("phase17-education-body");
  }

  function bindUiEvents() {
    const summaryClose = el("phase17-summary-close");
    if (summaryClose) summaryClose.addEventListener("click", hideSummary);
    const eduClose = el("phase17-education-close");
    if (eduClose) eduClose.addEventListener("click", closeEducationModal);
    document.querySelectorAll("[data-phase17-open-education]").forEach((btn) => {
      btn.addEventListener("click", openEducationModal);
    });
  }

  // =========================================================================
  // 7. Level lifecycle
  // =========================================================================
  function onLevelStart(levelCode) {
    state.levelCode = levelCode || "LVL-01";
    state.levelStartTime = now();
    state.elapsed = 0;
    state.failedAttempts = 0;
    state.marbleCompleted = false;
    state.checkpointsHit = 0;
    state.mirrorsAlignedAtEnd = 0;
    state.levelActive = true;
    state.nodeLedger = {};
    state.summaryOpen = false;
    state.lastSummary = null;

    const bridges = state.getBridges ? state.getBridges() : [];
    bridges.forEach((b) => {
      state.nodeLedger[b.id] = {
        safe: false, ready: false, committed: false,
        wasSafeOnce: false, uncalibrated: true
      };
    });

    const level = state.getLevel ? state.getLevel() : null;
    state.totalCheckpoints = (level && Array.isArray(level.checkpoints))
      ? level.checkpoints.length : 0;
    const mirrors = state.getMirrors ? state.getMirrors() : [];
    state.totalMirrors = Array.isArray(mirrors) ? mirrors.length : 0;

    hideSummary();
    setHint("selectBridge", CFG.HINT_DEFAULT_MS);
  }

  function onLevelRestart() {
    if (state.levelCode) onLevelStart(state.levelCode);
  }

  function onMarbleFall() {
    state.failedAttempts += 1;
    setHint("failedAttempt", CFG.HINT_DEFAULT_MS);
    spawnScorePop("-" + Math.abs(CFG.POINTS_PER_FAILED_ATTEMPT) + " pts", false);
  }

  function onMarbleCheckpoint() { state.checkpointsHit += 1; }

  function onMarbleGoal() {
    state.marbleCompleted = true;
    spawnScorePop("+" + CFG.POINTS_MARBLE_COMPLETE + " pts", true);
  }

  function onMirrorAligned() { /* recomputed at level complete */ }

  // =========================================================================
  // 8. Live scoring
  // =========================================================================
  function refreshNodeLedger() {
    const bridges = state.getBridges ? state.getBridges() : [];
    bridges.forEach((b) => {
      const c = b.calibration;
      if (!c) return;
      const entry = state.nodeLedger[b.id] || (state.nodeLedger[b.id] = {
        safe: false, ready: false, committed: false, wasSafeOnce: false, uncalibrated: true
      });
      const prevSafe = entry.safe;
      entry.ready = c.liveReady === true;
      entry.safe = c.status === "SAFE";
      entry.committed = c.committed === true;
      if (entry.safe) entry.wasSafeOnce = true;
      entry.uncalibrated = !entry.committed;
      if (!prevSafe && entry.safe) {
        spawnScorePop("+" + CFG.POINTS_PER_SAFE_NODE + " pts", true);
      }
    });
  }

  function computeTimeBonus(elapsedSeconds) {
    if (elapsedSeconds <= CFG.TIME_PAR_SECONDS) return CFG.POINTS_TIME_BONUS_MAX;
    if (elapsedSeconds >= CFG.TIME_ZERO_BONUS_SECONDS) return 0;
    const span = CFG.TIME_ZERO_BONUS_SECONDS - CFG.TIME_PAR_SECONDS;
    const frac = 1 - (elapsedSeconds - CFG.TIME_PAR_SECONDS) / span;
    return Math.round(CFG.POINTS_TIME_BONUS_MAX * clamp(frac, 0, 1));
  }

  function computeScore() {
    refreshNodeLedger();
    const bridges = state.getBridges ? state.getBridges() : [];
    const breakdown = {
      nodesSafe: 0, nodesReady: 0, nodesUncalibrated: 0,
      nodesSafePoints: 0, nodesReadyPoints: 0, uncalibratedPenalty: 0,
      marblePoints: 0, checkpointPoints: 0, timePoints: 0,
      mirrorPoints: 0, failedPenalty: 0, total: 0
    };

    bridges.forEach((b) => {
      const entry = state.nodeLedger[b.id];
      if (!entry) return;
      if (entry.safe) {
        breakdown.nodesSafe += 1;
        breakdown.nodesSafePoints += CFG.POINTS_PER_SAFE_NODE;
      } else if (entry.ready) {
        breakdown.nodesReady += 1;
        breakdown.nodesReadyPoints += CFG.POINTS_PER_READY_NODE;
      }
      if (entry.uncalibrated) {
        breakdown.nodesUncalibrated += 1;
        breakdown.uncalibratedPenalty += CFG.POINTS_PER_UNCALIBRATED_NODE;
      }
    });

    if (state.marbleCompleted) breakdown.marblePoints = CFG.POINTS_MARBLE_COMPLETE;
    else breakdown.checkpointPoints = state.checkpointsHit * CFG.POINTS_MARBLE_PARTIAL_PER_CHECKPOINT;

    if (state.marbleCompleted) breakdown.timePoints = computeTimeBonus(state.elapsed);

    const mirrors = state.getMirrors ? state.getMirrors() : [];
    const aligned = Array.isArray(mirrors)
      ? mirrors.filter((m) => m && m.aligned === true).length : 0;
    state.mirrorsAlignedAtEnd = aligned;
    breakdown.mirrorPoints = aligned * CFG.POINTS_MIRROR_ALIGNED;
    breakdown.failedPenalty = state.failedAttempts * CFG.POINTS_PER_FAILED_ATTEMPT;

    breakdown.total =
      breakdown.nodesSafePoints + breakdown.nodesReadyPoints +
      breakdown.marblePoints + breakdown.checkpointPoints +
      breakdown.timePoints + breakdown.mirrorPoints +
      breakdown.uncalibratedPenalty + breakdown.failedPenalty;

    return breakdown;
  }

  function computeMaxPossibleScore() {
    const bridges = state.getBridges ? state.getBridges() : [];
    const mirrors = state.getMirrors ? state.getMirrors() : [];
    const mirrorCount = Array.isArray(mirrors) ? mirrors.length : 0;
    return (
      bridges.length * CFG.POINTS_PER_SAFE_NODE +
      CFG.POINTS_MARBLE_COMPLETE +
      CFG.POINTS_TIME_BONUS_MAX +
      mirrorCount * CFG.POINTS_MIRROR_ALIGNED
    );
  }

  function computeStars(score, maxScore) {
    if (maxScore <= 0) return 0;
    const ratio = score / maxScore;
    if (ratio >= CFG.STAR_3_RATIO) return 3;
    if (ratio >= CFG.STAR_2_RATIO) return 2;
    if (score > 0) return 1;
    return 0;
  }

  function computeGrade(score, maxScore) {
    if (maxScore <= 0) return "C";
    const ratio = score / maxScore;
    if (ratio >= CFG.GRADE_S_RATIO) return "S";
    if (ratio >= CFG.GRADE_A_RATIO) return "A";
    if (ratio >= CFG.GRADE_B_RATIO) return "B";
    return "C";
  }

  // =========================================================================
  // 9. Hints
  // =========================================================================
  function setHint(key, durationMs) {
    const text = EDUCATION.hints[key];
    if (!text) return;
    state.currentHintKey = key;
    state.hintTimer = (durationMs || CFG.HINT_DEFAULT_MS) / 1000;
    if (state.dom.hint && state.dom.hintText) {
      state.dom.hintText.textContent = text;
      state.dom.hint.classList.add("is-visible");
    }
  }

  function clearHint() {
    state.currentHintKey = null;
    state.hintTimer = 0;
    if (state.dom.hint) state.dom.hint.classList.remove("is-visible");
  }

  // =========================================================================
  // 10. Floating score popups
  // =========================================================================
  function spawnScorePop(text, positive) {
    const container = el("game-container") || document.body;
    if (!container) return;
    const pop = document.createElement("div");
    pop.className = "phase17-score-pop " + (positive ? "is-positive" : "is-negative");
    pop.textContent = text;
    pop.style.left = "50%";
    pop.style.top = "46%";
    container.appendChild(pop);
    setTimeout(() => { if (pop.parentNode) pop.parentNode.removeChild(pop); }, 1300);
  }

  // =========================================================================
  // 11. Per-frame update
  // =========================================================================
  function update(dt) {
    if (!state.initialized) return;
    if (state.levelActive) {
      if (state.getElapsed) {
        const e = state.getElapsed();
        if (typeof e === "number" && isFinite(e)) state.elapsed = e;
        else state.elapsed += dt;
      } else {
        state.elapsed += dt;
      }
    }
    if (state.hintTimer > 0) {
      state.hintTimer -= dt;
      if (state.hintTimer <= 0) clearHint();
    }
    refreshNodeLedger();
  }

  // =========================================================================
  // 12. Level complete — summary + persist
  // =========================================================================
  function onLevelComplete() {
    state.levelActive = false;
    const level = state.getLevel ? state.getLevel() : null;
    const levelCode = (level && level.code) ? level.code : (state.levelCode || "LVL-01");
    const breakdown = computeScore();
    const maxScore = computeMaxPossibleScore();
    const stars = computeStars(breakdown.total, maxScore);
    const grade = computeGrade(breakdown.total, maxScore);
    const elapsedSec = state.elapsed;

    const prev = state.progress.levels[levelCode] || {
      bestScore: 0, bestStars: 0, bestTime: Infinity, completed: false, plays: 0, bestGrade: "C"
    };
    prev.plays = (prev.plays || 0) + 1;
    prev.completed = true;
    if (breakdown.total > prev.bestScore) {
      prev.bestScore = breakdown.total;
      prev.bestGrade = grade;
    }
    if (stars > prev.bestStars) prev.bestStars = stars;
    if (elapsedSec < prev.bestTime) prev.bestTime = elapsedSec;
    state.progress.levels[levelCode] = prev;
    state.progress.totalScore = Object.values(state.progress.levels)
      .reduce((sum, l) => sum + (l.bestScore || 0), 0);
    state.progress.lastLevel = levelCode;
    saveProgress();

    state.lastSummary = {
      levelCode,
      breakdown,
      maxScore,
      stars,
      grade,
      elapsedSec,
      failedAttempts: state.failedAttempts,
      bridgesSafe: breakdown.nodesSafe,
      bridgesTotal: (state.getBridges ? state.getBridges().length : 0),
      mirrorsAligned: state.mirrorsAlignedAtEnd,
      mirrorsTotal: state.totalMirrors,
      marbleCompleted: state.marbleCompleted
    };

    renderSummary(state.lastSummary);
    renderProgressBadge();
    return state.lastSummary;
  }

  function onLevelFailed(reason) {
    state.levelActive = false;
    const levelCode = state.levelCode || "LVL-01";
    const prev = state.progress.levels[levelCode] || {
      bestScore: 0, bestStars: 0, bestTime: Infinity, completed: false, plays: 0, bestGrade: "C"
    };
    prev.plays = (prev.plays || 0) + 1;
    state.progress.levels[levelCode] = prev;
    state.progress.lastLevel = levelCode;
    saveProgress();
    return { levelCode, reason: reason || "failed", plays: prev.plays };
  }

  // =========================================================================
  // 13. Summary rendering
  // =========================================================================
  function renderSummary(summary) {
    if (!state.dom.summary) return;

    if (state.dom.summaryGrade) {
      state.dom.summaryGrade.innerHTML =
        `<div class="phase17-grade phase17-grade--${summary.grade.toLowerCase()}">${summary.grade}</div>`;
    }

    if (state.dom.summaryStars) {
      state.dom.summaryStars.innerHTML =
        `<span class="phase17-star-full">${"★".repeat(summary.stars)}</span>` +
        `<span class="phase17-star-empty">${"☆".repeat(3 - summary.stars)}</span>`;
    }

    if (state.dom.summaryScore) {
      state.dom.summaryScore.textContent = `${formatScore(summary.breakdown.total)} pts`;
    }
    if (state.dom.summaryMax) {
      state.dom.summaryMax.textContent =
        `out of ${formatScore(summary.maxScore)} pts · ${formatSeconds(summary.elapsedSec)} elapsed`;
    }

    if (state.dom.summaryBreakdown) {
      const b = summary.breakdown;
      const rows = [
        ["Bridge nodes SAFE", `${b.nodesSafe} × ${CFG.POINTS_PER_SAFE_NODE}`, b.nodesSafePoints],
        ["Bridge nodes READY (uncommitted)", `${b.nodesReady} × ${CFG.POINTS_PER_READY_NODE}`, b.nodesReadyPoints],
        ["Uncalibrated nodes", `${b.nodesUncalibrated} × ${CFG.POINTS_PER_UNCALIBRATED_NODE}`, b.uncalibratedPenalty],
        ["Marble navigation", summary.marbleCompleted ? "Completed" : "Partial", b.marblePoints + b.checkpointPoints],
        ["Time bonus", `${formatSeconds(summary.elapsedSec)} elapsed`, b.timePoints],
        ["Mirrors aligned", `${summary.mirrorsAligned} / ${summary.mirrorsTotal}`, b.mirrorPoints],
        ["Failed attempts", `${summary.failedAttempts} × ${CFG.POINTS_PER_FAILED_ATTEMPT}`, b.failedPenalty]
      ];
      let html = `<h3 class="phase17-breakdown-title">Score Breakdown</h3>`;
      html += rows.map(([label, detail, pts]) => {
        const cls = pts > 0 ? "is-positive" : pts < 0 ? "is-negative" : "is-zero";
        const sign = pts > 0 ? "+" : "";
        return `<div class="phase17-row">
          <span class="phase17-row-label">${label}</span>
          <span class="phase17-row-detail">${detail}</span>
          <span class="phase17-row-points ${cls}">${sign}${formatScore(pts)}</span>
        </div>`;
      }).join("");
      html += `<div class="phase17-row phase17-row--total">
        <span class="phase17-row-label">TOTAL</span>
        <span class="phase17-row-detail">${summary.grade} grade</span>
        <span class="phase17-row-points">${formatScore(b.total)}</span>
      </div>`;
      state.dom.summaryBreakdown.innerHTML = html;
    }

    if (state.dom.summaryEducation) {
      state.dom.summaryEducation.innerHTML =
        renderEducationCard(EDUCATION.micrometer, "micrometer") +
        renderEducationCard(EDUCATION.bridge, "bridge") +
        renderEducationCard(EDUCATION.stars, "stars");
    }

    state.dom.summary.hidden = false;
    state.dom.summary.classList.add("is-visible");
    state.summaryOpen = true;
  }

  function renderEducationCard(content, key) {
    const pts = content.points.map((p) => `<li>${p}</li>`).join("");
    return `<article class="phase17-edu-card" data-edu="${key}">
      <h4 class="phase17-edu-title">${content.title}</h4>
      <p class="phase17-edu-summary">${content.summary}</p>
      <ul class="phase17-edu-list">${pts}</ul>
      <p class="phase17-edu-formula"><code>${content.formula}</code></p>
      <p class="phase17-edu-tip"><strong>Tip:</strong> ${content.tip}</p>
    </article>`;
  }

  function hideSummary() {
    if (state.dom.summary) {
      state.dom.summary.hidden = true;
      state.dom.summary.classList.remove("is-visible");
    }
    state.summaryOpen = false;
  }

  // =========================================================================
  // 14. Progress badge
  // =========================================================================
  function renderProgressBadge() {
    if (!state.dom.progressBadge) return;
    const levels = state.progress.levels || {};
    const completed = Object.values(levels).filter((l) => l.completed).length;
    const stars = Object.values(levels).reduce((s, l) => s + (l.bestStars || 0), 0);
    state.dom.progressBadge.textContent =
      `${completed} / 5 Sectors · ${stars} ★ · ${formatScore(state.progress.totalScore)} pts`;
  }

  // =========================================================================
  // 15. Standalone education modal
  // =========================================================================
  function openEducationModal() {
    if (!state.dom.educationModal || !state.dom.educationBody) return;
    state.dom.educationBody.innerHTML =
      renderEducationCard(EDUCATION.micrometer, "micrometer") +
      renderEducationCard(EDUCATION.bridge, "bridge") +
      renderEducationCard(EDUCATION.stars, "stars");
    state.dom.educationModal.hidden = false;
    state.dom.educationModal.classList.add("is-visible");
    state.educationOpen = true;
  }

  function closeEducationModal() {
    if (!state.dom.educationModal) return;
    state.dom.educationModal.hidden = true;
    state.dom.educationModal.classList.remove("is-visible");
    state.educationOpen = false;
  }

  // =========================================================================
  // 16. Public API
  // =========================================================================
  function getProgress() { return state.progress; }
  function getLastSummary() { return state.lastSummary; }
  function getCurrentScore() { return computeScore(); }
  function getStarsForLevel(levelCode) {
    const l = state.progress.levels[levelCode];
    return l ? l.bestStars : 0;
  }
  function isLevelCompleted(levelCode) {
    const l = state.progress.levels[levelCode];
    return Boolean(l && l.completed);
  }

  globalScope.ScoringEducation = {
    CFG,
    EDUCATION,
    attach,
    update,
    onLevelStart,
    onLevelRestart,
    onLevelComplete,
    onLevelFailed,
    onMarbleFall,
    onMarbleCheckpoint,
    onMarbleGoal,
    onMirrorAligned,
    setHint,
    clearHint,
    getProgress,
    getLastSummary,
    getCurrentScore,
    getStarsForLevel,
    isLevelCompleted,
    openEducationModal,
    closeEducationModal,
    hideSummary,
    computeScore,
    computeStars,
    loadProgress,
    saveProgress,
    resetProgress
  };

  // Load persisted progress immediately so badges are correct before attach.
  loadProgress();
})(window);