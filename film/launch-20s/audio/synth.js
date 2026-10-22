#!/usr/bin/env node
/*
 * Orvix launch film: score and sound design, synthesised from scratch (no samples, no recordings).
 * Every event time comes from src/timeline.js, the same table the picture uses, so sound and image
 * cannot drift. Deterministic: a seeded PRNG, no wall-clock input.
 *
 *   node audio/synth.js [out.wav]      → 48 kHz, 16-bit stereo, exactly 20.000 s
 */
const fs = require("fs");
const path = require("path");
const F = require("../src/timeline.js");
const C = F.CUES;

const SR = 48000;
const N = Math.round(F.DURATION * SR);
const L = new Float64Array(N), R = new Float64Array(N); // dry mix
const RL = new Float64Array(N), RR = new Float64Array(N); // reverb send

// ── helpers ────────────────────────────────────────────────────────────────
let seed = 0x0c0ffee;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const db = (d) => Math.pow(10, d / 20);
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
const beat = (k) => k * F.BEAT;

/** Adds a mono signal into the mix: gen(i, tLocal) → sample. pan −1..1, send = reverb amount. */
function add(start, dur, gen, { gain = 1, pan = 0, send = 0.2 } = {}) {
  const s0 = Math.max(0, Math.round(start * SR)), s1 = Math.min(N, Math.round((start + dur) * SR));
  const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4), gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = s0; i < s1; i++) {
    const v = gen(i - s0, (i - s0) / SR);
    L[i] += v * gl; R[i] += v * gr;
    RL[i] += v * gl * send; RR[i] += v * gr * send;
  }
}
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d)); // attack, exponential decay
const adsr = (t, dur, a, r) => Math.min(1, t / a) * Math.min(1, Math.max(0, (dur - t) / r));

/** One-pole low-pass state factory. */
function lp(cut) {
  let y = 0;
  const k = 1 - Math.exp((-2 * Math.PI * cut) / SR);
  return (x, c) => {
    const kk = c ? 1 - Math.exp((-2 * Math.PI * c) / SR) : k;
    y += kk * (x - y);
    return y;
  };
}
/** State-variable band-pass. */
function bp(freq, q) {
  let low = 0, band = 0;
  return (x, f = freq) => {
    const fc = 2 * Math.sin((Math.PI * Math.min(f, SR / 6)) / SR);
    low += fc * band;
    const high = x - low - band / q;
    band += fc * high;
    return band;
  };
}

// ── music: 100 BPM, D major colours ────────────────────────────────────────
// Warm pad: a few detuned partials per note, slow attack, gently filtered.
function pad(start, dur, notes, gainDb, { attack = 0.8, release = 1.0, bright = 700 } = {}) {
  notes.forEach((m, n) => {
    const f = midi(m);
    const filt = lp(bright);
    const low = lp(140); // high-pass at ~140 Hz: the bass line owns the low end
    const det = [0, 0.11, -0.13];
    add(start, dur + release, (i, t) => {
      let v = 0;
      for (let k = 0; k < det.length; k++) {
        const ph = 2 * Math.PI * f * (1 + det[k] / 100) * t;
        v += Math.sin(ph) + 0.32 * Math.sin(2 * ph + k) + 0.12 * Math.sin(3 * ph + 2 * k);
      }
      const e = Math.min(1, t / attack) * (t > dur ? Math.exp(-(t - dur) / (release / 3)) : 1);
      const lfo = 1 + 0.06 * Math.sin(2 * Math.PI * 0.21 * t + n);
      const x = filt(v / 3);
      return (x - low(x)) * e * lfo;
    }, { gain: db(gainDb - 3), pan: (n % 2 ? 0.25 : -0.25), send: 0.45 });
  });
}
function pluck(start, m, gainDb, pan) {
  const f = midi(m);
  const filt = lp(2600);
  add(start, 0.9, (i, t) => {
    const ph = 2 * Math.PI * f * t;
    const tri = (2 / Math.PI) * Math.asin(Math.sin(ph));
    return filt(0.7 * tri + 0.3 * Math.sin(2 * ph), 600 + 2600 * Math.exp(-t / 0.08)) * env(t, 0.004, 0.22);
  }, { gain: db(gainDb), pan, send: 0.35 });
}
function sub(start, dur, m, gainDb) {
  const f = midi(m);
  add(start, dur, (i, t) => Math.sin(2 * Math.PI * f * t) * adsr(t, dur, 0.04, 0.25), { gain: db(gainDb), send: 0 });
}
function kick(start, gainDb) {
  add(start, 0.45, (i, t) => {
    const f = 46 + 70 * Math.exp(-t / 0.03);
    return Math.sin(2 * Math.PI * f * t + 0.6 * Math.exp(-t / 0.01)) * env(t, 0.002, 0.16);
  }, { gain: db(gainDb), send: 0.05 });
}
function hat(start, gainDb, pan) {
  const f = bp(8200, 1.4);
  add(start, 0.08, (i, t) => f(rnd()) * env(t, 0.001, 0.018), { gain: db(gainDb), pan, send: 0.15 });
}

// Chords (MIDI). D2=38, A2=45, B2=47, D3=50, E3=52, F#3=54, G3=55, A3=57, B3=59, C#4=61, D4=62, E4=64, F#4=66, A4=69.
const CH = {
  open: [38, 45, 57, 64],
  bm9: [47, 54, 61, 62, 66],
  g: [43, 50, 54, 59, 62],
  em9: [40, 47, 54, 55, 62],
  a6: [45, 52, 54, 57, 61],
  dmaj9: [38, 45, 54, 61, 64, 69],
};

// Scene 01: a single low tone opens the film, the chord gathers as the system appears.
pad(0.0, 4.2, [38, 45], -20, { attack: 1.6, bright: 520 });
pad(2.4, 1.8, [57, 64], -27, { attack: 0.9, bright: 700 });
// Scene 02–04: harmony moves with the scenes.
pad(4.2, 3.6, CH.bm9, -24, { attack: 0.35 });
pad(7.8, 4.2, CH.g, -24, { attack: 0.3 });
pad(12.0, 1.8, CH.em9, -23, { attack: 0.3, bright: 1100 });
pad(13.8, 1.2, CH.a6, -23, { attack: 0.25, bright: 1300, release: 0.5 });
// Scene 05: breath, then the resolution chord on the completed mark.
pad(15.0, 2.4, [38, 45, 57], -26, { attack: 0.6, bright: 600, release: 0.6 });
pad(C.resolution, 2.6, CH.dmaj9, -22, { attack: 0.05, bright: 1300, release: 1.4 });

// Pluck figure in eighths from scene 02 to the collapse.
const ARP = { bm9: [71, 66, 73, 66, 74, 66, 73, 69], g: [67, 74, 71, 74, 78, 74, 71, 74], em9: [71, 67, 74, 67, 78, 74], a6: [69, 73, 76, 73] };
function arp(fromBeat, toBeat, pattern, gainDb) {
  for (let k = 0; (fromBeat + k / 2) < toBeat; k++) pluck(beat(fromBeat + k / 2), pattern[k % pattern.length], gainDb - (k % 2 ? 3 : 0), k % 2 ? 0.35 : -0.35);
}
arp(7, 13, ARP.bm9, -27);
arp(13, 20, ARP.g, -26);
arp(20, 23, ARP.em9, -25);
arp(23, 25, ARP.a6, -25);

// Bass roots per bar and a soft pulse once the work starts (scene 03–04).
[[7, 13, 35], [13, 20, 31], [20, 23, 28], [23, 25, 33]].forEach(([a, b, m]) => sub(beat(a), beat(b) - beat(a), m + 12, -24));
for (let k = 13; k < 25; k++) kick(beat(k), k % 4 === 1 ? -19 : -23);
for (let k = 13; k < 25; k++) hat(beat(k + 0.5), -33, k % 2 ? 0.3 : -0.3);
sub(C.resolution, 2.5, 38, -24);

// ── sound design ───────────────────────────────────────────────────────────
function click(start, gainDb, tone = 2600, pan = 0) {
  const f = bp(tone, 2.2);
  add(start, 0.05, (i, t) => f(rnd()) * env(t, 0.0006, 0.007) + 0.25 * Math.sin(2 * Math.PI * tone * 0.5 * t) * env(t, 0.0005, 0.004), { gain: db(gainDb), pan, send: 0.08 });
}
function blip(start, m1, m2, gainDb) {
  [[0, m1], [0.075, m2]].forEach(([off, m]) => {
    const f = midi(m);
    add(start + off, 0.5, (i, t) => Math.sin(2 * Math.PI * f * t) * env(t, 0.006, 0.12), { gain: db(gainDb), send: 0.3 });
  });
}
function bell(start, m, gainDb, dur = 2.8) {
  const f = midi(m);
  add(start, dur, (i, t) => {
    const mod = Math.sin(2 * Math.PI * f * 3.5 * t) * 1.6 * Math.exp(-t / 0.35);
    return (Math.sin(2 * Math.PI * f * t + mod) * 0.8 + 0.2 * Math.sin(2 * Math.PI * f * 2 * t)) * env(t, 0.003, 0.9);
  }, { gain: db(gainDb), send: 0.55 });
}
function accent(start, gainDb) {
  // The thread's arrival: a precise transient, a low body and a short high ping.
  click(start, gainDb, 3200);
  add(start, 0.5, (i, t) => Math.sin(2 * Math.PI * (55 + 90 * Math.exp(-t / 0.02)) * t) * env(t, 0.002, 0.1), { gain: db(gainDb - 3), send: 0.1 });
  add(start, 0.8, (i, t) => Math.sin(2 * Math.PI * midi(86) * t) * env(t, 0.002, 0.18), { gain: db(gainDb - 14), send: 0.5 });
}
function whoosh(start, dur, gainDb, up = true) {
  const f = bp(400, 0.9);
  add(start, dur, (i, t) => {
    const p = t / dur;
    const fc = up ? 300 + 2600 * p * p : 2900 - 2600 * p;
    return f(rnd(), fc) * Math.sin(Math.PI * Math.min(1, p)) ** 2;
  }, { gain: db(gainDb), send: 0.3 });
}

// Typing: a key sound on most characters, deterministic jitter in level and tone.
const keyTimes = [];
for (const ty of F.TYPING) for (let c = 0; c < F.CODE[ty.line].length; c++) if (F.CODE[ty.line][c] !== " " && c % 2 === 0) keyTimes.push(ty.start + c / ty.cps);
for (let c = 1; c < F.CURL.length; c += 2) keyTimes.push(F.CURL_TYPING.start + c / F.CURL_TYPING.cps);
keyTimes.forEach((tk, j) => click(tk, -30 + 3 * Math.sin(j * 1.7), 1900 + 500 * Math.sin(j * 2.3), 0.15 * Math.sin(j)));
click(C.cursorOn, -32, 3000);
blip(C.ok, 76, 81, -30); // "200 OK"

// The line: an accent at its birth, and a soft drawn-air texture while it moves.
accent(C.threadBirth, -16);
for (const [t0, t1] of F.THREAD) {
  const dur = t1 - t0;
  const f = bp(1800, 1.2);
  add(t0, dur + 0.05, (i, t) => {
    const p = Math.min(1, t / dur);
    return f(rnd(), 1400 + 1600 * p) * Math.sin(Math.PI * p) ** 1.5;
  }, { gain: db(-31 + Math.min(4, dur * 3)), send: 0.25, pan: 0.2 * Math.sin(t0) });
}
whoosh(3.85, 0.42, -26, true); // the challenge interface opens
accent(C.challengeOpen, -21);
click(C.connectRedis, -26, 2400); // the line reaches Redis
click(C.markSave, -27, 2100);
whoosh(6.95, 0.85, -30, true); // push into the code
click(C.diffUnfold[0] + 0.05, -26, 1600);
blip(C.submit, 69, 76, -25); // submitted
// Review annotation: two dry paper-like ticks and a short pen stroke.
click(C.comment - 0.06, -22, 4200); click(C.comment - 0.01, -25, 3600);
whoosh(C.comment, 0.22, -30, false);
click(C.improve[0] + 0.25, -26, 2200); blip(C.improve[1], 74, 78, -30);
// Mentor joins: a warm two-note chime.
blip(C.join, 74, 81, -23);
pad(C.join, 0.9, [62, 69], -30, { attack: 0.08, release: 0.8, bright: 1400 });
whoosh(C.collapse[0], C.collapse[1] - C.collapse[0], -27, false); // the interface folds into the line
click(C.slashA, -24, 3400); click(16.78, -24, 3000);
// The signature: bell and low body exactly on the completed mark.
bell(C.resolution, 74, -20); bell(C.resolution + 0.003, 81, -28);
accent(C.resolution, -24);

// ── reverb (Schroeder) and master ──────────────────────────────────────────
function reverb(src, offset) {
  const out = new Float64Array(N);
  const combs = [1557, 1617, 1491, 1422].map((d) => ({ d: d + offset, buf: new Float64Array(d + offset), i: 0, fb: 0.8, damp: 0.25, z: 0 }));
  const aps = [556, 441].map((d) => ({ buf: new Float64Array(d + offset), i: 0 }));
  for (let n = 0; n < N; n++) {
    let y = 0;
    for (const c of combs) {
      const o = c.buf[c.i];
      c.z = o * (1 - c.damp) + c.z * c.damp;
      c.buf[c.i] = src[n] + c.z * c.fb;
      c.i = (c.i + 1) % c.d;
      y += o;
    }
    y /= combs.length;
    for (const a of aps) {
      const o = a.buf[a.i];
      a.buf[a.i] = y + o * 0.5;
      y = o - y * 0.5;
      a.i = (a.i + 1) % a.buf.length;
    }
    out[n] = y;
  }
  return out;
}
const wl = reverb(RL, 0), wr = reverb(RR, 23);
let peak = 0;
const out = new Float64Array(N * 2);
const hpL = lp(28), hpR = lp(28);
for (let n = 0; n < N; n++) {
  let l = L[n] + 0.9 * wl[n], r = R[n] + 0.9 * wr[n];
  l -= hpL(l); r -= hpR(r); // remove sub-sonic rumble
  const t = n / SR;
  const fade = Math.min(1, t / 0.02) * Math.min(1, (F.DURATION - t) / 0.35); // no clicks at the edges
  out[2 * n] = Math.tanh(l * 1.1) * fade; // gentle saturation as a soft limiter
  out[2 * n + 1] = Math.tanh(r * 1.1) * fade;
  peak = Math.max(peak, Math.abs(out[2 * n]), Math.abs(out[2 * n + 1]));
}
const norm = db(-1.5) / peak; // peak-normalise to -1.5 dBFS
const file = process.argv[2] || path.join(__dirname, "..", "assets", "score.wav");
const buf = Buffer.alloc(44 + N * 4);
buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVEfmt ", 8);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
for (let k = 0; k < N * 2; k++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[k] * norm)) * 32767), 44 + k * 2);
fs.writeFileSync(file, buf);
console.log(`wrote ${file}: ${(N / SR).toFixed(3)} s, peak normalised from ${(20 * Math.log10(peak)).toFixed(1)} dBFS`);
