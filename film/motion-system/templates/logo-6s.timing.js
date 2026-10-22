/*
 * 6-second logo reveal: darkness, the thread arrives, draws the "//" mark, underlines the wordmark,
 * and the tagline and URL follow. The mark completes on beat 5 (3.0 s); the lockup then holds 3.0 s.
 */
(function (root) {
  const timing = {
    id: "logo-6s",
    duration: 6.0,
    cues: {
      signature: [1.0, 3.0], // approach starts off-screen at 1.0; the mark is complete at 3.0
      tagline: 3.3,
      cta: 3.6,
    },
    sync: [["first stroke", 1.882], ["second stroke", 2.27], ["the mark completes", 3.0]],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = timing;
  else ((root.OrvixMotion = root.OrvixMotion || {}).timings = root.OrvixMotion.timings || {})["logo-6s"] = timing;
})(typeof self !== "undefined" ? self : this);
