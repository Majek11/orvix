/* 10-second feature announcement: Orvix Meet (see feature-10s.timing.js). */
(function () {
  const OM = window.OrvixMotion, T = OM.tokens, D = OM.timings["feature-10s"], C = D.cues, A = OM.anchor;
  const { world, svg, screen } = OM.stage(document.getElementById("stage"));

  const label = OM.label("Orvix Meet", { on: "dark", cls: "f-label" });
  OM.place(label, 162, 96);
  const title = OM.headline(["Mentor sessions,", "grounded in your work."], { size: "display", id: "f-h" });
  OM.place(title, 160, 140);
  screen.append(label, title);

  // The real Meet layout: shared screen, participants (camera off), Engineering panel, toolbar.
  const room = OM.product.meetRoom({
    x: 0, y: 0, id: "f-room",
    people: [{ initials: "TR", name: "Tomás R.", role: "Mentor" }, { initials: "AO", name: "Ada O.", role: "Engineer" }],
    presenter: "Ada O.", shared: D.shared,
    challenge: "TASK-241: Implement Idempotency Protection",
    solution: "Submitted solution · Iteration 2",
    review: "Request changes: reserve the key atomically before charging.",
  });
  world.append(room.el);
  const mentor = room.tiles[0];

  // The brand sits to the right, its baseline on the review underline (measured: world y ≈ 585).
  const brand = OM.brand(world, { x: 2300, y: 585 - 112.5, size: 160 });

  // Fixed world point above the room: the detour over the room must not move when the room folds.
  const overRoom = OM.anchorAt(world, "f-over", 0, -46);
  // Review underline in world coordinates: measured on screen and mapped back through the camera
  // (exact, borders included; the fold line itself does not move while the room collapses).
  let cam_ = { x: 0, y: 0, s: 1 };
  const reviewWorldY = () => cam_.y + (reviewText.getBoundingClientRect().bottom + 8 - 540) / cam_.s;
  const slashBottom = (46 - 17) * ((160 * 0.8) / 33); // the mark's baseline below the lockup's top, at size 160

  const ul = A.underline("#f-h-l2", 20);
  const reviewText = room.items.review.querySelector(".om-eng-text");
  const gap = () => { const a = room.share.getBoundingClientRect(), b = room.panel.getBoundingClientRect(); return (a.right + b.left) / 2; };
  const route = [
    { at: ul.start }, { at: ul.end },
    { at: A.XY(A.X("#f-h-l2", 0, "right"), A.Y(overRoom)) },
    { at: A.XY(gap, A.Y(overRoom)) },
    { at: A.XY(gap, A.Y(mentor)) },
    { at: A.XY(gap, A.Y(reviewText, 8, "bottom")) },
    { at: A.XY(A.X(reviewText, 0, "right"), A.Y(reviewText, 8, "bottom")) },
    ...brand.route(600),
  ];
  const sig = brand.keys(C.signature[0], C.signature[1], 7);
  const thread = OM.thread(svg, { route, head: [...D.head, ...sig.head], tail: [...D.tail, ...sig.tail], fadeHeadAt: C.signature[1] });

  const cam = OM.camera([
    [0, 760, -600, 1.0], [1.8, 760, -570, 1.0], [3.1, 760, 400, 0.9], [6.5, 772, 404, 0.92],
    [7.7, brand.center[0], brand.center[1], 1.0], [D.duration, brand.center[0], brand.center[1], 1.03],
  ]);

  function render(t) {
    const c = (cam_ = cam(t));
    OM.applyCamera(world, c);
    for (const el of [label, title]) OM.parallax(el, [760, -600], c);
    label.style.opacity = OM.ramp(t, C.label, C.label + 0.4, "out");
    OM.reveal(title, t, C.headline);

    OM.panelMotion(room.el, t, { enter: { at: C.roomEnter[0], dur: 1.1, ry: -9, scale: 0.97 } });
    // Mentor joins: the tile lights as the line reaches it, then the session focuses on it.
    const lit = OM.ramp(t, C.join - 0.15, C.join + 0.1, "out");
    OM.focus(t, { target: mentor, others: [room.share, room.panel, room.tiles[1]], at: C.focusMentor[0], until: C.focusMentor[1], dim: 0.45 });
    if (t < C.focusMentor[0]) mentor.style.boxShadow = `0 0 0 ${3 * lit}px ${OM.accent(lit)}`;
    // Then the work the session is about: the review.
    const items = [room.items.challenge, room.items.solution, room.share, ...room.tiles];
    const fr = OM.focus(t, { target: null, others: items, at: C.focusReview[0], until: C.focusReview[1], dim: 0.4, ring: false });
    room.items.review.style.background = OM.accent(0.1 * fr);
    if (t >= C.focusMentor[1]) mentor.style.boxShadow = "none";

    OM.collapse(room.el, t, C.collapse[0], C.collapse[1], reviewWorldY());
    brand.el.style.top = reviewWorldY() - slashBottom + "px"; // the line arrives level with the mark
    thread.draw(t);
    brand.render(t, { resolve: C.signature[1], underline: sig.underline, taglineAt: C.tagline, ctaAt: C.cta });
  }
  window.__omTimeline = OM.film({ duration: D.duration, render });
})();
