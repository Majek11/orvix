/*
 * The Orvix brand ending: the "//" mark (exact favicon geometry), the wordmark in Geist SemiBold,
 * the tagline and an optional verified CTA/URL. The thread draws the mark and underlines the wordmark;
 * the strokes then thicken to the mark's real weight exactly on the musical resolution.
 */
(function () {
  const OM = window.OrvixMotion;
  const T = OM.tokens;
  const B = T.brand;

  /**
   * Builds the lockup at world position (x, y) (top-left of the mark).
   *   size: wordmark font size (the mark scales with it); tagline/cta: true for the token text, a
   *   string to override, or false to omit.
   * Returns { el, route(approachX), center, render(t, timing), timing defaults }.
   */
  function brand(container, { x, y, size = T.type.wordmark.size, tagline = true, cta = true, url = B.url, id = "om-brand" }) {
    const k = size / 200; // the system was drawn at 200 px
    const [vx, vy, vw, vh] = B.mark.viewBox;
    const markW = 160 * k, K = markW / vw;
    const el = OM.h("div", { class: "om-brand", id });
    OM.place(el, x, y);
    const svg = OM.h("svg", { class: "om-mark", width: markW, height: vh * K, viewBox: B.mark.viewBox.join(" ") });
    const slashes = B.mark.slashes.map((points) => OM.h("polygon", { points }));
    svg.append(...slashes);
    el.append(svg);
    const wm = OM.h("div", { class: "om-wordmark", style: { fontSize: size + "px", left: 196 * k + "px", top: -27 * k + "px" } });
    for (const ch of B.name) wm.append(OM.h("span", { text: ch }));
    el.append(wm);
    const pt = ([px, py]) => [(px - vx) * K, (py - vy) * K];
    const anchors = {};
    const addAnchor = (name, [ax, ay]) => {
      const a = OM.h("div", { class: "om-anchor", id: `${id}-${name}` });
      OM.place(a, ax, ay);
      el.append(a);
      anchors[name] = `#${id}-${name}`;
    };
    const [[a0, a1], [b0, b1]] = B.mark.centerlines;
    addAnchor("a-bot", pt(a0)); addAnchor("a-top", pt(a1)); addAnchor("b-top", pt(b1)); addAnchor("b-bot", pt(b0));
    const ulY = pt(b0)[1] + 34 * k;
    addAnchor("ul-start", [pt(b0)[0], ulY]);
    let tg = null, ct = null;
    if (tagline) {
      tg = OM.h("div", { class: "om-tagline", text: tagline === true ? B.tagline : tagline, style: { fontSize: T.type.tagline.size * k + "px", top: 248 * k + "px", left: 0 } });
      el.append(tg);
    }
    if (cta) {
      ct = OM.h("div", { class: "om-cta", style: { fontSize: T.type.cta.size * Math.max(k, 0.8) + "px", top: (tagline ? 334 : 248) * k + "px", left: 0 } },
        OM.h("span", { text: cta === true ? B.cta : cta }), url ? OM.h("span", { class: "url", text: url }) : null);
      el.append(ct);
    }
    container.append(el);

    const A = OM.anchor;
    /**
     * The thread's route through the mark: from an approach point `approachX` px left of the first
     * stroke (same baseline), up the first stroke, pen lift, down the second, then under the wordmark.
     */
    function route(approachX = 300) {
      return [
        // approachX is in world units: convert with the current on-screen scale of the mark.
        { at: () => { const sc = svg.getBoundingClientRect().width / markW; return [A.X(anchors["a-bot"])() - approachX * sc, A.Y(anchors["a-bot"])()]; } },
        { at: A.P(anchors["a-bot"]), sharp: true },
        { at: A.P(anchors["a-top"]), sharp: true },
        { at: A.P(anchors["b-top"]), sharp: true, gap: true },
        { at: A.P(anchors["b-bot"]), sharp: true },
        { at: A.P(anchors["ul-start"]), sharp: true },
        { at: A.XY(A.X(wm, -8 * k, "right"), A.Y(anchors["ul-start"])), sharp: true },
      ];
    }
    /**
     * Thread key tables for the signature, starting at `start` with the mark complete at `resolve`.
     * Indices are relative to `offset` (the route index of the approach point). Returns {head, tail}.
     */
    function keys(start, resolve, offset = 0) {
      return OM.schedule.signature(start, resolve, offset);
    }
    /** Mark strokes thicken on the resolution; letters rise as the underline passes; text follows. */
    function render(t, { resolve, underline, taglineAt = resolve + 0.3, ctaAt = resolve + 0.65 }) {
      const res = OM.ramp(t, resolve - 0.06, resolve + 0.28, "out");
      for (const s of slashes) {
        s.style.opacity = t >= resolve - 0.06 ? 1 : 0;
        s.style.transform = `scaleX(${OM.lerp(0.16, 1, res)})`;
      }
      const [u0, u1] = underline;
      const ulKey = OM.E("out");
      const x0 = A.rect(anchors["ul-start"]).left, x1 = wm.getBoundingClientRect().right - 8 * k;
      wm.querySelectorAll("span").forEach((sp) => {
        const r = sp.getBoundingClientRect();
        const f = OM.clamp((r.left + r.width * 0.35 - x0) / (x1 - x0));
        let at = u1;
        for (let i = 0; i <= 200; i++) { const tt = u0 + ((u1 - u0) * i) / 200; if (ulKey((tt - u0) / (u1 - u0)) >= f) { at = tt; break; } }
        const p = OM.ramp(t, at, at + T.motion.letterReveal, "out");
        sp.style.opacity = p;
        sp.style.transform = `translateY(${OM.lerp(0.08, 0, p)}em)`;
      });
      for (const [node, at] of [[tg, taglineAt], [ct, ctaAt]]) {
        if (!node) continue;
        const p = OM.ramp(t, at, at + 0.6, "out");
        node.style.opacity = p;
        node.style.transform = `translateY(${OM.lerp(14, 0, p)}px)`;
      }
    }
    // Visual centre of the lockup in world coordinates (for the camera).
    const blockH = (ct ? 360 : tg ? 296 : 150) * k;
    const center = [x + (196 * k + B.name.length * 0.5 * size) / 2, y + blockH / 2]; // measured on the launch film
    return { el, anchors, route, keys, render, center, wordmark: wm, tagline: tg, cta: ct };
  }

  OM.brand = brand;
})();
