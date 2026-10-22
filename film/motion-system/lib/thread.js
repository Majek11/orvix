/*
 * The engineering thread — Orvix's continuous line.
 *
 * One line runs through a video. It is routed through anchors that are measured on screen every frame
 * (getBoundingClientRect), so it stays attached to interface elements whatever the camera, perspective
 * or layout does. A head draws it forward; a tail lets go of what is finished. Corners are rounded,
 * except where an anchor is `sharp` (logo strokes). An anchor with `gap: true` lifts the pen.
 *
 * Purpose, not decoration: the thread should always connect two meaningful things (a cause and its
 * consequence, a problem and its fix, the work and the person discussing it).
 */
(function () {
  const OM = window.OrvixMotion;
  const T = OM.tokens;

  // ── anchors: functions returning a screen point [x, y] ──────────────────────
  const rect = (sel) => OM.$(sel).getBoundingClientRect();
  const side = (r, s, axis) =>
    axis === "x" ? (s === "left" ? r.left : s === "right" ? r.right : r.left + r.width / 2)
      : (s === "top" ? r.top : s === "bottom" ? r.bottom : r.top + r.height / 2);
  /** x of an element's left/mid/right edge (+dx). */
  const X = (sel, dx = 0, s = "mid") => () => side(rect(sel), s, "x") + dx;
  /** y of an element's top/mid/bottom edge (+dy). */
  const Y = (sel, dy = 0, s = "mid") => () => side(rect(sel), s, "y") + dy;
  /** Centre of an element (use tiny .om-anchor elements for exact points). */
  const P = (sel) => () => { const r = rect(sel); return [r.left + r.width / 2, r.top + r.height / 2]; };
  /** Combine an x from one source and a y from another: the basis of orthogonal routing. */
  const XY = (fx, fy) => () => [fx(), fy()];
  /**
   * Text → geometry: the underline of a text element as two anchors, `offset` px below its last line.
   * The line can arrive at `start`, run under the text, and leave from `end`.
   */
  function underline(sel, offset = 18) {
    return { start: XY(X(sel, 0, "left"), Y(sel, offset, "bottom")), end: XY(X(sel, 0, "right"), Y(sel, offset, "bottom")) };
  }
  /** Corners of an element's boundary, `pad` px outside it: tl, tr, br, bl (for tracing a system boundary). */
  function corners(sel, pad = T.thread.offset) {
    return {
      tl: XY(X(sel, -pad, "left"), Y(sel, -pad, "top")),
      tr: XY(X(sel, pad, "right"), Y(sel, -pad, "top")),
      br: XY(X(sel, pad, "right"), Y(sel, pad, "bottom")),
      bl: XY(X(sel, -pad, "left"), Y(sel, pad, "bottom")),
    };
  }

  /**
   * Creates a thread in an <svg> overlay covering the frame.
   *   route: [{ at: () => [x, y], sharp?, gap? }, …]  (gap: no stroke from the previous anchor)
   *   head / tail: [[t0, t1, fromIndex, toIndex, easeName], …]  (indices may be fractional)
   * Returns { draw(t) → head point | null }.
   */
  function thread(svg, { route, head, tail = [], radius = T.thread.cornerRadius, fadeHeadAt = null }) {
    const ns = "http://www.w3.org/2000/svg";
    svg.classList.add("om-thread");
    const mk = (tag, cls, attrs = {}) => {
      const el = document.createElementNS(ns, tag);
      el.setAttribute("class", cls);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      svg.append(el);
      return el;
    };
    if (!svg.querySelector("#om-glow")) {
      svg.insertAdjacentHTML("afterbegin", `<defs><filter id="om-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${T.thread.glowBlur}"/></filter></defs>`);
    }
    const glow = mk("path", "om-thread-glow");
    const line = mk("path", "om-thread-line");
    const dotGlow = mk("circle", "om-thread-head-glow", { r: T.thread.headGlowRadius });
    const dot = mk("circle", "om-thread-head", { r: T.thread.headRadius });
    const H = head.map(([a, b, u0, u1, e]) => [a, b, u0, u1, OM.E(e)]);
    const TL = tail.map(([a, b, u0, u1, e]) => [a, b, u0, u1, OM.E(e)]);

    function along(keys, t, cum, before) {
      const Lu = (u) => { const i = Math.min(Math.floor(u), cum.length - 2); return cum[i] + (cum[i + 1] - cum[i]) * (u - i); };
      if (!keys.length) return { s: 0, moving: false };
      if (t < keys[0][0]) return { s: before ?? Lu(keys[0][2]), moving: false };
      let s = Lu(keys[0][2]), moving = false;
      for (const [t0, t1, u0, u1, e] of keys) {
        if (t >= t1) s = Lu(u1);
        else if (t >= t0) { s = OM.lerp(Lu(u0), Lu(u1), e((t - t0) / (t1 - t0))); moving = true; }
      }
      return { s, moving };
    }

    function draw(t) {
      const pts = route.map((r) => r.at());
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const hd = along(H, t, cum, -1);
      if (hd.s < 0) {
        line.setAttribute("d", ""); glow.setAttribute("d", "");
        dot.style.opacity = dotGlow.style.opacity = 0;
        return null;
      }
      const tl = along(TL, t, cum, 0);
      const s0 = Math.min(tl.s, hd.s), s1 = hd.s;
      const subpaths = [];
      let cur = null;
      for (let i = 1; i < pts.length; i++) {
        const a = cum[i - 1], b = cum[i];
        if (b <= s0 || a >= s1) continue;
        const p0 = pts[i - 1], p1 = pts[i], len = b - a || 1;
        const from = OM.clamp((s0 - a) / len), to = OM.clamp((s1 - a) / len);
        if (route[i].gap) { cur = null; continue; }
        const q0 = [OM.lerp(p0[0], p1[0], from), OM.lerp(p0[1], p1[1], from)];
        const q1 = [OM.lerp(p0[0], p1[0], to), OM.lerp(p0[1], p1[1], to)];
        if (!cur) { cur = [{ p: q0, sharp: true }]; subpaths.push(cur); }
        cur.push({ p: q1, sharp: to < 1 || !!route[i].sharp });
      }
      let d = "";
      const f = (v) => v.toFixed(2);
      for (const sp of subpaths) {
        d += `M${f(sp[0].p[0])} ${f(sp[0].p[1])}`;
        for (let k = 1; k < sp.length; k++) {
          const v = sp[k].p;
          if (k < sp.length - 1 && !sp[k].sharp) {
            const pr = sp[k - 1].p, nx = sp[k + 1].p;
            const l1 = Math.hypot(v[0] - pr[0], v[1] - pr[1]), l2 = Math.hypot(nx[0] - v[0], nx[1] - v[1]);
            const r = Math.min(radius, l1 / 2, l2 / 2);
            if (r > 0.5) {
              const a = [v[0] - ((v[0] - pr[0]) / l1) * r, v[1] - ((v[1] - pr[1]) / l1) * r];
              const b = [v[0] + ((nx[0] - v[0]) / l2) * r, v[1] + ((nx[1] - v[1]) / l2) * r];
              d += ` L${f(a[0])} ${f(a[1])} Q${f(v[0])} ${f(v[1])} ${f(b[0])} ${f(b[1])}`;
              continue;
            }
          }
          d += ` L${f(v[0])} ${f(v[1])}`;
        }
      }
      line.setAttribute("d", d);
      glow.setAttribute("d", d);
      const last = subpaths.length ? subpaths[subpaths.length - 1] : null;
      const hp = last ? last[last.length - 1].p : pts[0];
      for (const c of [dot, dotGlow]) { c.setAttribute("cx", hp[0]); c.setAttribute("cy", hp[1]); }
      const a = (hd.moving ? 1 : 0.55) * (fadeHeadAt == null ? 1 : 1 - OM.ramp(t, fadeHeadAt, fadeHeadAt + 0.35));
      dot.style.opacity = a;
      dotGlow.style.opacity = 0.4 * a;
      return hp;
    }
    return { draw };
  }

  OM.anchor = { rect, X, Y, P, XY, underline, corners };
  OM.thread = thread;
})();
