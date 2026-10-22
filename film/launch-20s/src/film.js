/*
 * Orvix launch film: one deterministic render(t) drives every frame.
 *
 * HyperFrames seeks a paused GSAP timeline; a single linear tween over a proxy object calls render(t)
 * with the exact frame time. Every scene lives in one "world" that a camera moves through, and the
 * orange thread is routed through anchor elements measured on screen each frame, so it stays attached
 * to the interface whatever the camera or the layout does. There are no cuts.
 */
(function () {
  const F = window.ORVIX_FILM;
  const C = F.CUES;
  const $ = (s) => document.querySelector(s);
  /** The brand accent from the CSS token, as rgba() with the given alpha. */
  const ACCENT = getComputedStyle(document.documentElement).getPropertyValue("--accent-rgb").trim();
  const accent = (a) => `rgba(${ACCENT},${a})`;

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
        const e = sx(t) - x;
        const d = dx(t);
        if (Math.abs(e) < 1e-6 || Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      return sy(clamp(t));
    };
  }
  const E = {
    linear: (x) => x,
    inOut: bezier(0.65, 0, 0.35, 1),
    out: bezier(0.16, 1, 0.3, 1),
    outSoft: bezier(0.22, 0.61, 0.36, 1),
    in: bezier(0.55, 0, 0.9, 0.4),
    drift: bezier(0.45, 0, 0.55, 1),
  };
  const ramp = (t, a, b, ease = E.inOut) => ease(clamp((t - a) / (b - a)));

  /** Monotone cubic interpolation (Fritsch–Carlson): smooth velocity, no overshoot. */
  function monotone(keys) {
    const n = keys.length, xs = keys.map((k) => k[0]), ys = keys.map((k) => k[1]);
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
  // [t, x, y, scale, rotateY°]: a single path through the world, interpolated smoothly.
  const CAM = [
    [0.0, 0, -18, 1.3, 0],
    [2.4, 0, -26, 1.22, 0],
    [3.2, -60, 277, 0.56, 0],
    [3.92, -48, 268, 0.57, 0],
    [4.35, 2400, 0, 0.84, -6],
    [4.85, 3780, -110, 0.98, 0],
    [5.9, 3810, -80, 1.0, 0],
    [6.75, 3990, 300, 1.04, 0],
    [7.95, 4400, 384, 1.24, 0],
    [11.1, 4425, 392, 1.27, 0],
    [12.3, 6320, 380, 0.9, 0],
    [14.0, 6332, 384, 0.92, 0],
    [15.2, 7480, 560, 0.98, 0],
    [16.25, 8528, 655, 1.0, 0],
    [20.0, 8528, 655, 1.05, 0],
  ];
  const camX = monotone(CAM.map((k) => [k[0], k[1]]));
  const camY = monotone(CAM.map((k) => [k[0], k[2]]));
  const camLogS = monotone(CAM.map((k) => [k[0], Math.log(k[3])]));
  const camRY = monotone(CAM.map((k) => [k[0], k[4]]));
  const camera = (t) => ({ x: camX(t), y: camY(t), s: Math.exp(camLogS(t)), ry: camRY(t) });

  // ── code rendering ─────────────────────────────────────────────────────────
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  function tokens(line) {
    const out = [];
    const re = /("[^"]*")|(@\w+)|\b(var|return|new|if)\b|([(){};.,!])|([^"@(){};.,!]+?)(?=$|"|@|[(){};.,!]|\b(?:var|return|new|if)\b)/g;
    let m;
    while ((m = re.exec(line))) {
      if (m[0] === "") { re.lastIndex++; continue; }
      const cls = m[1] ? "s" : m[2] ? "a" : m[3] ? "k" : m[4] ? "p" : "";
      out.push([cls, m[0]]);
    }
    return out;
  }
  /** Syntax-coloured HTML of the first n characters of a line. */
  function codeHTML(line, n = Infinity) {
    let left = n, html = "";
    for (const [cls, text] of tokens(line)) {
      if (left <= 0) break;
      const part = text.slice(0, left);
      left -= part.length;
      html += cls ? `<span class="${cls}">${esc(part)}</span>` : esc(part);
    }
    return html;
  }

  // ── build the DOM that is generated rather than written by hand ─────────────
  const DIFF = [
    { no: "40", kind: "ctx", text: '@PostMapping("/api/v1/charge")' },
    { no: "41", kind: "old", id: "l41", text: "ChargeResponse charge(ChargeRequest req) {" },
    { group: "A", lines: ['ChargeResponse charge(@RequestHeader("Idempotency-Key")', "                      String key, ChargeRequest req) {"] },
    { no: "42", kind: "old", id: "l42", text: "  var tx = transactions.save(Transaction.from(req));" },
    { no: "43", kind: "old", id: "l43", text: "  return ChargeResponse.of(tx);" },
    { hunk: [
      { group: "B", lines: ["  return idempotency.findResponse(key)", "      .orElseGet(() -> chargeOnce(key, req));"] },
      { group: "C", lines: ["  if (!idempotency.reserve(key))", "      return idempotency.awaitResponse(key);", "  return chargeOnce(key, req);"] },
    ] },
    { no: "44", kind: "ctx", text: "}" },
  ];
  const line = (no, kind, text, id) =>
    `<div class="dl ${kind}"${id ? ` id="${id}"` : ""}><span class="bg"></span><span class="no">${no}</span><span class="sg">${kind === "add" ? "+" : "-"}</span><span class="tx">${codeHTML(text)}<span class="strike"></span></span></div>`;
  const group = (g) => `<div class="grp" id="grp-${g.group}" style="height:0;overflow:hidden">${g.lines.map((l) => line("", "add", l)).join("")}</div>`;
  $("#ed-body").innerHTML = DIFF.map((d) => {
    if (d.group) return group(d);
    if (d.hunk) return `<div id="hunk" style="position:relative">${d.hunk.map(group).join("")}<div class="anc" id="a-hunk" style="left:0;top:50%"></div></div>`;
    return line(d.no, d.kind, d.text, d.id);
  }).join("");
  // Anchors on the line the thread underlines in scene 02.
  const l42 = $("#l42 .tx");
  l42.insertAdjacentHTML("beforeend", '<span class="anc" id="a-save" style="left:24px;top:30px"></span><span class="anc" id="a-save-end" style="left:100%;top:30px"></span>');
  $("#editor").insertAdjacentHTML("beforeend", '<div class="anc" id="a-gutter" style="right:22px;left:auto;top:0"></div>');

  $("#share-code").innerHTML = [
    '@PostMapping("/api/v1/charge")',
    'ChargeResponse charge(@RequestHeader("Idempotency-Key")',
    "                      String key, ChargeRequest req) {",
    "  if (!idempotency.reserve(key))",
    "      return idempotency.awaitResponse(key);",
    "  return chargeOnce(key, req);",
    "}",
  ].map((l) => codeHTML(l)).join("\n");

  for (const el of document.querySelectorAll(".title")) {
    for (const node of [...el.querySelectorAll(".h1l"), ...(el.querySelector(".h1l") ? [] : [el])]) {
      const words = node.childNodes[0].textContent.split(" ");
      node.childNodes[0].replaceWith(...words.flatMap((w, i) => {
        const s = document.createElement("span");
        s.className = "w";
        s.textContent = w;
        return i < words.length - 1 ? [s, document.createTextNode(" ")] : [s];
      }));
    }
  }

  // Brand anchors from the favicon geometry ("//" mark, viewBox 16 17 33 30 drawn at 160 px wide).
  const K = 160 / 33;
  const mk = (vx, vy) => [(vx - 16) * K, (vy - 17) * K];
  const place = (id, [x, y]) => Object.assign($(id).style, { left: x + "px", top: y + "px" });
  place("#a-sa-bot", mk(21, 46)); place("#a-sa-top", mk(31, 18));
  place("#a-sb-top", mk(44, 18)); place("#a-sb-bot", mk(34, 46));
  const ulY = mk(0, 46)[1] + 34;
  place("#a-ul-start", [mk(34, 46)[0], ulY]);

  // ── thread route ───────────────────────────────────────────────────────────
  function rect(sel) {
    const r = $(sel).getBoundingClientRect();
    return r;
  }
  const pt = (sel) => { const r = rect(sel); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const X = (sel, dx = 0, side = "mid") => () => { const r = rect(sel); return (side === "left" ? r.left : side === "right" ? r.right : r.left + r.width / 2) + dx; };
  const Y = (sel, dy = 0, side = "mid") => () => { const r = rect(sel); return (side === "top" ? r.top : side === "bottom" ? r.bottom : r.top + r.height / 2) + dy; };
  const P = (sel) => () => pt(sel);
  const XY = (fx, fy) => () => [fx(), fy()];
  const ROOM_GAP = () => { const a = rect("#share"), b = rect("#eng-panel"); return (a.right + b.left) / 2; };
  const scaleNow = () => camera(window.__t || 0).s;

  const ROUTE = [
    { at: () => { const r = rect("#cur"); return [r.left + r.width / 2, r.bottom]; } }, // 0 cursor
    { at: XY(X("#cur"), Y("#h1-l2", 18, "bottom")) },                // 1
    { at: XY(X("#h1-l2", 0, "right"), Y("#h1-l2", 18, "bottom")) }, // 2 end of the headline underline
    { at: XY(X("#panel", -60, "left"), Y("#h1-l2", 18, "bottom")) }, // 3
    { at: XY(X("#panel", -60, "left"), Y("#a-ps-bl")) },             // 4
    { at: P("#a-ps-bl") },                                          // 5 Payment Service boundary
    { at: P("#a-ps-tl") },                                          // 6
    { at: P("#a-ps-tr") },                                          // 7
    { at: P("#a-redis") },                                          // 8 → Redis
    { at: XY(X("#a-redis"), Y("#a-save")) },                        // 9
    { at: P("#a-save-end") },                                       // 10 underlines transactions.save(...)
    { at: XY(X("#a-gutter"), Y("#a-save")) },                       // 11
    { at: XY(X("#a-gutter"), Y("#a-hunk")) },                       // 12 brackets the new lines
    { at: XY(X("#comment", -16, "left"), Y("#a-hunk")) },           // 13 → review comment
    { at: XY(X("#comment", -16, "left"), Y("#comment", 16, "bottom")) }, // 14
    { at: XY(X("#comment", 16, "right"), Y("#comment", 16, "bottom")) }, // 15
    { at: XY(X("#room", -40, "left"), Y("#comment", 16, "bottom")) },    // 16
    { at: XY(X("#room", -40, "left"), Y("#room", -46, "top")) },          // 17
    { at: XY(ROOM_GAP, Y("#room", -46, "top")) },                    // 18
    { at: XY(ROOM_GAP, Y("#ep-review .ep-text", 6, "bottom")) },     // 19 down between the shared screen and the panel
    { at: XY(X("#ep-review .ep-text", 0, "right"), Y("#ep-review .ep-text", 6, "bottom")) }, // 20 underlines the review
    { at: XY(X("#a-sa-bot", -300), Y("#a-sa-bot")) },               // 21 alone, into the dark (aimed at the mark's baseline)
    { at: XY(X("#a-sa-bot", -300), Y("#a-sa-bot")) },               // 22
    { at: P("#a-sa-bot"), sharp: true },                            // 23 the mark: first stroke
    { at: P("#a-sa-top"), sharp: true },                            // 24
    { at: P("#a-sb-top"), sharp: true, gap: true },                 // 25 pen lift, second stroke
    { at: P("#a-sb-bot"), sharp: true },                            // 26
    { at: P("#a-ul-start"), sharp: true },                          // 27 the signature underline
    { at: XY(X("#wordmark", -8, "right"), Y("#a-ul-start")), sharp: true }, // 28
  ];

  // Head and tail along the route: [t0, t1, u0, u1, ease]. u = anchor index (fractions allowed).
  const HEAD = F.THREAD.map(([t0, t1, u0, u1, e]) => [t0, t1, u0, u1, E[e]]);
  // The thread lets go of what it has finished with: after each scene its history is pulled through.
  const TAIL = [
    [7.0, 8.3, 0, 10, E.inOut],
    [11.4, 12.4, 10, 13, E.inOut],
    [13.9, 15.0, 13, 19.6, E.inOut],
    [15.0, 17.35, 19.6, 23, E.in],
    [17.45, 17.95, 23, 27, E.inOut],
  ];

  /** Position along the route (in arc length) for a key table at time t. */
  function along(keys, t, cum) {
    const Lu = (u) => { const i = Math.min(Math.floor(u), cum.length - 2); return cum[i] + (cum[i + 1] - cum[i]) * (u - i); };
    let s = Lu(keys[0][2]);
    if (t < keys[0][0]) return { s: keys === HEAD ? -1 : s, moving: false };
    let moving = false;
    for (const [t0, t1, u0, u1, ease] of keys) {
      if (t >= t1) s = Lu(u1);
      else if (t >= t0) { s = lerp(Lu(u0), Lu(u1), ease((t - t0) / (t1 - t0))); moving = true; }
    }
    return { s, moving };
  }

  function drawThread(t) {
    const pts = ROUTE.map((r) => r.at());
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const head = along(HEAD, t, cum);
    const tail = along(TAIL, t, cum);
    const line = $("#thread-line"), glow = $("#thread-glow"), dot = $("#thread-head"), dotGlow = $("#thread-head-glow");
    if (head.s < 0) {
      line.setAttribute("d", ""); glow.setAttribute("d", "");
      dot.style.opacity = dotGlow.style.opacity = 0;
      return;
    }
    const s0 = Math.min(tail.s, head.s), s1 = head.s;
    // Walk the polyline between s0 and s1, emitting subpaths (pen lifts start a new one).
    const subpaths = [];
    let cur = null;
    for (let i = 1; i < pts.length; i++) {
      const a = cum[i - 1], b = cum[i];
      if (b <= s0 || a >= s1) continue;
      const p0 = pts[i - 1], p1 = pts[i], len = b - a || 1;
      const from = clamp((s0 - a) / len), to = clamp((s1 - a) / len);
      const q0 = [lerp(p0[0], p1[0], from), lerp(p0[1], p1[1], from)];
      const q1 = [lerp(p0[0], p1[0], to), lerp(p0[1], p1[1], to)];
      if (ROUTE[i].gap) { cur = null; continue; }
      if (!cur) { cur = [{ p: q0, sharp: true }]; subpaths.push(cur); }
      cur.push({ p: q1, sharp: to < 1 || !!ROUTE[i].sharp });
    }
    let d = "";
    for (const sp of subpaths) {
      d += `M${sp[0].p[0].toFixed(2)} ${sp[0].p[1].toFixed(2)}`;
      for (let k = 1; k < sp.length; k++) {
        const v = sp[k].p;
        if (k < sp.length - 1 && !sp[k].sharp) {
          const prev = sp[k - 1].p, next = sp[k + 1].p;
          const l1 = Math.hypot(v[0] - prev[0], v[1] - prev[1]), l2 = Math.hypot(next[0] - v[0], next[1] - v[1]);
          const r = Math.min(18, l1 / 2, l2 / 2);
          if (r > 0.5) {
            const a = [v[0] - ((v[0] - prev[0]) / l1) * r, v[1] - ((v[1] - prev[1]) / l1) * r];
            const b = [v[0] + ((next[0] - v[0]) / l2) * r, v[1] + ((next[1] - v[1]) / l2) * r];
            d += ` L${a[0].toFixed(2)} ${a[1].toFixed(2)} Q${v[0].toFixed(2)} ${v[1].toFixed(2)} ${b[0].toFixed(2)} ${b[1].toFixed(2)}`;
            continue;
          }
        }
        d += ` L${v[0].toFixed(2)} ${v[1].toFixed(2)}`;
      }
    }
    line.setAttribute("d", d);
    glow.setAttribute("d", d);
    const last = subpaths.length ? subpaths[subpaths.length - 1] : null;
    const hp = last ? last[last.length - 1].p : pts[0];
    for (const c of [dot, dotGlow]) { c.setAttribute("cx", hp[0]); c.setAttribute("cy", hp[1]); }
    const headAlpha = (head.moving ? 1 : 0.55) * (1 - ramp(t, 17.4, 17.75));
    dot.style.opacity = headAlpha;
    dotGlow.style.opacity = 0.4 * headAlpha;
    window.__threadHead = hp;
  }

  // ── titles ─────────────────────────────────────────────────────────────────
  const TITLES = [
    { el: "#h1", at: C.headline1, home: [-55, 273] },
    { el: "#h2", at: 4.5, home: [3780, -110] },
    { el: "#h3", at: 8.4, home: [4400, 384] },
    { el: "#h4", at: C.headline4, home: [6320, 380] },
  ];
  function titles(t, cam) {
    for (const ti of TITLES) {
      const el = $(ti.el);
      const k = 0.85 * cam.s;
      el.style.transform = `translate(${((ti.home[0] - cam.x) * k).toFixed(2)}px, ${((ti.home[1] - cam.y) * k).toFixed(2)}px)`;
      el.querySelectorAll(".w").forEach((w, i) => {
        const p = ramp(t, ti.at + i * 0.07, ti.at + i * 0.07 + 0.55, E.out);
        w.style.opacity = p;
        w.style.transform = `translateY(${((1 - p) * 0.32).toFixed(3)}em)`;
      });
    }
  }

  // ── per-scene state ────────────────────────────────────────────────────────
  const typed = (t, start, cps, len) => Math.max(0, Math.min(len, Math.floor((t - start) * cps)));
  const CURSOR = '<span id="cur" style="display:inline-block;width:3px;height:34px;vertical-align:-7px;margin-left:2px;background:#f5f3ee"></span>';
  function cursorAlpha(t) {
    const fade = 1 - ramp(t, C.threadBirth, C.threadBirth + 0.25);
    if (t < C.cursorOn) return 0;
    const typing = F.TYPING.some((ty) => t >= ty.start && t < ty.start + F.CODE[ty.line].length / ty.cps + 0.08) ||
      (t >= F.CURL_TYPING.start && t < F.CURL_TYPING.start + F.CURL.length / F.CURL_TYPING.cps + 0.08);
    const blink = typing ? 1 : ((t - C.cursorOn) % 1.06) < 0.53 ? 1 : 0.15;
    return blink * fade;
  }

  function scene1(t) {
    // Code typed line by line, then the request and its successful response.
    let curLine = 0, html = [];
    for (const ty of F.TYPING) {
      const text = F.CODE[ty.line];
      const n = typed(t, ty.start, ty.cps, text.length);
      if (t >= ty.start) curLine = ty.line;
      html.push(codeHTML(text, n));
    }
    const curlN = typed(t, F.CURL_TYPING.start, F.CURL_TYPING.cps, F.CURL.length);
    const inTerminal = t >= F.CURL_TYPING.start;
    const atPrompt = t >= C.ok + 0.05;
    if (!inTerminal) html[curLine] += CURSOR;
    $("#s1-code").innerHTML = html.join("\n");
    $("#s1-curl").innerHTML = (inTerminal ? `<span class="dim">$</span>${esc(F.CURL.slice(1, curlN))}` : "") + (inTerminal && !atPrompt ? CURSOR : "");
    $("#s1-ok").style.opacity = t >= C.ok ? 1 : 0;
    $("#s1-prompt").style.opacity = atPrompt ? 1 : 0;
    $("#s1-cursor-slot").innerHTML = atPrompt ? " " + CURSOR : "";
    const cur = $("#cur");
    if (cur) cur.style.opacity = cursorAlpha(t);

    // The card materialises around the code; the system appears as the camera pulls back.
    const chrome = ramp(t, 0.45, 1.3);
    const card = $("#code-card");
    card.style.background = `rgba(27,26,24,${chrome})`;
    card.style.borderColor = `rgba(43,42,39,${chrome})`;
    card.querySelector(".card-head").style.opacity = chrome;
    card.querySelector(".card-head").style.borderColor = `rgba(43,42,39,${chrome})`;
    card.querySelector(".term").style.borderColor = `rgba(43,42,39,${ramp(t, 1.9, 2.2)})`;
    const sys = [
      ["#s1-tag", 2.45], ["#n-gw", 2.5], ["#s1-wires", 2.55], ["#n-pos", 2.6], ["#n-db", 2.55],
    ];
    for (const [sel, at] of sys) {
      const p = ramp(t, at, at + 0.6, E.out);
      $(sel).style.opacity = p;
    }
    $("#w-retry").style.strokeDashoffset = (-t * 40).toFixed(1);
    const dup = ramp(t, 2.8, 3.1, E.out);
    $("#dup-row").style.opacity = dup;
    $("#dup-row").style.background = `rgba(201,139,124,${0.14 * dup})`; // a problem state, not the accent
    $("#dup-note").style.opacity = ramp(t, 2.95, 3.3, E.out);
  }

  function scene2(t) {
    const panel = $("#panel");
    const open = ramp(t, 3.95, 4.75, E.out);
    // During the push into the code the panel slides away beneath the editor (a move, not a fade).
    const away = ramp(t, 6.95, 7.85, E.in);
    panel.style.transform = `translate(${(-away * 2600).toFixed(1)}px, ${(away * 520).toFixed(1)}px) scale(${lerp(0.965, 1, open) * lerp(1, 0.94, away)})`;
    panel.style.boxShadow = `0 ${lerp(40, 90, away)}px ${lerp(120, 200, away)}px rgba(0,0,0,0.55)`;
    [...panel.children].forEach((c, i) => {
      if (c.tagName === "svg" || c.classList.contains("anc")) return;
      c.style.opacity = ramp(t, 4.15 + i * 0.04, 4.75 + i * 0.04, E.out);
    });
    const traced = ramp(t, 5.0, 5.8);
    $("#arch-ps").style.borderColor = `rgb(${Math.round(lerp(200, 21, traced))},${Math.round(lerp(194, 20, traced))},${Math.round(lerp(181, 15, traced))})`;
    const linked = ramp(t, C.connectRedis - 0.05, C.connectRedis + 0.3, E.out);
    $("#arch-redis").style.borderColor = accent(lerp(0, 1, linked));
    $("#arch-redis").style.borderStyle = linked > 0.5 ? "solid" : "dashed";
  }

  function scene3(t) {
    const ed = $("#editor");
    ed.style.width = lerp(728, 860, ramp(t, 7.2, 7.95)) + "px";
    const unfold = ramp(t, C.diffUnfold[0], C.diffUnfold[1]);
    for (const id of ["#l41", "#l42", "#l43"]) {
      const el = $(id);
      const p = ramp(t, C.diffUnfold[0] + 0.05, C.diffUnfold[0] + 0.45);
      el.classList.toggle("del", p > 0.02);
      el.querySelector(".tx").style.opacity = lerp(1, 0.5, p);
      el.querySelector(".strike").style.width = p * 100 + "%";
      el.querySelector(".bg").style.opacity = p;
    }
    const lh = 34;
    $("#grp-A").style.height = lerp(0, 2 * lh, unfold) + "px";
    const improve = ramp(t, C.improve[0], C.improve[1]);
    $("#grp-B").style.height = lerp(0, 2 * lh, ramp(t, C.diffUnfold[0] + 0.15, C.diffUnfold[1] + 0.1)) * (1 - improve) + "px";
    $("#grp-C").style.height = lerp(0, 3 * lh, improve) + "px";

    // Submit: the button is pressed, the iteration chip appears; iteration 2 after the review.
    const press = t >= C.submit && t < C.submit + 0.12 ? 0.94 : 1;
    const sub = $("#ed-submit");
    sub.style.transform = `scale(${press})`;
    const submitted = t >= C.submit + 0.1;
    sub.textContent = submitted ? "Submitted" : "Submit your work";
    sub.style.background = submitted ? "transparent" : "#f5f3ee";
    sub.style.color = submitted ? "#b9b2a5" : "#15140f";
    sub.style.boxShadow = submitted ? "inset 0 0 0 1px #3a3934" : "none";
    const iter = $("#ed-iter");
    iter.style.opacity = ramp(t, C.submit + 0.1, C.submit + 0.4, E.out);
    iter.textContent = t >= C.improve[0] + 0.25 ? "Iteration 2" : "Iteration 1";
    $("#ed-submit").style.opacity = 1;

    const cm = $("#comment");
    const cp = ramp(t, C.comment - 0.15, C.comment + 0.35, E.out);
    cm.style.opacity = cp;
    cm.style.transform = `translateY(${lerp(18, 0, cp)}px)`;
    const fixed = ramp(t, C.improve[0] + 0.3, C.improve[1] + 0.1, E.out);
    const cf = $("#c-fixed");
    cf.style.height = lerp(0, 40, fixed) + "px";
    cf.style.opacity = fixed;
  }

  function scene4(t) {
    const room = $("#room");
    const appear = ramp(t, 11.3, 12.1, E.out);
    const collapse = ramp(t, C.collapse[0], C.collapse[1], E.inOut);
    room.style.opacity = appear * (1 - ramp(t, C.collapse[0] + 0.45, C.collapse[1]));
    // Collapse into the thread, which underlines the review item.
    const ep = $("#ep-review .ep-text");
    const originY = ep.offsetTop + ep.offsetHeight + 6 + $("#ep-review").offsetTop + $("#eng-panel").offsetTop;
    room.style.transformOrigin = `50% ${originY}px`;
    room.style.transform = `scaleY(${lerp(1, 0.004, collapse)}) scaleX(${lerp(1, 0.985, collapse)})`;
    const mentorLit = ramp(t, 12.15, 12.4, E.out) * (1 - ramp(t, 13.2, 13.8));
    const mentor = $("#tile-mentor");
    const speak = t > 12.4 && t < 14.1 ? 0.5 + 0.5 * Math.sin((t - 12.4) * 7.5) : 0;
    mentor.style.boxShadow = `0 0 0 ${lerp(0, 3, mentorLit)}px ${accent(mentorLit)}, inset 0 0 0 ${2 + 1.5 * speak}px rgba(245,243,238,${0.18 + 0.25 * speak * (1 - mentorLit)})`;
    const rev = ramp(t, 12.5, 12.8, E.out);
    $("#ep-review").style.background = accent(0.1 * rev);
  }

  function scene5(t) {
    const res = ramp(t, C.resolution - 0.06, C.resolution + 0.28, E.out);
    for (const id of ["#slash-a", "#slash-b"]) {
      const el = $(id);
      el.style.opacity = t >= C.resolution - 0.06 ? 1 : 0;
      el.style.transform = `scaleX(${lerp(0.16, 1, res)})`;
    }
    // Each letter rises as the signature underline passes beneath it. Computed from the head's key
    // (not from previous frames), so any frame can be rendered on its own.
    const ulKey = HEAD[HEAD.length - 1];
    const ul0 = rect("#a-ul-start").left, ul1 = rect("#wordmark").right - 8;
    document.querySelectorAll("#wordmark span").forEach((sp) => {
      const r = sp.getBoundingClientRect();
      const f = clamp((r.left + r.width * 0.35 - ul0) / (ul1 - ul0));
      let at = ulKey[1];
      for (let k = 0; k <= 200; k++) {
        const tt = ulKey[0] + ((ulKey[1] - ulKey[0]) * k) / 200;
        if (ulKey[4]((tt - ulKey[0]) / (ulKey[1] - ulKey[0])) >= f) { at = tt; break; }
      }
      const p = ramp(t, at, at + 0.32, E.out);
      sp.style.opacity = p;
      sp.style.transform = `translateY(${lerp(0.08, 0, p)}em)`;
    });
    const tg = ramp(t, C.tagline, C.tagline + 0.6, E.out);
    $("#tagline").style.opacity = tg;
    $("#tagline").style.transform = `translateY(${lerp(16, 0, tg)}px)`;
    const cta = ramp(t, C.cta, C.cta + 0.6, E.out);
    $("#cta").style.opacity = cta;
    $("#cta").style.transform = `translateY(${lerp(12, 0, cta)}px)`;
  }

  function render(t) {
    window.__t = t;
    const cam = camera(t);
    $("#world").style.transform =
      `translate(960px,540px) rotateY(${cam.ry.toFixed(3)}deg) scale(${cam.s.toFixed(5)}) translate(${(-cam.x).toFixed(2)}px,${(-cam.y).toFixed(2)}px)`;
    scene1(t);
    scene2(t);
    scene3(t);
    scene4(t);
    titles(t, cam);
    drawThread(t);
    scene5(t);
  }

  const proxy = { t: 0 };
  const tl = gsap.timeline({ paused: true });
  tl.to(proxy, { t: F.DURATION, duration: F.DURATION, ease: "none", onUpdate: () => render(proxy.t) }, 0);
  window.__orvixTimeline = tl; // registered as window.__timelines["main"] in index.html
  window.__orvixRender = render;
  document.fonts.ready.then(() => render(proxy.t));
  render(0);
})();
