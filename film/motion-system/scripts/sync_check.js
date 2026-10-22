#!/usr/bin/env node
/*
 * Sound-to-picture sync: for each cue in templates/<id>.timing.js `sync`, finds the transient's actual
 * onset in the decoded soundtrack and fails if it is more than one frame (16.7 ms) away.
 *   node scripts/sync_check.js <id> <audio.pcm (s16le, mono, 48 kHz)>
 */
const fs = require("fs");
const D = require(`../templates/${process.argv[2]}.timing.js`);
const SR = 48000, FRAME = 1 / 60;
const raw = fs.readFileSync(process.argv[3]);
const n = raw.length / 2, x = new Float64Array(n);
for (let i = 0; i < n; i++) x[i] = raw.readInt16LE(i * 2) / 32768;
const env = [];
let prev = 0;
for (let i = 0; i + 48 <= n; i += 48) { let e = 0; for (let k = i; k < i + 48; k++) { const d = x[k] - prev; prev = x[k]; e += d * d; } env.push(Math.sqrt(e / 48)); }
let ok = true, worst = 0;
for (const [name, t] of D.sync) {
  const c = Math.round(t * 1000);
  let best = c, bestRise = -1;
  for (let k = c - 50; k <= c + 50; k++) { const r = (env[k + 2] ?? 0) - (env[k - 3] ?? 0); if (r > bestRise) { bestRise = r; best = k; } }
  const off = best / 1000 - t;
  worst = Math.max(worst, Math.abs(off));
  const pass = Math.abs(off) <= FRAME;
  ok = ok && pass;
  console.log(`${pass ? "PASS" : "FAIL"}  sync: ${name.padEnd(30)} cue ${t.toFixed(3)} s, onset ${(best / 1000).toFixed(3)} s (${(off * 1000).toFixed(1)} ms)`);
}
console.log(`      worst offset ${(worst * 1000).toFixed(1)} ms (one frame = 16.7 ms)`);
process.exit(ok ? 0 : 1);
