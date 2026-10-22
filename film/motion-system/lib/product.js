/*
 * Verified Orvix product surfaces, rebuilt for motion.
 *
 * These are faithful representations of real screens, not captures: structure and labels come from
 * the product source, content from real seed data, and they are recoloured to the motion palette.
 * Never add a label, control or capability here that the product does not have.
 *
 *   challengePanel → orvix-web/src/app/(dashboard)/journey/workspace (labels), seed: V13/V17/V20 migrations
 *   meetRoom       → orvix-web/src/app/meet/[sessionId]/components (EngineeringPanel, MeetToolbar, TrackView)
 *   codeCard       → a terminal/editor card (generic; used for "code that runs")
 */
(function () {
  const OM = window.OrvixMotion;
  const T = OM.tokens;
  const { h } = OM;

  /** Real work-assignment content (orvix-api/src/main/resources/db/migration/V13__payflow_work_assignments.sql). */
  const SEED = {
    company: "PayFlow",
    service: "Payment Service",
    tasks: {
      "TASK-241": {
        title: "TASK-241: Implement Idempotency Protection",
        summary: "Ensure payment API handles duplicate requests gracefully.",
        business: "Merchants are reporting duplicate charges when their point-of-sale systems experience network drops and retry the same checkout request.",
        engineering: "The /api/v1/charge endpoint currently inserts a new record into the transactions table on every request. It does not inspect the incoming Idempotency-Key header.",
        requirements: [
          "Requests with a previously seen Idempotency-Key within 24 hours return the original response without double charging.",
          "Concurrent identical requests must not create race conditions.",
        ],
        meta: "Intermediate · 60 min",
      },
      "TASK-242": {
        title: "TASK-242: Improve Transaction State Handling",
        summary: "Fix bug where interrupted transactions stay in PENDING state indefinitely.",
        business: "Transactions that get interrupted midway (e.g. server crash) are stuck in a PENDING state indefinitely, locking up merchant funds.",
        engineering: "We rely on synchronous HTTP calls to banking partners. If the JVM dies while waiting, the DB transaction rolls back but the logical state remains PENDING.",
        requirements: [
          "Build a reconciliation cron job that sweeps PENDING transactions older than 15 minutes.",
          "Query the banking partner API to verify true status.",
          "Update local DB safely.",
        ],
        meta: "Advanced · 60 min",
      },
    },
    // V17 / V20: PayFlow's architecture.
    architecture: ["API Gateway", "Payment Service", "Transaction Service", "PostgreSQL"],
  };

  /**
   * The work-assignment (challenge) screen: breadcrumb, title, summary, engineering context
   * (architecture), business context, requirements. Light product surface.
   *   options.architecture: [{ id, label, w }] (defaults to PayFlow's); options.extra: extra nodes below
   *   options.sections: which sections to show, default all.
   * Returns { el, parts: { title, arch: {id: el}, … } }.
   */
  function challengePanel({ x, y, w = 1560, height = 1180, task = "TASK-241", architecture, extra = [], id = "om-challenge", sections = ["context", "business", "requirements"] }) {
    const d = SEED.tasks[task];
    const el = OM.panel({ x, y, w, h: height, theme: "light", id });
    const parts = { arch: {} };
    const top = h("div", { class: "om-ch-top" }, h("span", { text: `${SEED.company}  ·  ${SEED.service}  ·  Work assignment` }), OM.chip(d.meta));
    el.append(top);
    parts.title = h("div", { class: "om-ch-title", text: d.title });
    parts.summary = h("div", { class: "om-ch-sub", text: d.summary });
    el.append(parts.title, parts.summary);
    let yy = 262;
    if (sections.includes("context")) {
      el.append(OM.place(OM.label("Engineering context"), 72, yy));
      const nodes = (architecture || [
        { id: `${id}-gw`, label: SEED.architecture[0], x: 72, w: 250 },
        { id: `${id}-ps`, label: SEED.architecture[1], x: 392, w: 300 },
        { id: `${id}-ts`, label: SEED.architecture[2], x: 762, w: 320 },
        { id: `${id}-db`, label: SEED.architecture[3], x: 1152, w: 336 },
      ]).map((n) => ({ y: yy + 46, h: 84, ...n })); // 46: room for the thread above the components, clear of the label
      const sys = OM.system(el, { nodes: [...nodes, ...extra], edges: nodes.slice(1).map((n, i) => ({ from: nodes[i].id, to: n.id, arrow: false })), theme: "light", size: 23 });
      parts.arch = sys.nodes;
      parts.system = sys;
      yy = extra.length ? 600 : 470; // room for a second row of components only when there is one
    }
    if (sections.includes("business")) {
      const lab = OM.label("Business context");
      OM.place(lab, 72, yy + 12);
      parts.business = h("div", { class: "om-ch-para", text: d.business });
      OM.place(parts.business, 72, yy + 48, 600);
      el.append(lab, parts.business);
      yy += 242;
    }
    if (sections.includes("requirements")) {
      const lab = OM.label("Requirements");
      OM.place(lab, 72, yy);
      parts.requirements = h("ol", { class: "om-ch-req" }, ...d.requirements.map((r) => h("li", { text: r })));
      OM.place(parts.requirements, 72, yy + 36, 600);
      el.append(lab, parts.requirements);
    }
    return { el, parts, data: d };
  }

  /**
   * Orvix Meet: a shared screen tile, two participant tiles (camera off: initials), the Engineering
   * panel (Experience challenge / Engineer solution / Previous reviews) and the toolbar.
   *   people: [{ initials, name, role }] (fictional demo names); shared: code lines on the shared screen.
   */
  function meetRoom({ x, y, w = 1520, height = 800, people, shared, presenter, challenge, solution, review, id = "om-meet" }) {
    const el = OM.panel({ x, y, w, h: height, theme: "dark", id });
    const tile = (cls, sx, sy, sw, sh) => { const t = h("div", { class: `om-tile ${cls}` }); OM.place(t, sx, sy, sw, sh); el.append(t); return t; };
    const share = tile("", 24, 24, 880, 640);
    share.append(h("div", { class: "om-share-code", html: shared.map((l) => OM.code.html(l)).join("\n") }), h("div", { class: "om-tile-label", text: `${presenter} is presenting` }));
    const tiles = people.map((p, i) => {
      const t = tile("person", 928 + i * 292, 24, 276, 190);
      t.id = `${id}-p${i}`;
      t.append(h("div", { class: "om-avatar", text: p.initials }), h("div", { class: "om-tile-label", text: `${p.name} · ${p.role}` }));
      return t;
    });
    const panelEl = h("div", { class: "om-eng" });
    OM.place(panelEl, 928, 234, 568, 430);
    const item = (labelText, text, iid) => h("div", { class: "om-eng-item", id: iid }, h("div", { class: "om-eng-label", text: labelText }), h("div", { class: "om-eng-text", text }));
    const items = {
      challenge: item("Experience challenge", challenge),
      solution: item("Engineer solution", solution),
      review: item("Previous reviews", review, `${id}-review`),
    };
    panelEl.append(h("div", { class: "om-eng-head", text: "Engineering" }), items.challenge, items.solution, items.review);
    el.append(panelEl);
    const icon = (d) => h("span", { class: "om-tb", html: `<svg viewBox="0 0 24 24">${d}</svg>` });
    const toolbar = h("div", { class: "om-toolbar" },
      icon('<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>'), // microphone
      icon('<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 13 6 4V7l-6 4"/>'), // camera
      icon('<rect x="2" y="3" width="20" height="14" rx="2"/><path d="m9 10 3-3 3 3M12 13V7M12 17v4M8 21h8"/>'), // share screen
      icon('<path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>'), // raise hand
      icon('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'), // chat
      h("span", { class: "om-tb leave", text: "Leave" }));
    el.append(toolbar);
    return { el, share, tiles, panel: panelEl, items, toolbar };
  }

  /** A dark code card with a file header, a code area and an optional terminal (for "code that runs"). */
  function codeCard({ x, y, w, file, terminal = true, size = T.type.codeLarge.size, id = "om-codecard" }) {
    const el = h("div", { class: "om-codecard", id, style: { "--om-cc-size": size + "px" } });
    OM.place(el, x, y, w);
    const head = h("div", { class: "cc-head", text: file });
    const code = h("div", { class: "cc-code" });
    el.append(head, code);
    let term = null;
    if (terminal) {
      term = h("div", { class: "cc-term" }, h("div", { class: "cc-line" }), h("div", { class: "cc-line" }), h("div", { class: "cc-line" }));
      el.append(term);
    }
    return { el, head, code, term };
  }

  OM.product = { SEED, challengePanel, meetRoom, codeCard };
})();
