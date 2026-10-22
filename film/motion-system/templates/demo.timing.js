/*
 * Demo reel timing: several primitives working together on one real engineering problem
 * (TASK-242, transactions stuck in PENDING). Shared by the composition and the score.
 */
(function (root) {
  const timing = {
    id: "demo",
    duration: 13.6,
    code: [
      "@Scheduled(fixedDelay = 60_000)",
      "void reconcilePending() {",
      "  for (var tx : transactions.pendingOlderThan(Duration.ofMinutes(15)))",
      "    tx.settle(bank.status(tx.reference()));",
      "}",
    ],
    cues: {
      headline: 0.35,
      threadBirth: 1.15,
      system: 1.75,
      boundary: [2.75, 3.75],
      reconcile: 4.0, // the reconciliation job appears (dashed: to be built)
      resolve: 4.75, // PENDING → SETTLED
      toCode: [5.2, 6.1],
      typing: 6.0,
      annotation: 8.55,
      focus: [8.85, 9.8],
      converge: [9.6, 10.15],
      signature: [10.15, 11.4], // the mark is complete at 11.4 (≥ 2 s hold after)
      end: 13.6,
    },
    // Head of the thread along its route: [t0, t1, from, to, ease] (route documented in demo.js).
    head: [
      [1.15, 1.6, 0, 1, "inOut"], // underline
      [1.6, 2.45, 1, 3, "inOut"], // down to the system
      [2.75, 3.75, 3, 6, "inOut"], // around the Payment Service boundary
      [3.85, 4.5, 6, 8, "inOut"], // to the transactions row
      [5.3, 6.0, 8, 10, "inOut"], // to the code
      [8.2, 8.55, 10, 12, "out"], // marks the call, reaches the annotation
      [9.65, 10.15, 12, 13, "inOut"], // converges toward the brand; the signature keys follow (brand.keys)
    ],
    tail: [
      [5.2, 6.2, 0, 8, "inOut"],
      [9.6, 10.2, 8, 12, "inOut"],
    ],
    // Transient sounds and the picture events they belong to (checked by scripts/sync_check.js).
    sync: [
      ["thread is born", 1.15],
      ["reconciliation job appears", 4.0],
      ["row resolves", 4.75],
      ["review annotation", 8.55],
      ["the mark completes", 11.4],
    ],
    // Captions naming each primitive while it is on screen (screen space, bottom-left).
    captions: [
      [0.35, "Editorial headline reveal"],
      [1.15, "Text becomes geometry · the thread"],
      [1.75, "Connected components · dependency paths"],
      [2.75, "System boundary"],
      [4.0, "Initial to resolved state"],
      [5.2, "Line-guided scene transformation"],
      [6.0, "Controlled code appearance"],
      [8.2, "Review annotation · connector"],
      [8.85, "Focus on one detail"],
      [9.6, "Converging into the brand reveal"],
    ],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = timing;
  else ((root.OrvixMotion = root.OrvixMotion || {}).timings = root.OrvixMotion.timings || {}).demo = timing;
})(typeof self !== "undefined" ? self : this);
