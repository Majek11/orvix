#!/usr/bin/env node
/* Generates TOKENS.md from lib/tokens.js (the single source). Run: npm run tokens */
const T = require("../lib/tokens.js");
const out = [];
const p = (s = "") => out.push(s);
p("# Orvix brand and motion tokens");
p();
p("Generated from `lib/tokens.js` by `scripts/tokens-doc.js` — edit the tokens, then `npm run tokens`.");
p("Colours are also available to CSS as `--om-*` custom properties (`OrvixMotion.applyTokens()`).");
p();
p("## Colour");
p();
p("| Token | Value | Use |");
p("|---|---|---|");
const use = {
  bg: "Stage (every video)", surface: "Light product surfaces: challenge screen, review card", surfaceRaised: "Components on light surfaces",
  surfaceLine: "Hairlines on light", surfaceBorder: "Component borders on light", surfaceMuted: "Secondary text on light", surfaceFaint: "Labels on light",
  inkOnDark: "Primary text on dark", inkOnLight: "Primary text on light", accent: "**The only accent**: the thread, the // mark, selected emphasis",
  accentRgb: "Accent as r,g,b (for alpha)", accentHead: "The thread's moving tip", muted: "Secondary text and labels on dark", line: "Hairlines on dark",
  node: "Component borders on dark", codeBg: "Code surfaces", codeText: "Code text", ok: "Functional: success, added diff lines", removed: "Functional: deleted lines, a problem row",
  problem: "Functional: a problem note", resolved: "Functional: “Addressed” on light", meetBg: "Orvix Meet surface", meetTile: "Meet tiles",
};
for (const [k, v] of Object.entries(T.color)) {
  if (typeof v === "string") p(`| \`color.${k}\` | \`${v}\` | ${use[k] || ""} |`);
  else for (const [k2, v2] of Object.entries(v)) p(`| \`color.${k}.${k2}\` | \`${v2}\` | Code syntax |`);
}
p();
p("## Typography");
p();
p(`Typeface: **Geist** (${T.font.sans}) and **Geist Mono** (${T.font.mono}) — the Orvix brand fonts, bundled in \`assets/fonts\`.`);
p();
p("| Token | Size (px on 1920×1080) | Weight | Tracking | Leading |");
p("|---|---|---|---|---|");
for (const [k, v] of Object.entries(T.type)) {
  if (typeof v !== "object") { p(`| \`type.${k}\` | ${v} | | | |`); continue; }
  p(`| \`type.${k}\` | ${v.size}${v.family === "mono" ? " (mono)" : ""} | ${v.weight ?? ""} | ${v.tracking ?? ""} | ${v.leading ?? v.lineHeight ?? ""} |`);
}
p();
p("## Space");
p();
for (const [k, v] of Object.entries(T.space)) p(`- \`space.${k}\`: ${v}px`);
p();
p("## Easing (cubic-bezier)");
p();
const easeUse = { inOut: "Camera moves; the line travelling between anchors", out: "Arrivals: words, cards, the line reaching its target", outSoft: "Soft arrivals", in: "Departures: panels leaving, the line letting go", drift: "Slow holds", linear: "Progress bars, pen lifts" };
for (const [k, v] of Object.entries(T.ease)) p(`- \`ease.${k}\` = \`cubic-bezier(${v.join(", ")})\` — ${easeUse[k]}`);
p();
p("## Motion");
p();
for (const [k, v] of Object.entries(T.motion)) p(`- \`motion.${k}\`: ${Array.isArray(v) ? v.join("–") : v}${/Rise/.test(k) ? " em" : /parallax/.test(k) ? " × camera" : /Cps/.test(k) ? " chars/s" : " s"}`);
p();
p("## The thread");
p();
for (const [k, v] of Object.entries(T.thread)) p(`- \`thread.${k}\`: ${v}${/Opacity/.test(k) ? "" : "px"}`);
p();
p("## Hold times (minimum on screen)");
p();
for (const [k, v] of Object.entries(T.hold)) p(`- \`hold.${k}\`: ${v} s`);
p();
p("## Audio");
p();
p(`- Tempo ${T.audio.bpm} BPM (one beat = ${T.beat.toFixed(2)} s); scene boundaries and the brand resolution sit on beats.`);
p(`- ${T.audio.sampleRate} Hz; every score is normalised to ${T.audio.targetLufs} LUFS integrated (± ${T.audio.toleranceLu} LU) with the true peak below ${T.audio.peakDbfs} dBTP.`);
p();
p("## Brand");
p();
p(`- Name: ${T.brand.name}`);
p(`- Tagline: “${T.brand.tagline}”`);
p(`- CTA: “${T.brand.cta}” · URL: \`${T.brand.url}\` (from \`orvix-web/src/lib/site-config.ts\`)`);
p(`- Mark: the “//” of \`orvix-web/public/favicon.svg\` (viewBox ${T.brand.mark.viewBox.join(" ")}; slashes ${T.brand.mark.slashes.map((s) => `\`${s}\``).join(" and ")})`);
p();
p("## Video");
p();
p(`${T.video.width}×${T.video.height}, ${T.video.fps} fps, ${T.video.codec.toUpperCase()} + ${T.video.audio.toUpperCase()} stereo.`);
process.stdout.write(out.join("\n") + "\n");
