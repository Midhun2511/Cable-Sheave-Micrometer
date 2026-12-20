/**
 * phase18-bootstrap.js
 * -----------------------------------------------------------------------------
 * Wires Phase 18 into the game loop by proxying the existing canvas renderer
 * and update loop if possible. Falls back to its own RAF loop (in phase18.js).
 */

(function bootstrapPhase18(globalScope) {
  "use strict";

  function hookExistingLoop() {
    const P18 = globalScope.Phase18;
    if (!P18 || !P18.render) return false;

    // Wrap Script's main render if accessible
    const canvas = document.getElementById("game-canvas");
    if (!canvas || !canvas.getContext) return false;

    // We use a render-intercept trick: wrap the 2D context's clearRect/present
    // so we can draw overlays after the game draws each frame.
    const ctx = canvas.getContext("2d");
    if (!ctx || ctx.__phase18RenderHooked) return true;
    ctx.__phase18RenderHooked = true;

    // Monkey-patch fillRect(0,0,w,h) or the final composite — better approach:
    // simply track via requestAnimationFrame to render overlay after main draw
    // by scheduling our overlay with a slight delay. Since both use RAF,
    // ordering depends on registration. We register our own RAF hook that runs
    // after the game's by using a microtask-style defer.
    let overlayPending = false;
    function drawOverlay() {
      if (overlayPending) return;
      overlayPending = true;
      requestAnimationFrame(() => {
        overlayPending = false;
        try {
          const c = canvas.getContext("2d");
          if (!c) return;
          // Only draw particle overlays on top of whatever the game drew
          P18.render(c, { paused: false });
        } catch (_e) {}
      });
    }
    globalScope.__phase18DrawOverlay = drawOverlay;

    // The game loop in script.js likely calls ctx.clearRect + draws everything.
    // Our RAF runs separately; since we draw on top of the same canvas, the
    // particle overlay appears correctly as long as our RAF is scheduled after
    // the game's. RAF callbacks execute in registration order, so we use
    // setInterval at ~60fps as a reliable fallback ordering.
    setInterval(drawOverlay, 1000 / 60);
    return true;
  }

  function attachHost() {
    const P18 = globalScope.Phase18;
    if (!P18) return;
    const host = {
      getLevel: () => {
        try { return globalScope.AdjustableBridge ? null : null; } catch (_e) { return null; }
      },
      getWindForceAt: (x, t) => {
        try {
          if (globalScope.Wind && typeof globalScope.Wind.getForceAt === "function") {
            return globalScope.Wind.getForceAt(x, t);
          }
          if (globalScope.getWindForceAt) return globalScope.getWindForceAt(x, t);
        } catch (_e) {}
        return 0;
      },
      getBridges: () => {
        try {
          if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.getBridges) {
            return globalScope.AdjustableBridge.getBridges();
          }
        } catch (_e) {}
        return [];
      }
    };
    P18.attach(host);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      attachHost();
      hookExistingLoop();
    });
  } else {
    attachHost();
    hookExistingLoop();
  }
})(window);