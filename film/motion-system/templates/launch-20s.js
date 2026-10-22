/*
 * 20-second product launch: the approved Orvix launch film rebuilt on the motion system.
 * Same timing, camera, thread route and copy as film/launch-20s; every element is a library primitive.
 *
 *   01 The gap       code that works (typed, 200 OK) → the system around it charges twice
 *   02 Practice      the real challenge (TASK-241); the line traces Payment Service and connects Redis
 *   03 Build/Review  the code becomes a diff; a concern; iteration 2
 *   04 Together      Orvix Meet: the review connects to the mentor session; the room folds into the line
 *   05 Brand         the line draws the mark
 */
(function () {
  const OM = window.OrvixMotion, T = OM.tokens, F = OM.timings["launch-20s"], C = F.cues, A = OM.anchor, h = OM.h;
  const { world, svg, screen } = OM.stage(document.getElementById("stage"));

  // ── 01 The gap ──
  const tag = h("div", { class: "l-tag", text: "Payment Service" });
  OM.place(tag, -560, -312);
  const card = OM.product.codeCard({ x: -560, y: -250, w: 1120, file: "PaymentController.java", id: "l-card" });
  world.append(tag, card.el);
  const schedule = F.TYPING.map((ty) => ({ line: ty.line, text: F.CODE[ty.line], start: ty.start, cps: ty.cps, end: ty.start + F.CODE[ty.line].length / ty.cps }));
  const curl = { text: F.CURL, start: F.CURL_TYPING.start, cps: F.CURL_TYPING.cps, end: F.CURL_TYPING.start + F.CURL.length / F.CURL_TYPING.cps };
  const CURSOR = '<span id="l-cur" class="om-cursor" style="height:34px"></span>';

  const sys = OM.system(world, {
    size: 40,
    nodes: [
      { id: "l-pos", label: "POS terminal", sub: "merchant checkout", x: -1640, y: -115, w: 360, h: 150 },
      { id: "l-gw", label: "API Gateway", x: -1020, y: -80, w: 300, h: 110 },
      { id: "l-card-g", label: "", x: -560, y: -250, w: 1120, h: 452 },
      { id: "l-db-g", label: "", x: 720, y: -210, w: 780, h: 300 },
    ],
    edges: [
      { from: "l-pos", to: "l-gw", label: "POST /charge", dy: -39 },
      { from: "l-pos", to: "l-gw", label: "retry", dy: 35, dashed: true, labelBelow: true },
      { from: "l-gw", to: "l-card-g" },
      { from: "l-card-g", to: "l-db-g", label: "INSERT", dy: 35 },
    ],
  });
  for (const id of ["l-card-g", "l-db-g"]) sys.nodes[id].style.visibility = "hidden";
  const db = h("div", { class: "om-node", id: "l-db", style: { "--om-node-size": "40px" } },
    h("div", { class: "om-node-title", html: 'PostgreSQL <span class="om-dim">· transactions</span>' }),
    h("div", { class: "l-rows" },
      h("div", { class: "l-row" }, ...["tx_8f21", "CHARGED", "$42.00"].map((x) => h("span", { text: x })), h("span", { class: "om-dim", text: "10:41:07.112" })),
      h("div", { class: "l-row", id: "l-dup" }, ...["tx_8f22", "CHARGED", "$42.00"].map((x) => h("span", { text: x })), h("span", { class: "om-dim", text: "10:41:07.940" }))),
    h("div", { class: "l-dup-note", text: "Same checkout, charged twice." }));
  OM.place(db, 720, -210, 780, 300);
  world.append(db);

  // Editorial titles (screen space).
  const titles = [
    [OM.headline(["Writing code is", "the beginning."], { size: "display", id: "l-h1" }), 742, 640, C.headline1, [-55, 273]],
    [OM.headline("Practice real engineering.", { id: "l-h2" }), 196, 96, 4.5, [3780, -110]],
    [OM.headline("Build. Submit. Improve.", { id: "l-h3" }), 180, 104, 8.4, [4400, 384]],
    [OM.headline("Learn how engineers think.", { id: "l-h4" }), 286, 60, C.headline4, [6320, 380]],
  ];
  for (const [el, x, y] of titles) { OM.place(el, x, y); screen.append(el); }

  // ── 02 Practice: the real challenge screen ──
  const ch = OM.product.challengePanel({ x: 3000, y: -420, task: "TASK-241", id: "l-panel", extra: [{ id: "l-redis", label: "Redis", sub: "idempotency keys", x: 392, y: 470, w: 300, h: 76 }] });
  world.append(ch.el);
  const ps = ch.parts.arch["l-panel-ps"], redis = ch.parts.arch["l-redis"];
  redis.style.borderStyle = "dashed";

  // ── 03 Build / Review: the editor that becomes a diff ──
  const ed = OM.editor({
    x: 3760, y: 180, w: 728, file: "PaymentController.java", button: "Submit your work", chip: "Iteration 1",
    lines: [
      { no: "40", kind: "ctx", text: '@PostMapping("/api/v1/charge")' },
      { no: "41", kind: "old", id: "l41", text: "ChargeResponse charge(ChargeRequest req) {" },
      { kind: "add", group: "A", text: 'ChargeResponse charge(@RequestHeader("Idempotency-Key")' },
      { kind: "add", group: "A", text: "                      String key, ChargeRequest req) {" },
      { no: "42", kind: "old", id: "l42", text: "  var tx = transactions.save(Transaction.from(req));" },
      { no: "43", kind: "old", id: "l43", text: "  return ChargeResponse.of(tx);" },
      { kind: "add", group: "B", text: "  return idempotency.findResponse(key)" },
      { kind: "add", group: "B", text: "      .orElseGet(() -> chargeOnce(key, req));" },
      { kind: "add", group: "C", text: "  if (!idempotency.reserve(key))" },
      { kind: "add", group: "C", text: "      return idempotency.awaitResponse(key);" },
      { kind: "add", group: "C", text: "  return chargeOnce(key, req);" },
      { no: "44", kind: "ctx", text: "}" },
    ],
  });
  world.append(ed.el);
  const saveTx = ed.el.querySelector("#l42 .tx");
  saveTx.append(h("span", { class: "om-anchor", id: "l-save", style: { left: "24px", top: "30px" } }), h("span", { class: "om-anchor", id: "l-save-end", style: { left: "100%", top: "30px" } }));
  ed.el.append(h("div", { class: "om-anchor", id: "l-gutter", style: { right: "22px", left: "auto", top: "0" } }));
  const hunkY = () => (ed.groups.B.getBoundingClientRect().top + ed.groups.C.getBoundingClientRect().bottom) / 2;
  const comment = OM.annotation({
    id: "l-comment", width: 452, file: "PaymentController.java · findResponse()", resolved: "Addressed in iteration 2",
    body: "Two retries arriving together can both miss <code>findResponse()</code> and both charge. Reserve the key atomically before charging.",
  });
  OM.place(comment, 4680, 330);
  world.append(comment);

  // ── 04 Engineering together: Orvix Meet ──
  const room = OM.product.meetRoom({
    x: 5560, y: 30, id: "l-room",
    people: [{ initials: "TR", name: "Tomás R.", role: "Mentor" }, { initials: "AO", name: "Ada O.", role: "Engineer" }],
    presenter: "Ada O.",
    shared: ['@PostMapping("/api/v1/charge")', 'ChargeResponse charge(@RequestHeader("Idempotency-Key")', "                      String key, ChargeRequest req) {", "  if (!idempotency.reserve(key))", "      return idempotency.awaitResponse(key);", "  return chargeOnce(key, req);", "}"],
    challenge: "TASK-241: Implement Idempotency Protection", solution: "Submitted solution · Iteration 2",
    review: "Request changes: reserve the key atomically before charging.",
  });
  world.append(room.el);
  const mentor = room.tiles[0];
  const reviewText = room.items.review.querySelector(".om-eng-text");

  // ── 05 The brand ──
  const brand = OM.brand(world, { x: 8180, y: 479 });

  // ── the thread: the approved route (indices match F.head) ──
  const ul = A.Y("#l-h1-l2", 18, "bottom"); // the headline's underline: text becomes the thread
  const gap = () => { const a = room.share.getBoundingClientRect(), b = room.panel.getBoundingClientRect(); return (a.right + b.left) / 2; };
  const brandRoute = brand.route(300);
  const route = [
    { at: () => { const r = OM.$("#l-cur").getBoundingClientRect(); return [r.left + r.width / 2, r.bottom]; } },
    { at: A.XY(A.X("#l-cur"), ul) },
    { at: A.XY(A.X("#l-h1-l2", 0, "right"), ul) },
    { at: A.XY(A.X(ch.el, -60, "left"), ul) },
    { at: A.XY(A.X(ch.el, -60, "left"), A.Y(ps, 48, "bottom")) },
    { at: A.XY(A.X(ps, -14, "left"), A.Y(ps, 48, "bottom")) }, // Payment Service boundary
    { at: A.XY(A.X(ps, -14, "left"), A.Y(ps, -14, "top")) },
    { at: A.XY(A.X(ps, 14, "right"), A.Y(ps, -14, "top")) },
    { at: A.XY(A.X(ps, 14, "right"), A.Y(redis)) }, // → Redis
    { at: A.XY(A.X(ps, 14, "right"), A.Y("#l-save")) },
    { at: A.P("#l-save-end") }, // underlines transactions.save(...)
    { at: A.XY(A.X("#l-gutter"), A.Y("#l-save")) },
    { at: A.XY(A.X("#l-gutter"), hunkY) }, // brackets the new lines
    { at: A.XY(A.X(comment, -16, "left"), hunkY) }, // → the review comment
    { at: A.XY(A.X(comment, -16, "left"), A.Y(comment, 16, "bottom")) },
    { at: A.XY(A.X(comment, 16, "right"), A.Y(comment, 16, "bottom")) },
    { at: A.XY(A.X(room.el, -40, "left"), A.Y(comment, 16, "bottom")) },
    { at: A.XY(A.X(room.el, -40, "left"), A.Y(room.el, -46, "top")) },
    { at: A.XY(gap, A.Y(room.el, -46, "top")) },
    { at: A.XY(gap, A.Y(reviewText, 6, "bottom")) }, // down between the shared screen and the panel
    { at: A.XY(A.X(reviewText, 0, "right"), A.Y(reviewText, 6, "bottom")) }, // underlines the review
    brandRoute[0], // alone, into the dark, level with the mark
    brandRoute[0],
    ...brandRoute.slice(1), // 23–28: the mark and its underline
  ];
  const thread = OM.thread(svg, { route, head: F.head, tail: F.tail, fadeHeadAt: C.resolution });
  const cam = OM.camera(F.camera);
  let cam_ = cam(0);
  const reviewWorldY = () => cam_.y + (reviewText.getBoundingClientRect().bottom + 6 - 540) / cam_.s;

  function scene1(t) {
    let curLine = 0;
    const html = schedule.map((s) => { if (t >= s.start) curLine = s.line; return OM.code.html(s.text, OM.schedule.typed(t, s)); });
    const inTerminal = t >= curl.start, atPrompt = t >= C.ok + 0.05;
    if (!inTerminal) html[curLine] += CURSOR;
    card.code.innerHTML = html.join("\n");
    const [l0, l1, l2] = card.term.children;
    l0.innerHTML = inTerminal ? `<span class="om-dim">$</span>${OM.code.esc(F.CURL.slice(1, OM.schedule.typed(t, curl)))}` + (atPrompt ? "" : CURSOR) : "";
    l1.innerHTML = t >= C.ok ? '<span class="om-ok">200 OK</span> <span class="om-dim">{"status":"CHARGED","amount":42.00}</span>' : "";
    l2.innerHTML = atPrompt ? '<span class="om-dim">$</span> ' + CURSOR : "";
    OM.$("#l-cur").style.opacity = OM.code.cursorAlpha(t, [...schedule, curl], { on: C.cursorOn, hideAt: C.threadBirth });
    const chrome = OM.ramp(t, 0.45, 1.3);
    card.el.style.background = `rgba(27,26,24,${chrome})`;
    card.el.style.borderColor = `rgba(43,42,39,${chrome})`;
    card.head.style.opacity = chrome;
    card.head.style.borderColor = `rgba(43,42,39,${chrome})`;
    card.term.style.borderColor = `rgba(43,42,39,${OM.ramp(t, 1.9, 2.2)})`;
    tag.style.opacity = OM.ramp(t, 2.45, 3.05, "out");
    sys.reveal(t, 2.5, 0.05);
    db.style.opacity = OM.ramp(t, 2.55, 3.15, "out");
    OM.state(OM.$("#l-dup"), t, 2.8, { from: { backgroundColor: "rgba(201,139,124,0)" }, to: { backgroundColor: "rgba(201,139,124,0.14)" }, dur: 0.3 });
    db.querySelector(".l-dup-note").style.opacity = OM.ramp(t, 2.95, 3.3, "out");
  }

  function scene2(t) {
    OM.panelMotion(ch.el, t, { enter: { at: 3.95, dur: 0.8, ry: 0, scale: 0.965 }, exit: { at: 6.95, dur: 0.9, dx: -2600, dy: 520, scale: 0.94 } });
    OM.stagger([...ch.el.children].filter((c) => c.tagName !== "svg"), t, 4.15, 0.04, 0.6);
    OM.state(ps, t, 5.0, { from: { borderColor: T.color.surfaceBorder }, to: { borderColor: T.color.inkOnLight }, dur: 0.8, ease: "inOut" });
    OM.state(redis, t, C.connectRedis - 0.05, { from: { borderColor: "rgba(38,109,240,0)" }, to: { borderColor: T.color.accent }, dur: 0.35 });
    redis.style.borderStyle = t >= C.connectRedis + 0.12 ? "solid" : "dashed";
  }

  function scene3(t) {
    ed.el.style.width = OM.lerp(728, 860, OM.ramp(t, 7.2, 7.95)) + "px";
    ed.render(t, {
      deleteAt: C.diffUnfold[0] + 0.05,
      groups: { A: [[C.diffUnfold[0], C.diffUnfold[1]]], B: [[C.diffUnfold[0] + 0.15, C.diffUnfold[1] + 0.1], [C.improve[0], C.improve[1], false]], C: [[C.improve[0], C.improve[1]]] },
    });
    const submitted = t >= C.submit + 0.1;
    ed.button.style.transform = `scale(${t >= C.submit && t < C.submit + 0.12 ? 0.94 : 1})`;
    ed.button.textContent = submitted ? "Submitted" : "Submit your work";
    ed.button.style.background = submitted ? "transparent" : T.color.inkOnDark;
    ed.button.style.color = submitted ? "#b9b2a5" : T.color.inkOnLight;
    ed.button.style.boxShadow = submitted ? `inset 0 0 0 1px ${T.color.node}` : "none";
    ed.chip.style.opacity = OM.ramp(t, C.submit + 0.1, C.submit + 0.4, "out");
    ed.chip.textContent = t >= C.improve[0] + 0.25 ? "Iteration 2" : "Iteration 1";
    OM.annotationRender(comment, t, { at: C.comment, resolvedAt: C.improve[0] + 0.3 });
  }

  function scene4(t) {
    room.el.style.opacity = OM.ramp(t, 11.3, 12.1, "out");
    room.el.style.transform = "";
    OM.collapse(room.el, t, C.collapse[0], C.collapse[1], reviewWorldY() - 30);
    const lit = OM.ramp(t, 12.15, 12.4, "out") * (1 - OM.ramp(t, 13.2, 13.8));
    const speak = t > 12.4 && t < 14.1 ? 0.5 + 0.5 * Math.sin((t - 12.4) * 7.5) : 0;
    mentor.style.boxShadow = `0 0 0 ${OM.lerp(0, 3, lit)}px ${OM.accent(lit)}, inset 0 0 0 ${2 + 1.5 * speak}px rgba(245,243,238,${0.18 + 0.25 * speak * (1 - lit)})`;
    room.items.review.style.background = OM.accent(0.1 * OM.ramp(t, 12.5, 12.8, "out"));
  }

  function render(t) {
    const c = (cam_ = cam(t));
    OM.applyCamera(world, c);
    scene1(t);
    scene2(t);
    scene3(t);
    scene4(t);
    for (const [el, , , at, home] of titles) { OM.parallax(el, home, c); OM.reveal(el, t, at); }
    thread.draw(t);
    brand.render(t, { resolve: C.resolution, underline: [F.head[F.head.length - 1][0], F.head[F.head.length - 1][1]], taglineAt: C.tagline, ctaAt: C.cta });
  }
  window.__omTimeline = OM.film({ duration: F.duration, render });
})();
