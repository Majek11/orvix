/*
 * Pure timing helpers shared by the picture (browser) and the sound (Node), so that every sound
 * belongs to the frame of its event. No DOM here.
 */
(function (root) {
  /**
   * Typing schedule for lines of code: each line starts when the previous finishes (+gap), at
   * deterministic, slightly uneven speeds. Returns [{line, text, start, cps, end}].
   */
  function typing(lines, start, { cps = [96, 118, 128, 108, 120], gap = 0.06 } = {}) {
    let t = start;
    return lines.map((text, i) => {
      const speed = cps[i % cps.length];
      const item = { line: i, text, start: t, cps: speed, end: t + text.length / speed };
      t = item.end + gap;
      return item;
    });
  }
  /** Times of audible key presses for a schedule: every other non-space character. */
  function keyTimes(schedule) {
    const out = [];
    for (const s of schedule) for (let c = 0; c < s.text.length; c++) if (s.text[c] !== " " && c % 2 === 0) out.push(s.start + c / s.cps);
    return out;
  }
  /** Number of characters of a line visible at t. */
  const typed = (t, s) => Math.max(0, Math.min(s.text.length, Math.floor((t - s.start) * s.cps)));
  /** Beat grid helper: time of beat k at the given tempo. */
  const beat = (k, bpm = 100) => (k * 60) / bpm;

  /**
   * The brand signature's thread keys: approach → first stroke → pen lift → second stroke → drop →
   * underline, complete exactly at `resolve` (the musical resolution). Proportions are the approved
   * launch film's (approach at 15.7 s, complete at 17.4 s). Indices are offset by the route index of
   * the approach point.
   */
  function signature(start, resolve, offset = 0) {
    const F = [0, 0.441, 0.588, 0.635, 0.765, 0.812, 1];
    const at = (i) => start + (resolve - start) * F[i], o = (i) => offset + i;
    const ease = ["inOut", "inOut", "linear", "inOut", "linear", "out"];
    return {
      head: ease.map((e, i) => [at(i), at(i + 1), o(i), o(i + 1), e]),
      // After the resolution the thread lets go of the strokes: the solid mark and underline remain.
      tail: [[resolve + 0.05, resolve + 0.55, o(1), o(5), "inOut"]],
      underline: [at(5), at(6)],
      strokes: [at(1), at(3)], // the two strokes start here (sound: stroke ticks)
    };
  }

  const schedule = { typing, keyTimes, typed, beat, signature };
  if (typeof module !== "undefined" && module.exports) module.exports = schedule;
  else (root.OrvixMotion = root.OrvixMotion || {}).schedule = schedule;
})(typeof self !== "undefined" ? self : this);
