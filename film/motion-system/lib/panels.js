/*
 * Interface presentation: product panels with controlled perspective, physical entrances and exits,
 * focus on one meaningful detail at a time, and readable code / diff editors.
 */
(function () {
  const OM = window.OrvixMotion;
  const T = OM.tokens;

  /** A product panel ("light" product surface or "dark" Meet-style surface) in world coordinates. */
  function panel({ x, y, w, h, theme = "light", id }) {
    const el = OM.h("div", { class: `om-panel ${theme}`, id });
    OM.place(el, x, y, w, h);
    return el;
  }

  /**
   * Motion of a panel over time, composed from an entrance (perspective turn toward the camera and a
   * slight scale settle) and an exit (it slides away under what comes next; it never fades).
   *   enter: { at, dur, ry (deg), scale }   exit: { at, dur, dx, dy, scale }
   */
  function panelMotion(el, t, { enter, exit } = {}) {
    let tr = "";
    if (enter) {
      const p = OM.ramp(t, enter.at, enter.at + (enter.dur ?? T.motion.panelOpen), "out");
      tr += `perspective(2000px) rotateY(${OM.lerp(enter.ry ?? 0, 0, p).toFixed(3)}deg) scale(${OM.lerp(enter.scale ?? 0.965, 1, p).toFixed(4)}) `;
    }
    if (exit) {
      const q = OM.ramp(t, exit.at, exit.at + (exit.dur ?? 0.9), "in");
      tr += `translate(${((exit.dx ?? -2600) * q).toFixed(1)}px, ${((exit.dy ?? 520) * q).toFixed(1)}px) scale(${OM.lerp(1, exit.scale ?? 0.94, q).toFixed(4)})`;
    }
    el.style.transform = tr;
  }
  /** Children appear in reading order as a panel opens (subtle, quick). */
  function stagger(children, t, at, step = 0.04, dur = 0.6) {
    [...children].forEach((c, i) => { c.style.opacity = OM.ramp(t, at + i * step, at + i * step + dur, "out"); });
  }

  /**
   * Focus transition: one meaningful detail at a time. The target gains the accent ring and full
   * strength; the other elements step back to `dim` opacity. Returns the focus amount 0–1.
   * Composes with other focus steps and with the element's own opacity (OM.dim channels).
   */
  function focus(t, { target, others = [], at, until = Infinity, dim = 0.38, ring = true, ringWidth = 3 }) {
    const p = OM.window(t, at, until, 0.45);
    // A dimming channel per focus step (see OM.dim): steps compose, frames never compound.
    const channel = `focus@${at}`;
    for (const o of others) if (o) OM.dim(o, channel, OM.lerp(1, dim, p));
    if (target && ring) target.style.boxShadow = `0 0 0 ${(ringWidth * p).toFixed(2)}px ${OM.accent(p)}`;
    return p;
  }

  /**
   * Types lines into an editor's .code spans from a schedule (OrvixMotion.schedule.typing), with the
   * cursor at the typing position. lineIds: the line element ids in schedule order.
   */
  function typeEditor(edEl, t, schedule, lineIds, { cursorOn, cursorOff = Infinity, cursorHeight } = {}) {
    let cur = 0;
    schedule.forEach((s, i) => {
      if (t >= s.start) cur = i;
      edEl.querySelector(`#${lineIds[i]} .code`).innerHTML = OM.code.html(s.text, OM.schedule.typed(t, s));
    });
    const code = edEl.querySelector(`#${lineIds[cur]} .code`);
    code.insertAdjacentHTML("beforeend", OM.code.cursorHTML(cursorHeight));
    code.lastChild.style.opacity = OM.code.cursorAlpha(t, schedule, { on: cursorOn ?? schedule[0].start - 0.2, hideAt: cursorOff });
  }

  /**
   * A code editor whose lines can unfold into a diff.
   *   lines: [{ no?, kind: "ctx" | "old" | "add", text, id?, group? }]
   *   "old" lines can be marked deleted; "add" lines belong to a `group` that opens/closes.
   * Returns { el, body, render(t, { deleteAt, groups: { A: [[t0, t1, open?]], … } }) }.
   */
  function editor({ x, y, w, file, lines, size = T.type.code.size, lineHeight = T.type.code.lineHeight, button, chip, id }) {
    const el = OM.h("div", { class: "om-editor", id, style: { "--om-code-size": size + "px", "--om-code-lh": lineHeight + "px" } });
    OM.place(el, x, y, w);
    const state = OM.h("span", { class: "ed-state" });
    const chipEl = chip ? OM.chip(chip, { on: "dark" }) : null;
    const buttonEl = button ? OM.h("span", { class: "ed-button", text: button }) : null;
    if (chipEl) state.append(chipEl);
    if (buttonEl) state.append(buttonEl);
    el.append(OM.h("div", { class: "ed-head" }, OM.h("span", { text: file }), state));
    const body = OM.h("div", { class: "ed-body" });
    const groups = {};
    const line = (l) => OM.h("div", { class: `om-dl ${l.kind === "add" ? "add" : ""}`, id: l.id },
      OM.h("span", { class: "bg" }), OM.h("span", { class: "no", text: l.no ?? "" }), OM.h("span", { class: "sg", text: l.kind === "add" ? "+" : "-" }),
      OM.h("span", { class: "tx" }, OM.h("span", { class: "code", html: OM.code.html(l.text) }), OM.h("span", { class: "strike" })));
    for (const l of lines) {
      if (l.kind === "add") {
        if (!groups[l.group]) { // clip-path, not overflow: an overflow clip inside the 3D camera loses repainted children
        // in Chromium (lines laid out but never painted). clip-path clips the same way and paints.
        groups[l.group] = OM.h("div", { class: "om-grp", style: { height: "0px", clipPath: "inset(0)" } }); body.append(groups[l.group]); }
        groups[l.group].append(line(l));
      } else body.append(line(l));
    }
    el.append(body);

    function render(t, { deleteAt, groups: g = {} } = {}) {
      if (deleteAt != null) {
        body.querySelectorAll(".om-dl:not(.add)").forEach((d, i) => {
          if (!lines.find((l) => l.kind === "old" && l.id === d.id)) return;
          const p = OM.ramp(t, deleteAt, deleteAt + 0.4);
          d.classList.toggle("del", p > 0.02);
          d.querySelector(".tx").style.opacity = OM.lerp(1, 0.5, p);
          d.querySelector(".strike").style.width = p * 100 + "%";
          d.querySelector(".bg").style.opacity = p;
        });
      }
      for (const [name, el2] of Object.entries(groups)) {
        const n = el2.children.length;
        let open = 0;
        for (const [t0, t1, opening = true] of g[name] || []) {
          const p = OM.ramp(t, t0, t1);
          if (t >= t0) open = opening ? p : 1 - p;
        }
        el2.style.height = (open * n * lineHeight).toFixed(2) + "px";
      }
    }
    return { el, body, groups, chip: chipEl, button: buttonEl, render };
  }

  /**
   * Interface folding into the thread: the element squashes onto the horizontal line at `originY`
   * (px from its top) and is gone at t1. Used when a scene converges into the next one or the brand.
   */
  function collapse(el, t, t0, t1, originY) {
    const p = OM.ramp(t, t0, t1, "inOut");
    el.style.transformOrigin = `50% ${originY}px`;
    el.style.transform = `scaleY(${OM.lerp(1, 0.004, p).toFixed(4)}) scaleX(${OM.lerp(1, 0.985, p).toFixed(4)})`;
    OM.dim(el, "collapse", 1 - OM.ramp(t, OM.lerp(t0, t1, 0.5), t1)); // gone as it lands on the line
    return p;
  }

  Object.assign(OM, { panel, panelMotion, stagger, focus, editor, typeEditor, collapse });
})();
