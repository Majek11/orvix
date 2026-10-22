/*
 * Orvix motion core: deterministic timing, easing, camera, the film driver.
 *
 * Everything is a pure function of time t (seconds). HyperFrames seeks a paused GSAP timeline frame by
 * frame; OrvixMotion.film() turns that into a single render(t) call, so any frame can be rendered on
 * its own, in any order, with the same result. No Date.now(), no Math.random(), no network.
 */
(function () {
  const OM = (window.OrvixMotion = window.OrvixMotion || {});
  const T = OM.tokens;

  // ── math ───────────────────────────────────────────────────────────────────
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, p) => a + (b - a) * p;

  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = (t) => ((ax * t + bx) * t + cx) * t;
    const sy = (t) => ((ay * t + by) * t + cy) * t;
    const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
    return (x) => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 8; i++) {
        const e = sx(t) - x, d = dx(t);
        if (Math.abs(e) < 1e-6 || Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      return sy(clamp(t));
    };
  }
  /** Named easings from the tokens. Use these; don't invent curves per scene. */
  const ease = {};
  for (const [name, p] of Object.entries(T.ease)) ease[name] = name === "linear" ? (x) => x : bezier(...p);
  const E = (e) => (typeof e === "function" ? e : ease[e || "inOut"]);

  /** 0→1 between times a and b with an easing. The basic building block of every animation. */
  const ramp = (t, a, b, e = "inOut") => E(e)(clamp((t - a) / (b - a)));
  /** 1 while a ≤ t < b, with eased edges of length `edge` (enter and leave). */
  const window_ = (t, a, b, edge = 0.4, e = "inOut") => ramp(t, a, a + edge, e) * (1 - ramp(t, b - edge, b, e));

  /** Monotone cubic interpolation (Fritsch–Carlson): smooth velocity through keys, no overshoot. */
  function monotone(keys) {
    const n = keys.length, xs = keys.map((k) => k[0]), ys = keys.map((k) => k[1]);
    if (n === 1) return () => ys[0];
    const d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
      const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
      if (h > 9) { const s = 3 / Math.sqrt(h); m[i] = s * a * d[i]; m[i + 1] = s * b * d[i]; }
    }
    return (x) => {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      let i = 0;
      while (x > xs[i + 1]) i++;
      const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
    };
  }

  // ── camera ─────────────────────────────────────────────────────────────────
  /**
   * A camera path through a "world" of scenes: keys [t, x, y, scale, rotateY°?, rotateX°?].
   * Scale is interpolated in log space (zooms feel even). Returns cam(t) → {x, y, s, ry, rx}.
   */
  function camera(keys) {
    const ch = (i, f = (v) => v) => monotone(keys.map((k) => [k[0], f(k[i] ?? 0)]));
    const x = ch(1), y = ch(2), ls = ch(3, Math.log), ry = ch(4), rx = ch(5);
    return (t) => ({ x: x(t), y: y(t), s: Math.exp(ls(t)), ry: ry(t), rx: rx(t) });
  }
  /** Points the camera: world coordinates (cam.x, cam.y) land at the centre of the frame. */
  function applyCamera(world, cam) {
    const { width: W, height: H } = T.video;
    world.style.transform =
      `translate(${W / 2}px,${H / 2}px) rotateX(${cam.rx.toFixed(3)}deg) rotateY(${cam.ry.toFixed(3)}deg) ` +
      `scale(${cam.s.toFixed(5)}) translate(${(-cam.x).toFixed(2)}px,${(-cam.y).toFixed(2)}px)`;
  }
  /**
   * Screen-space parallax for editorial titles: the element sits where it was laid out when the
   * camera is at `home`, and slides away at a fraction of the camera's motion. Titles leave the frame
   * physically; they never need to fade out.
   */
  function parallax(el, home, cam, k = T.motion.parallax) {
    const f = k * cam.s;
    el.style.transform = `translate(${((home[0] - cam.x) * f).toFixed(2)}px, ${((home[1] - cam.y) * f).toFixed(2)}px)`;
  }

  // ── tokens → CSS ───────────────────────────────────────────────────────────
  /** Writes the colour, font and thread tokens as CSS custom properties (--om-*) on :root. */
  function applyTokens() {
    const s = document.documentElement.style;
    const kebab = (k) => k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
    for (const [k, v] of Object.entries(T.color)) {
      if (typeof v === "string") s.setProperty(`--om-${kebab(k)}`, v);
      else for (const [k2, v2] of Object.entries(v)) s.setProperty(`--om-${kebab(k)}-${kebab(k2)}`, v2);
    }
    s.setProperty("--om-sans", T.font.sans);
    s.setProperty("--om-mono", T.font.mono);
    for (const [k, v] of Object.entries(T.thread)) s.setProperty(`--om-thread-${kebab(k)}`, v);
  }
  const accent = (a) => `rgba(${T.color.accentRgb},${a})`;

  // ── reduced motion ─────────────────────────────────────────────────────────
  /**
   * True when the library runs in a web page whose visitor asked for reduced motion (or ?motion=reduce).
   * Video renders are unaffected: HyperFrames' headless browser does not set the preference.
   */
  function reducedMotion() {
    try {
      if (new URLSearchParams(location.search).get("motion") === "reduce") return true;
      return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch {
      return false;
    }
  }

  // ── the film driver ────────────────────────────────────────────────────────
  /**
   * Registers a deterministic film. `render(t)` must draw the complete frame for time t.
   * Returns the paused GSAP timeline; the composition registers it on window.__timelines.
   *
   * In a live web page (not a render) with reduced motion requested, the film shows its `poster`
   * frame (default: the last frame, the resolved state) and is never played.
   */
  function film({ duration, render, poster = duration }) {
    const proxy = { t: 0 };
    const tl = gsap.timeline({ paused: true });
    tl.to(proxy, { t: duration, duration, ease: "none", onUpdate: () => render(proxy.t) }, 0);
    const still = reducedMotion();
    const first = still ? poster : 0;
    window.__omRender = render; // used by scripts/snap.py for fast design stills
    window.__omDuration = duration;
    render(first);
    document.fonts.ready.then(() => render(still ? poster : proxy.t));
    tl.__omReduced = still;
    return tl;
  }
  /** For web embeds: plays a film unless the visitor prefers reduced motion. */
  function play(tl) {
    if (!tl.__omReduced) tl.play(0);
  }

  // ── DOM helpers ────────────────────────────────────────────────────────────
  /** Tiny element builder: h("div", {class: "x", style: {left: "4px"}}, child, "text"). */
  function h(tag, attrs = {}, ...children) {
    const svg = ["svg", "path", "polygon", "rect", "circle", "g", "defs", "filter", "feGaussianBlur", "marker", "text", "line"].includes(tag);
    const el = svg ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null) continue;
      if (k === "style" && typeof v === "object") {
        // Custom properties (--x) need setProperty; Object.assign silently drops them.
        for (const [sk, sv] of Object.entries(v)) sk.startsWith("--") ? el.style.setProperty(sk, sv) : (el.style[sk] = sv);
      }
      else if (k === "html") el.innerHTML = v;
      else if (k === "text") el.textContent = v;
      else el.setAttribute(k, v);
    }
    for (const c of children.flat()) if (c != null) el.append(c.nodeType ? c : document.createTextNode(String(c)));
    return el;
  }
  const $ = (sel, root = document) => (typeof sel === "string" ? root.querySelector(sel) : sel);
  /** Absolute placement in world or panel coordinates. */
  const place = (el, x, y, w, hgt) => {
    Object.assign(el.style, { position: "absolute", left: x + "px", top: y + "px", ...(w != null ? { width: w + "px" } : {}), ...(hgt != null ? { height: hgt + "px" } : {}) });
    return el;
  };

  /**
   * Dimming channels. focus() and collapse() each own a named factor per element; the element's
   * filter: opacity() is the product of its factors. Nothing reads back a previous frame's value, so
   * frames rendered in sequence never compound (and any frame can still be rendered alone). Works on
   * top of whatever `opacity` a template sets.
   */
  function dim(el, channel, value) {
    const f = (el.__omDim = el.__omDim || {});
    f[channel] = value;
    let v = 1;
    for (const k in f) v *= f[k];
    el.style.filter = v >= 0.999 ? "" : `opacity(${v.toFixed(4)})`;
  }

  Object.assign(OM, { dim, clamp, lerp, bezier, ease, E, ramp, window: window_, monotone, camera, applyCamera, parallax, applyTokens, accent, reducedMotion, film, play, h, $, place });
})();
