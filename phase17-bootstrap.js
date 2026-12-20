/**
 * phase17-bootstrap.js — Wires ScoringEducation into the running game.
 */
(function bootstrapPhase17(globalScope) {
  "use strict";

  function tryHook() {
    const SE = globalScope.ScoringEducation;
    if (!SE) return false;

    const host = {
      getLevel: globalScope.Levels && globalScope.Levels.getCurrent
        ? () => globalScope.Levels.getCurrent()
        : (typeof globalScope.getCurrentLevel === "function" ? globalScope.getCurrentLevel : null),
      getLevelIndex: globalScope.Levels && globalScope.Levels.getIndex
        ? () => globalScope.Levels.getIndex() : null,
      getBridges: globalScope.AdjustableBridge && globalScope.AdjustableBridge.getBridges
        ? () => globalScope.AdjustableBridge.getBridges() : null,
      getMirrors: globalScope.Mirrors && globalScope.Mirrors.getMirrors
        ? () => globalScope.Mirrors.getMirrors() : null,
      getMarbleSnapshot: globalScope.Marble && globalScope.Marble.getSnapshot
        ? () => globalScope.Marble.getSnapshot() : null,
      getElapsed: globalScope.GameState && typeof globalScope.GameState.elapsed === "number"
        ? () => globalScope.GameState.elapsed
        : (typeof globalScope.getElapsed === "function" ? globalScope.getElapsed : null),
      getLives: globalScope.GameState && typeof globalScope.GameState.lives === "number"
        ? () => globalScope.GameState.lives
        : (typeof globalScope.getLives === "function" ? globalScope.getLives : null)
    };

    SE.attach(host);

    if (globalScope.GameEvents && typeof globalScope.GameEvents.on === "function") {
      globalScope.GameEvents.on("level:start", (p) => SE.onLevelStart(p && p.code ? p.code : null));
      globalScope.GameEvents.on("level:restart", () => SE.onLevelRestart());
      globalScope.GameEvents.on("level:complete", () => SE.onLevelComplete());
      globalScope.GameEvents.on("level:failed", (p) => SE.onLevelFailed(p && p.reason));
      globalScope.GameEvents.on("marble:fall", () => SE.onMarbleFall());
      globalScope.GameEvents.on("marble:checkpoint", () => SE.onMarbleCheckpoint());
      globalScope.GameEvents.on("marble:goal", () => SE.onMarbleGoal());
      globalScope.GameEvents.on("mirror:aligned", () => SE.onMirrorAligned());
    } else {
      wrapIfExists(globalScope, "onLevelComplete", () => SE.onLevelComplete());
      wrapIfExists(globalScope, "onLevelFailed", (r) => SE.onLevelFailed(r));
      wrapIfExists(globalScope, "onMarbleFall", () => SE.onMarbleFall());
      wrapIfExists(globalScope, "onMarbleGoal", () => SE.onMarbleGoal());
      wrapIfExists(globalScope, "onLevelStart", (c) => SE.onLevelStart(c));
      wrapIfExists(globalScope, "onLevelRestart", () => SE.onLevelRestart());
    }

    enhanceLevelSelectCards();

    let lastTs = performance.now();
    function tick(ts) {
      const dt = Math.min(0.1, (ts - lastTs) / 1000);
      lastTs = ts;
      try { SE.update(dt); } catch (_e) { /* ignore */ }
      globalScope.requestAnimationFrame(tick);
    }
    globalScope.requestAnimationFrame(tick);

    return true;
  }

  function wrapIfExists(scope, name, after) {
    const orig = scope[name];
    if (typeof orig !== "function") return;
    scope[name] = function wrapped() {
      const result = orig.apply(this, arguments);
      try { after.apply(null, arguments); } catch (_e) { /* ignore */ }
      return result;
    };
  }

  function enhanceLevelSelectCards() {
    const SE = globalScope.ScoringEducation;
    if (!SE) return;
    const grid = document.getElementById("level-cards-grid");
    if (!grid) return;
    function decorate() {
      const cards = grid.querySelectorAll("[data-level-code], .level-card");
      cards.forEach((card) => {
        const code = card.getAttribute("data-level-code") ||
          card.getAttribute("data-code") ||
          (card.dataset && card.dataset.levelCode) || null;
        if (!code) return;
        if (card.querySelector(".phase17-level-stars")) return;
        const stars = SE.getStarsForLevel(code);
        const strip = document.createElement("span");
        strip.className = "phase17-level-stars";
        strip.setAttribute("aria-label", `${stars} of 3 stars`);
        strip.innerHTML =
          `<span class="full">${"★".repeat(stars)}</span>` +
          `<span class="empty">${"☆".repeat(3 - stars)}</span>`;
        card.appendChild(strip);
      });
    }
    decorate();
    if (typeof MutationObserver !== "undefined") {
      const observer = new MutationObserver(() => decorate());
      observer.observe(grid, { childList: true, subtree: true });
    }
  }

  if (!tryHook()) {
    let attempts = 0;
    const timer = globalScope.setInterval(() => {
      attempts += 1;
      if (tryHook() || attempts > 40) globalScope.clearInterval(timer);
    }, 100);
  }
})(window);