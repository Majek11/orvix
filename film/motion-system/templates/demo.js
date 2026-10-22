/*
 * Demo reel: several primitives working together on one real engineering problem.
 * TASK-242 (seed data): interrupted payments stay PENDING; a reconciliation job settles them.
 *
 * Thread route (indices used by demo.timing.js):
 *   0–1  under the headline (text becomes geometry)
 *   2–6  down to the system, around the Payment Service boundary
 *   7–8  down the side into the transactions table, underlining the PENDING row
 *   9–11 to the code, underlining the bank.status(...) call
 *   12   to the review annotation
 *   13+  the brand mark (OrvixMotion.brand route)
 */
(function () {
  const OM = window.OrvixMotion, T = OM.tokens, D = OM.timings.demo, C = D.cues, A = OM.anchor, h = OM.h;
  const { world, svg, screen } = OM.stage(document.getElementById("stage"));

  // Headline (screen space, parallax).
  const title = OM.headline("Engineering is a system.", { id: "d-h" });
  OM.place(title, 160, 104);
  screen.append(title);

  // System: Payment Service → Banking partner; transactions table; the reconciliation job to build.
  const sys = OM.system(world, {
    size: 32,
    nodes: [
      { id: "d-ps", label: "Payment Service", x: -700, y: -270, w: 380, h: 110 },
      { id: "d-bank", label: "Banking partner", x: 40, y: -270, w: 380, h: 110 },
      { id: "d-rec", label: "Reconciliation job", sub: "every 60 s", x: 180, y: 80, w: 400, h: 150 },
    ],
    edges: [
      { from: "d-ps", to: "d-bank", label: "charge() · sync HTTP" },
    ],
  });
  // The transactions table (a node with rows).
  const db = h("div", { class: "om-node", id: "d-db" },
    h("div", { class: "om-node-title", html: 'PostgreSQL <span class="om-dim">· transactions</span>' }),
    h("div", { class: "d-rows" },
      h("div", { class: "d-row" }, h("span", { text: "tx_91c3" }), h("span", { text: "SETTLED" }), h("span", { class: "om-dim", text: "00:46:58" })),
      h("div", { class: "d-row", id: "d-row" }, h("span", { text: "tx_91c4" }), h("span", { id: "d-status", text: "PENDING" }), h("span", { class: "om-dim", text: "00:47:12" }))));
  OM.place(db, -670, 30, 600, 250);
  world.append(db);
  // Dependency path: the job reads PENDING rows from the table (invisible layout-only nodes position it).
  const recWire = OM.system(world, { size: 26, nodes: [{ id: "d-db-ghost", label: "", x: -670, y: 30, w: 600, h: 250 }, { id: "d-rec-ghost", label: "", x: 180, y: 80, w: 400, h: 150 }], edges: [{ from: "d-db-ghost", to: "d-rec-ghost", dir: "back", label: "PENDING > 15 min", dy: 22 }] });
  for (const g of Object.values(recWire.nodes)) g.style.visibility = "hidden";
  const rec = sys.nodes["d-rec"];
  rec.style.borderStyle = "dashed";

  // The code (an editor typed line by line) and the review annotation.
  const ed = OM.editor({ x: 1440, y: 560, w: 1000, file: "ReconciliationJob.java", lines: D.code.map((text, i) => ({ no: String(18 + i), kind: "ctx", text: "", id: `d-l${i}` })), size: 22, lineHeight: 38 });
  world.append(ed.el);
  const schedule = OM.schedule.typing(D.code, C.typing, { cps: [70, 80, 105, 95, 40] });
  const call = ed.el.querySelector("#d-l3 .tx"); // anchor at the end of the bank.status(...) line
  call.append(h("span", { class: "om-anchor", id: "d-call", style: { left: "100%", top: "34px" } }));
  const ann = OM.annotation({
    kind: "Question", file: "ReconciliationJob.java · settle()", decision: "Comment only", id: "d-ann", width: 440,
    body: "What happens when <code>bank.status()</code> times out? A failed lookup should leave the transaction PENDING for the next sweep.",
  });
  OM.place(ann, 2500, 620);
  world.append(ann);

  // Brand ending.
  const brand = OM.brand(world, { x: 3060, y: 1300 });

  // Thread.
  const ul = A.underline("#d-h-l1", 20);
  const ps = A.corners("#d-ps");
  const route = [
    { at: ul.start }, { at: ul.end },
    { at: A.XY(A.X("#d-h-l1", 0, "right"), A.Y("#d-ps", -16, "top")) },
    { at: ps.tr }, { at: ps.br }, { at: ps.bl }, { at: ps.tl },
    { at: A.XY(A.X("#d-ps", -16, "left"), A.Y("#d-row", 2, "bottom")) },
    { at: A.XY(A.X("#d-row", 0, "right"), A.Y("#d-row", 2, "bottom")) },
    { at: A.XY(A.X(ed.el, -40, "left"), A.Y("#d-row", 2, "bottom")) },
    { at: A.XY(A.X(ed.el, -40, "left"), A.Y("#d-call")) },
    { at: A.P("#d-call") },
    { at: A.XY(A.X("#d-ann", -16, "left"), A.Y("#d-call")) },
    ...brand.route(600),
  ];
  const sig = brand.keys(C.signature[0], C.signature[1], 13);
  const thread = OM.thread(svg, { route, head: [...D.head, ...sig.head], tail: [...D.tail, ...sig.tail], fadeHeadAt: C.signature[1] });

  // Captions naming the primitive on screen.
  const caption = OM.label("", { on: "dark", cls: "d-caption" });
  OM.place(caption, 160, 980);
  screen.append(caption);

  const cam = OM.camera([
    [0, -170, -20, 0.92], [1.6, -170, -10, 0.9], [3.8, -150, 0, 0.92], [5.0, -130, 10, 0.93],
    [6.2, 1950, 760, 1.05], [8.1, 1975, 762, 1.06], [8.6, 2150, 780, 0.98], [9.6, 2160, 782, 0.99],
    [10.35, 3290, 1460, 1.0], [10.9, brand.center[0], brand.center[1], 1.0], [D.duration, brand.center[0], brand.center[1], 1.04],
  ]);

  function render(t) {
    const c = cam(t);
    OM.applyCamera(world, c);
    OM.parallax(title, [-170, -20], c);
    OM.reveal(title, t, C.headline);

    sys.reveal(t, C.system, 0.1);
    recWire.reveal(t, C.reconcile, 0);
    for (const sel of ["#d-rec"]) OM.$(sel).style.opacity = OM.ramp(t, C.reconcile, C.reconcile + 0.5, "out");
    db.style.opacity = OM.ramp(t, C.system + 0.2, C.system + 0.7, "out");
    // Initial → resolved: the job becomes real (dashed → solid accent), the row settles.
    OM.state(rec, t, C.resolve - 0.35, { from: { borderColor: T.color.node }, to: { borderColor: T.color.accent }, dur: 0.4 });
    rec.style.borderStyle = t >= C.resolve - 0.15 ? "solid" : "dashed";
    const status = OM.$("#d-status");
    status.textContent = t >= C.resolve ? "SETTLED" : "PENDING";
    OM.state(status, t, C.resolve - 0.05, { from: { color: T.color.problem }, to: { color: T.color.ok }, dur: 0.35 });
    OM.state(OM.$("#d-row"), t, C.resolve - 0.05, { from: { backgroundColor: "rgba(201,139,124,0.14)" }, to: { backgroundColor: "rgba(159,191,143,0.08)" }, dur: 0.5 });

    // Code: typed, with the cursor at the typing position.
    ed.el.style.opacity = OM.ramp(t, C.toCode[0] + 0.4, C.toCode[1], "out");
    OM.typeEditor(ed.el, t, schedule, D.code.map((_, i) => `d-l${i}`), { cursorOn: C.typing - 0.2, cursorOff: C.annotation - 0.4, cursorHeight: 28 });

    OM.annotationRender(ann, t, { at: C.annotation });
    // Focus: the annotated line and the annotation; the rest of the code steps back.
    OM.focus(t, { target: ann, others: [0, 1, 2, 4].map((i) => ed.el.querySelector(`#d-l${i}`)), at: C.focus[0], until: C.focus[1], ring: true });

    // Converge: the code and the annotation fold into the thread on the way to the brand.
    // Both fold onto the thread's line through the bank.status(...) call.
    const callY = ed.el.querySelector("#d-l3").offsetTop + 34; // in editor coordinates
    OM.collapse(ed.el, t, C.converge[0], C.converge[1], callY);
    OM.collapse(ann, t, C.converge[0], C.converge[1], 560 + callY - 620); // editor top 560, annotation top 620

    thread.draw(t);
    brand.render(t, { resolve: C.signature[1], underline: sig.underline });

    // Caption for the current primitive.
    let text = "";
    let at = 0;
    for (const [ct, label] of D.captions) if (t >= ct) { text = label; at = ct; }
    caption.textContent = text ? "Primitive · " + text : "";
    caption.style.opacity = OM.ramp(t, at, at + 0.25, "out") * (1 - OM.ramp(t, C.signature[0], C.signature[0] + 0.3));
  }

  window.__omTimeline = OM.film({ duration: D.duration, render });
})();
