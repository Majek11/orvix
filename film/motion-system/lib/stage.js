/*
 * The standard Orvix frame: warm directional light, a camera looking into a "world" of scenes, the
 * thread overlay, a screen-space layer for editorial titles, a vignette, and static grain (it breaks
 * the 8-bit banding that dark gradients otherwise show after H.264 encoding).
 */
(function () {
  const OM = window.OrvixMotion;

  /** Builds the layers inside `host` (the composition's timed .clip element). Returns the layers. */
  function stage(host) {
    OM.applyTokens();
    host.classList.add("om-stage");
    const light = OM.h("div", { class: "om-light" });
    const world = OM.h("div", { class: "om-world" });
    const camera = OM.h("div", { class: "om-camera" }, world);
    const svg = OM.h("svg", { class: "om-thread", width: 1920, height: 1080, viewBox: "0 0 1920 1080" });
    const screen = OM.h("div", { class: "om-screen" });
    const vignette = OM.h("div", { class: "om-vignette" });
    const grain = OM.h("svg", { class: "om-grain", width: 1920, height: 1080 });
    grain.innerHTML = '<filter id="om-grain-f"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.9 0"/></filter><rect width="1920" height="1080" filter="url(#om-grain-f)"/>';
    host.append(light, camera, svg, screen, vignette, grain);
    return { host, world, svg, screen, camera };
  }
  /** A tiny anchor element at (x, y) inside a container (world or panel coordinates). */
  function anchorAt(container, id, x, y) {
    const a = OM.h("div", { class: "om-anchor", id });
    OM.place(a, x, y);
    container.append(a);
    return "#" + id;
  }

  OM.stage = stage;
  OM.anchorAt = anchorAt;
})();
