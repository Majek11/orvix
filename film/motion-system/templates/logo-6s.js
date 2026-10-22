/* 6-second logo reveal (see logo-6s.timing.js). */
(function () {
  const OM = window.OrvixMotion, D = OM.timings["logo-6s"], C = D.cues;
  const { world, svg } = OM.stage(document.getElementById("stage"));
  const brand = OM.brand(world, { x: 0, y: 0 });
  const sig = brand.keys(C.signature[0], C.signature[1], 0);
  // The approach starts 1100 px left of the mark: off-screen, so the line enters the frame already moving.
  const thread = OM.thread(svg, { route: brand.route(1100), head: sig.head, tail: sig.tail, fadeHeadAt: C.signature[1] });
  const [cx, cy] = brand.center;
  const cam = OM.camera([[0, cx - 30, cy, 0.985], [C.signature[1], cx - 6, cy, 1.0], [D.duration, cx, cy, 1.035]]);
  function render(t) {
    OM.applyCamera(world, cam(t));
    thread.draw(t);
    brand.render(t, { resolve: C.signature[1], underline: sig.underline, taglineAt: C.tagline, ctaAt: C.cta });
  }
  window.__omTimeline = OM.film({ duration: D.duration, render });
})();
