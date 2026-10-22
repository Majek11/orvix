/*
 * 10-second feature announcement: Orvix Meet. The headline becomes the thread, the Meet room rises into
 * view, the mentor joins, the line moves to the review the session is about, the room folds into the
 * line and the brand closes. (Meet is implemented in the product; it needs LiveKit credentials to run.)
 */
(function (root) {
  const timing = {
    id: "feature-10s",
    duration: 10.0,
    shared: [
      '@PostMapping("/api/v1/charge")',
      'ChargeResponse charge(@RequestHeader("Idempotency-Key")',
      "                      String key, ChargeRequest req) {",
      "  if (!idempotency.reserve(key))",
      "      return idempotency.awaitResponse(key);",
      "  return chargeOnce(key, req);",
      "}",
    ],
    cues: {
      label: 0.2,
      headline: 0.35,
      underline: [1.25, 1.75],
      roomEnter: [1.9, 3.0],
      join: 3.4, // the mentor tile lights as the line reaches it
      focusMentor: [3.4, 4.7],
      review: 5.1, // the line reaches the review the session is about
      focusReview: [5.5, 6.8],
      collapse: [6.6, 7.3],
      signature: [6.9, 8.0],
      tagline: 8.3,
      cta: 8.55,
    },
    head: [
      [1.25, 1.75, 0, 1, "inOut"], // under the headline
      [1.9, 3.4, 1, 4, "inOut"], // down, over the room, down the gap to the mentor tile
      [4.6, 5.1, 4, 5, "inOut"], // on down to the review
      [5.1, 5.5, 5, 6, "out"], // underlines the review
      [6.6, 6.9, 6, 7, "inOut"], // alone, toward the mark
    ],
    tail: [[6.7, 7.5, 0, 6, "inOut"]],
    sync: [["mentor joins", 3.4], ["review in focus", 5.5], ["the mark completes", 8.0]],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = timing;
  else ((root.OrvixMotion = root.OrvixMotion || {}).timings = root.OrvixMotion.timings || {})["feature-10s"] = timing;
})(typeof self !== "undefined" ? self : this);
