/*
 * Typography primitives: editorial headlines, technical labels, controlled code appearance, and
 * text that becomes geometry (see OrvixMotion.anchor.underline in thread.js).
 */
(function () {
  const OM = window.OrvixMotion;
  const T = OM.tokens;

  /**
   * An editorial headline. `lines` is a string or an array of lines. Words are wrapped in .om-w so
   * reveal() can stagger them. size: "headline" (one line per scene) or "display" (opening statement).
   */
  function headline(lines, { size = "headline", id } = {}) {
    const el = OM.h("div", { class: `om-title om-${size}`, id });
    for (const [i, text] of [].concat(lines).entries()) {
      const line = OM.h("div", { class: "om-line", id: id ? `${id}-l${i + 1}` : null });
      text.split(" ").forEach((w, k, all) => {
        line.append(OM.h("span", { class: "om-w", text: w }));
        if (k < all.length - 1) line.append(" ");
      });
      el.append(line);
    }
    return el;
  }
  /** Words rise and appear in order. Exit is by camera/parallax motion, never by fading. */
  function reveal(el, t, at, { stagger = T.motion.wordStagger, dur = T.motion.wordReveal, rise = T.motion.wordRise } = {}) {
    el.querySelectorAll(".om-w").forEach((w, i) => {
      const p = OM.ramp(t, at + i * stagger, at + i * stagger + dur, "out");
      w.style.opacity = p;
      w.style.transform = `translateY(${((1 - p) * rise).toFixed(3)}em)`;
    });
  }
  /** Time at which a headline is fully revealed (for hold-time checks). */
  const revealEnd = (el, at, { stagger = T.motion.wordStagger, dur = T.motion.wordReveal } = {}) =>
    at + (el.querySelectorAll(".om-w").length - 1) * stagger + dur;

  /** Technical monospace label: ENGINEERING CONTEXT, file names, timestamps. */
  const label = (text, { on = "light", cls = "" } = {}) => OM.h("div", { class: `om-label om-label-${on} ${cls}`, text });
  /** Monospace chip: "Intermediate · 60 min", "Iteration 2". */
  const chip = (text, { on = "light", cls = "" } = {}) => OM.h("span", { class: `om-chip om-chip-${on} ${cls}`, text });

  // ── code ───────────────────────────────────────────────────────────────────
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const KW = "var|return|new|if|else|public|private|final|class|void|try|catch|throw";
  function tokens(line) {
    const out = [];
    const re = new RegExp(`("[^"]*")|(@\\w+)|\\b(${KW})\\b|([(){};.,!<>=+\\-])|([^"@(){};.,!<>=+\\-]+?)(?=$|"|@|[(){};.,!<>=+\\-]|\\b(?:${KW})\\b)`, "g");
    let m;
    while ((m = re.exec(line))) {
      if (m[0] === "") { re.lastIndex++; continue; }
      out.push([m[1] ? "s" : m[2] ? "a" : m[3] ? "k" : m[4] ? "p" : "", m[0]]);
    }
    return out;
  }
  /** Syntax-coloured HTML for the first n characters of a line (restrained palette from the tokens). */
  function html(line, n = Infinity) {
    let left = n, out = "";
    for (const [cls, text] of tokens(line)) {
      if (left <= 0) break;
      const part = text.slice(0, left);
      left -= part.length;
      out += cls ? `<span class="om-${cls}">${esc(part)}</span>` : esc(part);
    }
    return out;
  }
  const cursorHTML = (h = 34) => `<span class="om-cursor" style="height:${h}px"></span>`;
  /** Cursor opacity: solid while typing, blinking when idle, gone after `hideAt`. */
  function cursorAlpha(t, schedule, { on = 0, hideAt = Infinity } = {}) {
    if (t < on) return 0;
    const fade = 1 - OM.ramp(t, hideAt, hideAt + 0.25);
    const typing = schedule.some((s) => t >= s.start && t < s.end + 0.08);
    return (typing ? 1 : (t - on) % T.motion.cursorBlink < T.motion.cursorBlink / 2 ? 1 : 0.15) * fade;
  }
  /**
   * Types a code block into `el` at time t from a schedule (OrvixMotion.schedule.typing), with the
   * cursor at the typing position. Pass cursor: false once the cursor has moved elsewhere.
   */
  function typeInto(el, t, schedule, { cursor = true, cursorHeight } = {}) {
    let cur = 0;
    const lines = schedule.map((s) => {
      if (t >= s.start) cur = s.line;
      return html(s.text, OM.schedule.typed(t, s));
    });
    if (cursor) lines[cur] += cursorHTML(cursorHeight);
    el.innerHTML = lines.join("\n");
    return lines;
  }

  OM.headline = headline;
  OM.reveal = reveal;
  OM.revealEnd = revealEnd;
  OM.label = label;
  OM.chip = chip;
  OM.code = { tokens, html, esc, cursorHTML, cursorAlpha, typeInto };
})();
