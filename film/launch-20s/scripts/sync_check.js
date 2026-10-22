#!/usr/bin/env node
/*
 * Checks sound-to-picture sync in a rendered film: for each cue in src/timeline.js that has a
 * transient sound, finds the actual onset in the decoded soundtrack and reports the offset.
 * Usage: ffmpeg -i film.mp4 -map 0:a:0 -ac 1 -ar 48000 -f s16le film.pcm && node scripts/sync_check.js film.pcm
 */
const fs = require("fs");
const F = require("../src/timeline.js");
const C = F.CUES;
const SR = 48000, FRAME = 1 / F.FPS;
const raw = fs.readFileSync(process.argv[2]);
const n = raw.length / 2, x = new Float64Array(n);
for (let i = 0; i < n; i++) x[i] = raw.readInt16LE(i * 2) / 32768;
// High-passed envelope (transients), 1 ms hops.
const hop = SR / 1000, env = [];
let prev = 0;
for (let i = 0; i + hop <= n; i += hop) {
  let e = 0;
  for (let k = i; k < i + hop; k++) { const d = x[k] - prev; prev = x[k]; e += d * d; }
  env.push(Math.sqrt(e / hop));
}
const CHECKS = [
  ["thread is born (accent)", C.threadBirth],
  ["challenge opens (accent)", C.challengeOpen],
  ["line reaches Redis (tick)", C.connectRedis],
  ["submitted (blip)", C.submit],
  ["review annotation (paper tick)", C.comment - 0.06],
  ["mentor joins (chime)", C.join],
  ["first stroke of the mark (tick)", C.slashA],
  ["the mark completes (signature)", C.resolution],
];
let worst = 0, ok = true;
for (const [name, t] of CHECKS) {
  // Onset = the steepest rise of the envelope within ±50 ms of the cue.
  const c = Math.round(t * 1000);
  let best = c, bestRise = -1;
  for (let k = c - 50; k <= c + 50; k++) {
    const rise = env[k + 2] - env[k - 3];
    if (rise > bestRise) { bestRise = rise; best = k; }
  }
  const off = best / 1000 - t;
  worst = Math.max(worst, Math.abs(off));
  const pass = Math.abs(off) <= FRAME;
  ok = ok && pass;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name.padEnd(32)} cue ${t.toFixed(3)} s  onset ${(best / 1000).toFixed(3)} s  offset ${(off * 1000).toFixed(1)} ms`);
}
console.log(`worst offset ${(worst * 1000).toFixed(1)} ms (one frame = ${(FRAME * 1000).toFixed(1)} ms)`);
process.exit(ok ? 0 : 1);
