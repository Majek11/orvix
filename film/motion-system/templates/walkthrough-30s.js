/*
 * 30-second product walkthrough (see walkthrough-30s.timing.js). One continuous thread through four
 * chapters; a chapter rail at the bottom is this format's own device.
 *
 * Thread route:
 *   0–1  under the headline     2–4 down the panel margin     5–8 around Payment Service   9 to Redis
 *   10–12 margin bracket beside requirement 2                 13–15 out below it, to the code
 *   16–17 under the findResponse lines, to the review         18–20 over the room, down the gap to the mentor
 *   21–22 under the review the session is about               23+  the brand mark
 */
(function () {
  const OM = window.OrvixMotion, T = OM.tokens, D = OM.timings["walkthrough-30s"], C = D.cues, A = OM.anchor, h = OM.h;
  const { world, svg, screen } = OM.stage(document.getElementById("stage"));

  // Opening (screen space).
  const label = OM.label("Product walkthrough", { on: "dark", cls: "w-label" });
  OM.place(label, 162, 96);
  const title = OM.headline(["One challenge,", "start to finish."], { size: "display", id: "w-h" });
  OM.place(title, 160, 140);
  screen.append(label, title);

  // Chapter rail (screen space): progression through the walkthrough.
  const rail = h("div", { class: "w-rail" }, ...D.chapters.map(([n, name]) =>
    h("div", { class: "w-seg" }, h("div", { class: "w-seg-label", html: `<b>${n}</b>${name}` }), h("div", { class: "w-track" }, h("div", { class: "w-fill" })))));
  screen.append(rail);

  // 01 Practice: the real challenge screen, with Redis (the component the fix needs).
  const ch = OM.product.challengePanel({ x: 0, y: 0, height: 1110, task: "TASK-241", id: "w-panel", extra: [{ id: "w-redis", label: "Redis", sub: "idempotency keys", x: 392, y: 470, w: 300, h: 76 }] });
  world.append(ch.el);
  const redis = ch.parts.arch["w-redis"] || OM.$("#w-redis");
  redis.style.borderStyle = "dashed";
  const ps = ch.parts.arch["w-panel-ps"];
  const li = ch.el.querySelectorAll(".om-ch-req li");

  // 02 Build / 03 Review: one editor that is typed, submitted, reviewed and revised.
  const lines = [
    ...D.code.slice(0, 3).map((l, i) => ({ no: String(40 + i), kind: "ctx", text: "", id: l.id })),
    ...D.code.slice(3, 5).map((l, i) => ({ no: String(43 + i), kind: "old", text: "", id: l.id })),
    ...D.iteration2.map((text) => ({ kind: "add", group: "C", text })),
    { no: "45", kind: "ctx", text: "", id: D.code[5].id },
  ];
  const ed = OM.editor({ x: 2200, y: 200, w: 1000, file: "PaymentController.java", lines, size: 22, lineHeight: 38, button: "Submit your work", chip: "Iteration 1" });
  world.append(ed.el);
  const schedule = OM.schedule.typing(D.code.map((l) => l.text), C.typing, { cps: [90, 110, 105, 100, 105, 30] });
  const ann = OM.annotation({
    id: "w-ann", file: "PaymentController.java · findResponse()", resolved: "Addressed in iteration 2",
    body: "Two retries arriving together can both miss <code>findResponse()</code> and both charge. Reserve the key atomically before charging.",
  });
  OM.place(ann, 3250, 300);
  world.append(ann);

  // 04 Mentor session: Orvix Meet.
  const room = OM.product.meetRoom({
    x: 2700, y: 1300, id: "w-room",
    people: [{ initials: "TR", name: "Tomás R.", role: "Mentor" }, { initials: "AO", name: "Ada O.", role: "Engineer" }],
    presenter: "Ada O.", shared: ['@PostMapping("/api/v1/charge")', "…", "  if (!idempotency.reserve(key))", "      return idempotency.awaitResponse(key);", "  return chargeOnce(key, req);", "}"],
    challenge: "TASK-241: Implement Idempotency Protection", solution: "Submitted solution · Iteration 2",
    review: "Request changes: reserve the key atomically before charging.",
  });
  world.append(room.el);
  const mentor = room.tiles[0];
  const reviewText = room.items.review.querySelector(".om-eng-text");
  const overRoom = OM.anchorAt(world, "w-over", 0, 1300 - 46);

  // Brand: to the right of the room, its baseline on the review underline (aligned each frame).
  const brand = OM.brand(world, { x: 2700 + 1520 + 100 + 600 - 24.2, y: 1300 + 470 });
  let cam_ = { x: 0, y: 0, s: 1 };
  const reviewWorldY = () => cam_.y + (reviewText.getBoundingClientRect().bottom + 8 - 540) / cam_.s;

  const ul = A.underline("#w-h-l2", 20);
  const pc = A.corners(ps);
  const gap = () => { const a = room.share.getBoundingClientRect(), b = room.panel.getBoundingClientRect(); return (a.right + b.left) / 2; };
  const margin = A.X(ch.el, 36, "left");
  const bLine = A.Y("#w-b2", 2, "bottom");
  // Leaves the challenge below its last line, inside the panel (fixed in the world: the panel moves on).
  const below = OM.anchorAt(world, "w-below", 36, 1085);
  const route = [
    { at: ul.start }, { at: ul.end },
    { at: A.XY(A.X("#w-h-l2", 0, "right"), A.Y(ch.el, -40, "top")) },
    { at: A.XY(margin, A.Y(ch.el, -40, "top")) },
    { at: A.XY(margin, A.Y(ps, -16, "top")) }, // down the panel margin, left of all text
    { at: pc.tl }, { at: pc.tr }, { at: pc.br }, { at: pc.bl }, // around Payment Service
    { at: A.XY(A.X(ps, -16, "left"), A.Y(redis)) }, // to Redis: the component the fix needs
    { at: A.XY(margin, A.Y(redis)) },
    { at: A.XY(margin, A.Y(li[1], 0, "top")) },
    { at: A.XY(margin, A.Y(li[1], 4, "bottom")) }, // margin bracket beside requirement 2
    { at: A.P(below) },
    { at: A.XY(A.X(ed.el, -40, "left"), A.Y(below)) },
    { at: A.XY(A.X(ed.el, -40, "left"), bLine) },
    { at: A.XY(A.X(ed.el, 24, "right"), bLine) },
    { at: A.XY(A.X(ann, -16, "left"), bLine) },
    { at: A.XY(A.X(ann, -16, "left"), A.Y(overRoom)) },
    { at: A.XY(gap, A.Y(overRoom)) },
    { at: A.XY(gap, A.Y(mentor)) },
    { at: A.XY(gap, A.Y(reviewText, 8, "bottom")) },
    { at: A.XY(A.X(reviewText, 0, "right"), A.Y(reviewText, 8, "bottom")) },
    ...brand.route(600),
  ];
  const sig = brand.keys(C.signature[0], C.signature[1], 23);
  const thread = OM.thread(svg, { route, head: [...D.head, ...sig.head], tail: [...D.tail, ...sig.tail], fadeHeadAt: C.signature[1] });

  const cam = OM.camera([
    [0, 780, -640, 0.86], [1.9, 780, -600, 0.86], [3.4, 780, 600, 0.8], [8.2, 790, 606, 0.8],
    [9.3, 2760, 420, 1.0], [13.8, 2770, 428, 1.0], [14.7, 2960, 440, 0.93], [19.2, 2968, 446, 0.93],
    [20.6, 3460, 1700, 0.88], [24.0, 3470, 1705, 0.9],
    [25.3, brand.center[0], brand.center[1] + 0, 1.0], [D.duration, brand.center[0], brand.center[1], 1.03],
  ]);
  const panelParts = [...ch.el.children].filter((c) => !c.classList.contains("om-anchor") && !c.classList.contains("om-ch-req"));

  function render(t) {
    const c = (cam_ = cam(t));
    OM.applyCamera(world, c);
    for (const el of [label, title]) OM.parallax(el, [780, -640], c);
    label.style.opacity = OM.ramp(t, C.label, C.label + 0.4, "out");
    OM.reveal(title, t, C.headline);

    // Rail: rises in, fills chapter by chapter, leaves downward before the brand.
    const railIn = OM.ramp(t, C.rail, C.rail + 0.6, "out"), railOut = OM.ramp(t, C.collapse[0], C.collapse[1], "in");
    rail.style.opacity = railIn;
    rail.style.transform = `translateY(${(OM.lerp(24, 0, railIn) + railOut * 160).toFixed(1)}px)`;
    rail.querySelectorAll(".w-seg").forEach((seg, i) => {
      const [, , a, b] = D.chapters[i];
      seg.querySelector(".w-fill").style.width = OM.ramp(t, a, b, "linear") * 100 + "%";
      const active = t >= a && t < b;
      seg.querySelector(".w-seg-label").style.color = active ? T.color.inkOnDark : t >= b ? "#b9b2a5" : T.color.muted;
    });

    // 01 Practice.
    OM.panelMotion(ch.el, t, { enter: { at: C.panelEnter[0], dur: 1.2, ry: -10, scale: 0.96 }, exit: { at: C.panelExit[0], dur: 0.9, dx: -2600, dy: 520 } });
    OM.stagger(panelParts, t, C.panelEnter[0] + 0.3, 0.03, 0.5);
    OM.state(ps, t, C.boundary[0] + 0.4, { from: { borderColor: T.color.surfaceBorder }, to: { borderColor: T.color.inkOnLight }, dur: 0.5 });
    OM.state(redis, t, C.redis - 0.05, { from: { borderColor: T.color.surfaceBorder }, to: { borderColor: T.color.accent }, dur: 0.3 });
    redis.style.borderStyle = t >= C.redis + 0.1 ? "solid" : "dashed";
    OM.focus(t, { target: null, others: [...panelParts, li[0]], at: C.focusRequirement[0], until: C.focusRequirement[1], dim: 0.35, ring: false });

    // 02 Build: typed, then submitted.
    ed.el.style.opacity = OM.ramp(t, 8.6, 9.2, "out");
    OM.typeEditor(ed.el, t, schedule, D.code.map((l) => l.id), { cursorOn: C.typing - 0.2, cursorOff: C.submit - 0.3, cursorHeight: 30 });
    const submitted = t >= C.submit + 0.1;
    ed.button.textContent = submitted ? "Submitted" : "Submit your work";
    ed.button.style.transform = `scale(${t >= C.submit && t < C.submit + 0.12 ? 0.94 : 1})`;
    ed.button.style.background = submitted ? "transparent" : T.color.inkOnDark;
    ed.button.style.color = submitted ? "#b9b2a5" : T.color.inkOnLight;
    ed.button.style.boxShadow = submitted ? `inset 0 0 0 1px ${T.color.node}` : "none";
    ed.chip.style.opacity = OM.ramp(t, C.submit + 0.1, C.submit + 0.4, "out");
    ed.chip.textContent = t >= C.improve[0] + 0.25 ? "Iteration 2" : "Iteration 1";

    // 03 Review: the concern, then iteration 2 replaces the racy lines.
    OM.annotationRender(ann, t, { at: C.annotation, resolvedAt: C.resolved });
    ed.render(t, { deleteAt: C.improve[0], groups: { C: [[C.improve[0] + 0.1, C.improve[1]]] } });

    // 04 Mentor session.
    OM.panelMotion(room.el, t, { enter: { at: C.roomEnter[0], dur: 1.0, ry: -8, scale: 0.97 } });
    const lit = OM.ramp(t, C.join - 0.15, C.join + 0.1, "out") * (1 - OM.ramp(t, C.focusReview[0] - 0.3, C.focusReview[0]));
    mentor.style.boxShadow = `0 0 0 ${(3 * lit).toFixed(2)}px ${OM.accent(lit)}`;
    const fr = OM.focus(t, { target: null, others: [room.items.challenge, room.items.solution, room.share, ...room.tiles], at: C.focusReview[0], until: C.focusReview[1] + 0.4, dim: 0.4, ring: false });
    room.items.review.style.background = OM.accent(0.1 * fr);

    // Everything folds into the thread on its way to the brand.
    OM.collapse(room.el, t, C.collapse[0], C.collapse[1], reviewWorldY() - 1300);
    brand.el.style.top = reviewWorldY() - 140.6 + "px";
    thread.draw(t);
    brand.render(t, { resolve: C.signature[1], underline: sig.underline, taglineAt: C.tagline, ctaAt: C.cta });
  }
  window.__omTimeline = OM.film({ duration: D.duration, render });
})();
