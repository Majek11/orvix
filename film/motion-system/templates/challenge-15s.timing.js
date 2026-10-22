/*
 * 15-second engineering challenge preview: TASK-242 (seed data). The failure first (a synchronous call
 * to the banking partner dies mid-request; the transaction stays PENDING), then the real challenge
 * screen, one section in focus at a time, then the brand. Previews the problem; never the solution.
 */
(function (root) {
  const timing = {
    id: "challenge-15s",
    duration: 15.0,
    cues: {
      label: 0.2,
      headline: 0.35,
      underline: [1.2, 1.65],
      system: 1.7,
      boundary: [2.5, 3.4],
      failure: 3.55, // Payment Service: the process dies mid-request
      pending: [3.8, 4.5], // the line marks the stuck rows
      panelEnter: [5.0, 6.2],
      title: 6.55, // the margin rule reaches the challenge title
      focusBusiness: [7.1, 8.7],
      focusRequirements: [8.7, 10.7],
      panelExit: [11.0, 11.8],
      signature: [11.3, 12.6],
      tagline: 12.9,
      cta: 13.2,
    },
    head: [
      [1.2, 1.65, 0, 1, "inOut"], // under the headline
      [1.65, 2.5, 1, 3, "inOut"], // down to the system
      [2.5, 3.4, 3, 6, "inOut"], // around the Payment Service boundary
      [3.8, 4.5, 6, 8, "inOut"], // down the side, under the PENDING rows
      [5.2, 6.55, 8, 10, "inOut"], // across to the challenge, up the margin to the title
      [7.1, 7.5, 10, 11, "inOut"], // margin rule: business context
      [8.7, 9.2, 11, 12, "inOut"], // margin rule: requirements
      [10.9, 11.3, 12, 13, "inOut"], // down to the brand's baseline
    ],
    tail: [[5.2, 6.4, 0, 8, "inOut"], [10.7, 11.45, 8, 12.6, "inOut"]], // let go before the panel leaves
    sync: [["failure", 3.55], ["challenge opens", 5.6], ["the mark completes", 12.6]],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = timing;
  else ((root.OrvixMotion = root.OrvixMotion || {}).timings = root.OrvixMotion.timings || {})["challenge-15s"] = timing;
})(typeof self !== "undefined" ? self : this);
