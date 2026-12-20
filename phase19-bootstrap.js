/**
 * phase19-bootstrap.js
 * -----------------------------------------------------------------------------
 * Auto-bootstraps Phase19 after the main game loop is running.
 * Runs the self-test suite once, ~1.5s after load (gives modules time to
 * initialize), then leaves the perf monitor running in the background
 * (Ctrl+Shift+P to show, Ctrl+Shift+T to re-run tests).
 */

(function bootstrapPhase19(globalScope) {
  "use strict";

  function boot() {
    if (!globalScope.Phase19) {
      console.warn("[Phase19] module missing — check script order");
      return;
    }
    globalScope.Phase19.attach();
    if (!globalScope.Phase19._autoTestDone) {
      globalScope.Phase19._autoTestDone = true;
      setTimeout(() => {
        try {
          globalScope.Phase19.runAllTests();
        } catch (e) {
          console.error("[Phase19] auto-test threw:", e);
        }
      }, 1500);
    }
  }

  if (document.readyState === "complete" || document.readyState === "interactive") {
    setTimeout(boot, 0);
  } else {
    globalScope.addEventListener("DOMContentLoaded", () => setTimeout(boot, 0));
  }
})(window);