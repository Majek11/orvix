/*
 * Engineering geometry: connected system components, dependency paths, boundaries, review
 * annotations and connectors, and progression from an initial state to a resolved one.
 */
(function () {
  const OM = window.OrvixMotion;
  const T = OM.tokens;

  // ── colour mixing for state progression ────────────────────────────────────
  const rgb = (c) => {
    if (c.startsWith("rgb")) return c.match(/[\d.]+/g).map(Number).concat([1]).slice(0, 4);
    const n = parseInt(c.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  };
  /** Mix two colours (hex or rgb[a]) at p. */
  function mix(a, b, p) {
    const A = rgb(a), B = rgb(b);
    const v = A.map((x, i) => OM.lerp(x, B[i] ?? 1, p));
    return `rgba(${Math.round(v[0])},${Math.round(v[1])},${Math.round(v[2])},${v[3].toFixed(3)})`;
  }
  /**
   * Progression from an initial to a resolved state: interpolates the given CSS properties between
   * `from` and `to` over [at, at+dur]. Colours mix, numbers interpolate (with their unit).
   *   OM.state(el, t, 5.0, { from: { borderColor: "#C8C2B5" }, to: { borderColor: T.color.accent } })
   */
  function state(el, t, at, { from, to, dur = 0.5, ease = "out" }) {
    const p = OM.ramp(t, at, at + dur, ease);
    for (const k of Object.keys(to)) {
      const a = String(from[k]), b = String(to[k]);
      if (/^#|^rgb/.test(a)) el.style[k] = mix(a, b, p);
      else {
        const na = parseFloat(a), nb = parseFloat(b), unit = b.replace(/^[-\d.]+/, "");
        el.style[k] = OM.lerp(na, nb, p) + unit;
      }
    }
    return p;
  }

  /**
   * A system of connected components, laid out in container coordinates.
   *   nodes: [{ id, label, sub?, x, y, w, h }]
   *   edges: [{ from, to, label?, dashed?, dy?, labelBelow?, dir?: "back", id? }]  (from is left of to)
   *   theme: "dark" (scene diagrams) | "light" (inside a product panel); size: label font size
   * Returns { nodes: {id: el}, wires: [path], reveal(t, at, stagger) }.
   */
  function system(container, { nodes, edges = [], theme = "dark", size = 32, origin = [0, 0] }) {
    const els = {};
    const [ox, oy] = origin;
    for (const n of nodes) {
      const el = OM.h("div", { class: `om-node ${theme === "light" ? "on-light" + (n.sub ? " stack" : "") : ""}`, id: n.id, style: { "--om-node-size": size + "px" } },
        OM.h("div", { class: "om-node-title", text: n.label }), n.sub ? OM.h("div", { class: "om-node-sub", text: n.sub }) : null);
      OM.place(el, ox + n.x, oy + n.y, n.w, n.h);
      container.append(el);
      els[n.id] = el;
    }
    const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
    const minX = Math.min(...nodes.map((n) => n.x)) - 200, minY = Math.min(...nodes.map((n) => n.y)) - 200;
    const maxX = Math.max(...nodes.map((n) => n.x + n.w)) + 200, maxY = Math.max(...nodes.map((n) => n.y + n.h)) + 200;
    const svg = OM.h("svg", { class: `om-wires ${theme === "light" ? "on-light" : ""}`, width: maxX - minX, height: maxY - minY, viewBox: `${minX} ${minY} ${maxX - minX} ${maxY - minY}`, style: { left: ox + minX + "px", top: oy + minY + "px", "--om-wire-size": Math.round(size * 0.7) + "px" } });
    const markerId = `om-arrow-${Math.abs(ox | 0)}-${Math.abs(oy | 0)}-${nodes[0].id}`;
    svg.innerHTML = `<defs><marker id="${markerId}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0 1 L9 5 L0 9" fill="none" stroke="${theme === "light" ? "#a39d90" : "#7d786e"}" stroke-width="1.6"/></marker></defs>`;
    const wires = [];
    for (const e of edges) {
      const a = byId[e.from], b = byId[e.to];
      const y = (Math.max(a.y, b.y) + Math.min(a.y + a.h, b.y + b.h)) / 2 + (e.dy || 0);
      const x1 = a.x + a.w + 2, x2 = b.x - 6;
      const back = e.dir === "back"; // the arrow points at `from` (e.g. a job querying a database)
      const path = OM.h("path", { class: `om-wire ${e.dashed ? "dashed" : ""}`, id: e.id, d: back ? `M${x2 + 4} ${y} L${x1 + 4} ${y}` : `M${x1} ${y} L${x2} ${y}`, "marker-end": e.arrow === false ? null : `url(#${markerId})` });
      svg.append(path);
      if (e.label) svg.append(OM.h("text", { class: "om-wire-label", x: (x1 + x2) / 2, y: y + (e.labelBelow ? size * 1.1 : -size * 0.55), "text-anchor": "middle", text: e.label }));
      wires.push({ path, len: Math.abs(x2 - x1), dashed: !!e.dashed, edge: e });
    }
    container.append(svg);

    /** Components appear in order; dependency paths draw from source to target. */
    function reveal(t, at, stagger = 0.08) {
      Object.values(els).forEach((el, i) => { el.style.opacity = OM.ramp(t, at + i * stagger, at + i * stagger + 0.5, "out"); });
      svg.querySelectorAll("text").forEach((tx) => { tx.style.opacity = OM.ramp(t, at + 0.3, at + 0.8, "out"); });
      wires.forEach((w, i) => {
        const p = OM.ramp(t, at + 0.15 + i * stagger, at + 0.65 + i * stagger, "inOut");
        if (w.dashed) { w.path.style.opacity = p; w.path.style.strokeDashoffset = (-t * 40).toFixed(1); }
        else {
          w.path.style.strokeDasharray = `${w.len} ${w.len}`;
          w.path.style.strokeDashoffset = ((1 - p) * w.len).toFixed(1);
          w.path.style.opacity = p > 0.001 ? 1 : 0; // the arrowhead appears with its path, not before
        }
      });
    }
    return { nodes: els, wires, svg, reveal };
  }

  /**
   * A review annotation card (the real Orvix review fields: kind Concern/Question/Suggestion, file
   * comment scope, file and location, body, review decision, and "addressed" once resolved).
   */
  function annotation({ kind = "Concern", scope = "File comment", file, body, decisionLabel = "Review decision", decision = "Request changes", resolved, width = 452, id }) {
    return OM.h("div", { class: "om-annotation", id, style: { width: width + "px" } },
      OM.h("div", { class: "a-top" }, OM.h("span", { class: "a-kind", text: kind }), OM.h("span", { class: "a-scope", text: scope })),
      file ? OM.h("div", { class: "a-file", text: file }) : null,
      OM.h("div", { class: "a-body", html: body }),
      OM.h("div", { class: "a-foot" }, OM.h("span", { class: "a-scope", text: decisionLabel }), OM.h("span", { class: "a-decision", text: decision })),
      resolved ? OM.h("div", { class: "a-resolved" }, OM.h("span", { text: "✓" }), resolved) : null);
  }
  /** The annotation is placed (rises into position) at `at`; its resolved line opens at `resolvedAt`. */
  function annotationRender(card, t, { at, resolvedAt = Infinity }) {
    const p = OM.ramp(t, at - 0.15, at + T.motion.cardReveal - 0.15, "out");
    card.style.opacity = p;
    card.style.transform = `translateY(${OM.lerp(18, 0, p)}px)`;
    const r = card.querySelector(".a-resolved");
    if (r) {
      const q = OM.ramp(t, resolvedAt, resolvedAt + 0.5, "out");
      r.style.height = OM.lerp(0, 40, q) + "px";
      r.style.opacity = q;
    }
  }

  /**
   * A standalone connector (when a scene needs a link without the continuous thread): an elbow path
   * from anchor `from` to anchor `to`, drawn over [at, at+dur]. Uses the thread's look.
   */
  function connector(svg, { from, to, at, dur = 0.5, elbow = 0.5 }) {
    const route = [{ at: from }, { at: () => { const a = from(), b = to(); return [OM.lerp(a[0], b[0], elbow), a[1]]; } },
      { at: () => { const a = from(), b = to(); return [OM.lerp(a[0], b[0], elbow), b[1]]; } }, { at: to }];
    return OM.thread(svg, { route, head: [[at, at + dur, 0, 3, "inOut"]], fadeHeadAt: at + dur });
  }

  Object.assign(OM, { mix, state, system, annotation, annotationRender, connector });
})();
