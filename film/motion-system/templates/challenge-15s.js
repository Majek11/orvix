/* 15-second engineering challenge preview: TASK-242 (see challenge-15s.timing.js). */
(function () {
  const OM = window.OrvixMotion, T = OM.tokens, D = OM.timings["challenge-15s"], C = D.cues, A = OM.anchor, h = OM.h;
  const { world, svg, screen } = OM.stage(document.getElementById("stage"));

  const label = OM.label("Engineering challenge · PayFlow", { on: "dark", cls: "c-label" });
  OM.place(label, 162, 96);
  const title = OM.headline(["Interrupted payments", "never finish."], { size: "display", id: "c-h" });
  OM.place(title, 160, 140);
  screen.append(label, title);

  // The failure, from TASK-242's engineering context.
  const sys = OM.system(world, {
    size: 32,
    nodes: [
      { id: "c-ps", label: "Payment Service", sub: "JVM restarted mid-request", x: -700, y: -70, w: 420, h: 150 },
      { id: "c-bank", label: "Banking partner", x: 120, y: -50, w: 380, h: 110 },
    ],
    edges: [{ from: "c-ps", to: "c-bank", label: "charge() · sync HTTP" }],
  });
  const psSub = sys.nodes["c-ps"].querySelector(".om-node-sub");
  const db = h("div", { class: "om-node", id: "c-db" },
    h("div", { class: "om-node-title", html: 'PostgreSQL <span class="om-dim">· transactions</span>' }),
    h("div", { class: "c-rows" },
      h("div", { class: "c-row", id: "c-r1" }, h("span", { text: "tx_91c4" }), h("span", { class: "c-pending", text: "PENDING" }), h("span", { class: "om-dim", text: "since 00:47:12" })),
      h("div", { class: "c-row", id: "c-r2" }, h("span", { text: "tx_91c5" }), h("span", { class: "c-pending", text: "PENDING" }), h("span", { class: "om-dim", text: "since 00:51:40" }))));
  OM.place(db, -650, 210, 700, 250);
  world.append(db);

  // The real challenge screen (TASK-242 seed content).
  const ch = OM.product.challengePanel({ x: 1400, y: -520, task: "TASK-242", id: "c-panel" });
  world.append(ch.el);
  const P = ch.parts;
  // Margin rule anchors, fixed in the world (they stay put when the panel leaves).
  const mx = 1400 + 36;
  const at = (id, y) => OM.anchorAt(world, id, mx, y);
  const mTitle = at("c-m-title", -520 + 112), mTitleEnd = at("c-m-title2", -520 + 172);
  const mBusiness = at("c-m-bus", -520 + 712 - 30), mReq = at("c-m-req", -520 + 980);

  // The brand: its baseline at y 900; the approach point lands under the margin rule.
  const brand = OM.brand(world, { x: mx + 600 - 24.2, y: 900 - 140.6 });

  const ul = A.underline("#c-h-l2", 20);
  const ps = A.corners("#c-ps");
  const route = [
    { at: ul.start }, { at: ul.end },
    { at: A.XY(A.X("#c-h-l2", 0, "right"), A.Y("#c-ps", -16, "top")) },
    { at: ps.tr }, { at: ps.br }, { at: ps.bl }, { at: ps.tl },
    { at: A.XY(A.X("#c-ps", -16, "left"), A.Y("#c-r2", 2, "bottom")) },
    { at: A.XY(A.X("#c-r2", 0, "right"), A.Y("#c-r2", 2, "bottom")) },
    { at: A.XY(A.X(mTitle), A.Y("#c-r2", 2, "bottom")) },
    { at: A.P(mTitleEnd) },
    { at: A.P(mBusiness) },
    { at: A.P(mReq) },
    ...brand.route(600),
  ];
  const sig = brand.keys(C.signature[0], C.signature[1], 13);
  const thread = OM.thread(svg, { route, head: [...D.head, ...sig.head], tail: [...D.tail, ...sig.tail], fadeHeadAt: C.signature[1] });

  const cam = OM.camera([
    [0, -150, -420, 1.0], [1.5, -150, -400, 1.0], [2.6, -110, 90, 0.95], [4.6, -90, 110, 0.96],
    [6.2, 2180, -40, 0.93], [7.2, 2180, -30, 0.93], [9.0, 2180, 120, 0.95], [10.7, 2185, 130, 0.95],
    [11.9, brand.center[0], brand.center[1], 1.0], [D.duration, brand.center[0], brand.center[1], 1.035],
  ]);
  const sections = [P.title, P.summary, P.business, P.requirements, ...Object.values(P.arch), P.system.svg, ...ch.el.querySelectorAll(".om-label")];
  const businessGroup = [P.business, ch.el.querySelectorAll(".om-label")[1]];
  const reqGroup = [P.requirements, ch.el.querySelectorAll(".om-label")[2]];

  function render(t) {
    const c = cam(t);
    OM.applyCamera(world, c);
    for (const el of [label, title]) OM.parallax(el, [-150, -420], c);
    label.style.opacity = OM.ramp(t, C.label, C.label + 0.4, "out");
    OM.reveal(title, t, C.headline);

    sys.reveal(t, C.system, 0.12);
    db.style.opacity = OM.ramp(t, C.system + 0.3, C.system + 0.8, "out");
    // Initial → failed state: the process dies mid-request.
    OM.state(sys.nodes["c-ps"], t, C.failure, { from: { borderColor: T.color.node }, to: { borderColor: T.color.removed }, dur: 0.3 });
    psSub.style.opacity = OM.ramp(t, C.failure, C.failure + 0.4, "out");
    psSub.style.color = T.color.problem;
    for (const r of ["#c-r1", "#c-r2"]) OM.state(OM.$(r), t, C.pending[0], { from: { backgroundColor: "rgba(201,139,124,0)" }, to: { backgroundColor: "rgba(201,139,124,0.14)" }, dur: 0.5 });

    // The challenge: opens with a perspective turn, sections come into focus one at a time, then it leaves.
    OM.panelMotion(ch.el, t, { enter: { at: C.panelEnter[0], dur: 1.2, ry: -12, scale: 0.96 }, exit: { at: C.panelExit[0], dur: 0.9, dx: 1800, dy: -1600 } }); // exits away from the line, against the camera
    OM.stagger([...ch.el.children], t, C.panelEnter[0] + 0.3, 0.035, 0.5);
    const others = (keep) => sections.filter((s) => s && !keep.includes(s));
    OM.focus(t, { target: null, others: others(businessGroup), at: C.focusBusiness[0], until: C.focusBusiness[1], dim: 0.32, ring: false });
    OM.focus(t, { target: null, others: others(reqGroup), at: C.focusRequirements[0], until: C.focusRequirements[1], dim: 0.32, ring: false });

    thread.draw(t);
    brand.render(t, { resolve: C.signature[1], underline: sig.underline, taglineAt: C.tagline, ctaAt: C.cta });
  }
  window.__omTimeline = OM.film({ duration: D.duration, render });
})();
