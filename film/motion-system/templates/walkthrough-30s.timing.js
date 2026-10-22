/*
 * 30-second product walkthrough: one real challenge (TASK-241) from start to finish, in four chapters
 * with a progress rail: 01 Practice (the challenge), 02 Build (code typed and submitted),
 * 03 Review (a concern, iteration 2), 04 Mentor session (Orvix Meet), then the brand.
 */
(function (root) {
  const timing = {
    id: "walkthrough-30s",
    duration: 30.0,
    code: [
      { id: "w-l0", text: '@PostMapping("/api/v1/charge")' },
      { id: "w-l1", text: 'ChargeResponse charge(@RequestHeader("Idempotency-Key") String key,' },
      { id: "w-l2", text: "                      @RequestBody ChargeRequest req) {" },
      { id: "w-b1", text: "  return idempotency.findResponse(key)" },
      { id: "w-b2", text: "      .orElseGet(() -> chargeOnce(key, req));" },
      { id: "w-l6", text: "}" },
    ],
    iteration2: ["  if (!idempotency.reserve(key))", "      return idempotency.awaitResponse(key);", "  return chargeOnce(key, req);"],
    chapters: [
      ["01", "Practice", 2.4, 8.4],
      ["02", "Build", 8.4, 14.0],
      ["03", "Review", 14.0, 19.6],
      ["04", "Mentor session", 19.6, 24.8],
    ],
    cues: {
      label: 0.2,
      headline: 0.35,
      rail: 1.4,
      panelEnter: [2.2, 3.4],
      boundary: [4.2, 5.2],
      redis: 5.4,
      focusRequirement: [6.3, 8.2],
      panelExit: [8.3, 9.2],
      typing: 9.4,
      submit: 12.9,
      annotation: 15.0,
      improve: [17.0, 17.6],
      resolved: 17.8,
      roomEnter: [19.6, 20.6],
      join: 21.0,
      focusReview: [22.4, 24.0],
      collapse: [24.4, 25.1],
      signature: [25.0, 27.0],
      tagline: 27.3,
      cta: 27.6,
    },
    head: [
      [1.3, 1.75, 0, 1, "inOut"], // under the headline
      [2.7, 4.2, 1, 5, "inOut"], // over the challenge, down its margin to Payment Service
      [4.2, 5.2, 5, 8, "inOut"], // around its boundary
      [5.2, 5.4, 8, 9, "out"], // to Redis: the component the fix needs
      [5.8, 6.5, 9, 12, "inOut"], // back to the margin, bracket beside requirement 2
      [8.4, 9.3, 12, 15, "inOut"], // out below it, to the code
      [14.4, 15.0, 15, 17, "inOut"], // under the findResponse lines, to the review
      [19.4, 21.0, 17, 20, "inOut"], // over the room, down the gap to the mentor
      [21.6, 22.4, 20, 22, "inOut"], // down to the review it is about, under it
      [24.4, 24.8, 22, 23, "inOut"], // alone, toward the mark
    ],
    // The thread lets go after each chapter (and before the chapter rail could be crossed).
    tail: [[8.6, 9.6, 0, 15, "inOut"], [19.4, 20.5, 15, 21, "inOut"], [24.5, 25.4, 21, 22, "inOut"]],
    sync: [["Redis connected", 5.4], ["submitted", 12.9], ["review annotation", 15.0], ["mentor joins", 21.0], ["the mark completes", 27.0]],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = timing;
  else ((root.OrvixMotion = root.OrvixMotion || {}).timings = root.OrvixMotion.timings || {})["walkthrough-30s"] = timing;
})(typeof self !== "undefined" ? self : this);
