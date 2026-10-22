/*
 * Orvix motion tokens — the single source of brand and motion decisions.
 *
 * Extracted from the approved launch film (film/launch-20s) and the Orvix product
 * (orvix-web/src/app/globals.css, public/favicon.svg, src/lib/site-config.ts). Loaded in the browser
 * (window.OrvixMotion.tokens; CSS custom properties via OrvixMotion.applyTokens()) and in Node
 * (require) by the audio synthesiser and the token documentation generator.
 */
(function (root) {
  const tokens = {
    color: {
      bg: "#141413", // stage: deep charcoal
      surface: "#F2EFE9", // light product surfaces (challenge panel, review card)
      surfaceRaised: "#F7F5F0",
      surfaceLine: "#DDD8CD",
      surfaceBorder: "#C8C2B5",
      surfaceMuted: "#5D5A52",
      surfaceFaint: "#8A857A",
      inkOnDark: "#F5F3EE",
      inkOnLight: "#15140F",
      accent: "#266DF0", // Orvix brand primary (globals.css --primary): thread, // mark, selected emphasis only
      accentRgb: "38, 109, 240",
      accentHead: "#D4E3FF", // the thread's moving tip
      muted: "#8F8A80",
      line: "#2B2A27", // hairlines on dark
      node: "#3A3934",
      codeBg: "#1B1A18",
      codeText: "#E9E5DC",
      syntax: { keyword: "#9C978C", string: "#D8C3A5", annotation: "#B9B2A5", punct: "#8F8A80" },
      // Functional states: restrained, never decorative.
      ok: "#9FBF8F", // success response, added diff lines
      removed: "#C98B7C", // deleted diff lines, a problem row
      problem: "#E9B49B", // a problem note ("charged twice")
      resolved: "#3F5E36", // "Addressed" on light surfaces
      meetBg: "#0E0E0D",
      meetTile: "#191816",
    },
    font: {
      sans: '"Geist", sans-serif', // the Orvix brand typeface
      mono: '"Geist Mono", monospace',
      files: [
        ["Geist", 400, "assets/fonts/geist-sans-latin-400-normal.woff2"],
        ["Geist", 500, "assets/fonts/geist-sans-latin-500-normal.woff2"],
        ["Geist", 600, "assets/fonts/geist-sans-latin-600-normal.woff2"],
        ["Geist Mono", 400, "assets/fonts/geist-mono-latin-400-normal.woff2"],
        ["Geist Mono", 500, "assets/fonts/geist-mono-latin-500-normal.woff2"],
      ],
    },
    // Sizes are px on a 1920×1080 frame, as seen on screen.
    type: {
      display: { size: 98, weight: 600, tracking: "-0.038em", leading: 1.02 }, // two-line opening statement
      headline: { size: 86, weight: 600, tracking: "-0.038em", leading: 1.02 }, // one line per scene
      title: { size: 54, weight: 600, tracking: "-0.028em", leading: 1.1 }, // product titles (TASK-241 …)
      body: { size: 24, weight: 400, leading: 1.5 },
      label: { size: 16, weight: 500, tracking: "0.14em", case: "uppercase", family: "mono" }, // ENGINEERING CONTEXT
      chip: { size: 16, weight: 500, family: "mono" },
      code: { size: 20, lineHeight: 34 }, // readable in a panel
      codeLarge: { size: 28, lineHeight: 46 }, // full-frame code
      wordmark: { size: 200, weight: 600, tracking: "-0.045em" },
      tagline: { size: 40, weight: 400, tracking: "-0.01em" },
      cta: { size: 26, weight: 500 },
      minReadable: 18, // nothing meant to be read renders smaller on screen
    },
    space: { gutter: 160, titleTop: 96, panelPad: 72, radiusPanel: 26, radiusCard: 18, radiusControl: 9 },
    // Cubic-bezier control points; names are used everywhere instead of ad-hoc curves.
    ease: {
      inOut: [0.65, 0, 0.35, 1], // camera moves, line travel between anchors
      out: [0.16, 1, 0.3, 1], // arrivals: words, cards, the line reaching its target
      outSoft: [0.22, 0.61, 0.36, 1],
      in: [0.55, 0, 0.9, 0.4], // departures: panels leaving, the line letting go
      drift: [0.45, 0, 0.55, 1], // slow holds
      linear: [0, 0, 1, 1],
    },
    motion: {
      wordStagger: 0.07, // s between words of a headline
      wordReveal: 0.55, // s per word
      wordRise: 0.32, // em
      cardReveal: 0.5,
      panelOpen: 0.6,
      cameraMove: [0.8, 1.2], // s, a deliberate move between scenes
      typingCps: [90, 130],
      cursorBlink: 1.06,
      collapse: 0.9, // interface folding into the line
      parallax: 0.85, // screen-space titles move at this fraction of the camera
      letterReveal: 0.32,
    },
    thread: {
      width: 3.2,
      glowWidth: 9,
      glowOpacity: 0.32,
      glowBlur: 5,
      cornerRadius: 18,
      headRadius: 4.5,
      headGlowRadius: 13,
      offset: 16, // distance kept from the edge of anything it traces
    },
    hold: { headlineMin: 1.5, brandMin: 2.0, ctaMin: 1.4, endFade: 0.35 },
    audio: { bpm: 100, sampleRate: 48000, peakDbfs: -1.5, targetLufs: -16, toleranceLu: 2.5 },
    brand: {
      name: "Orvix",
      tagline: "Engineering is more than writing code.",
      cta: "Start your engineering journey",
      url: "useorvix.site", // orvix-web/src/lib/site-config.ts
      // The "//" mark exactly as public/favicon.svg draws it (viewBox units).
      mark: { viewBox: [16, 17, 33, 30], slashes: ["18,46 24,46 34,18 28,18", "31,46 37,46 47,18 41,18"], centerlines: [[[21, 46], [31, 18]], [[34, 46], [44, 18]]] },
    },
    video: { width: 1920, height: 1080, fps: 60, codec: "h264", audio: "aac" },
  };
  tokens.beat = 60 / tokens.audio.bpm;

  if (typeof module !== "undefined" && module.exports) module.exports = tokens;
  else (root.OrvixMotion = root.OrvixMotion || {}).tokens = tokens;
})(typeof self !== "undefined" ? self : this);
