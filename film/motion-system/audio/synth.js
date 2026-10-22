/*
 * Orvix sound: score primitives and the brand's sound cues, synthesised from scratch (oscillators,
 * filtered noise, envelopes; no samples). Deterministic. Node module, no dependencies.
 *
 *   const S = require("../audio/synth");
 *   const m = S.mixer(10);                    // 10-second mix
 *   S.cues.openingTone(m, 0);                 // brand cues (see below)
 *   S.score.pad(m, 4.2, 3.6, S.CHORDS.bm9, -24);
 *   m.write("assets/audio/feature.wav");      // 48 kHz / 16-bit / stereo, peak-normalised
 */
const fs = require("fs");
const T = require("../lib/tokens.js");

const SR = T.audio.sampleRate;
const db = (d) => Math.pow(10, d / 20);
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));
const adsr = (t, dur, a, r) => Math.min(1, t / a) * Math.min(1, Math.max(0, (dur - t) / r));
function lp(cut) {
  let y = 0;
  const k = 1 - Math.exp((-2 * Math.PI * cut) / SR);
  return (x, c) => { const kk = c ? 1 - Math.exp((-2 * Math.PI * c) / SR) : k; y += kk * (x - y); return y; };
}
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

/** A stereo mix of `duration` seconds with a reverb send. */
function mixer(duration, { seed = 0x0c0ffee } = {}) {
  const N = Math.round(duration * SR);
  const L = new Float64Array(N), R = new Float64Array(N), RL = new Float64Array(N), RR = new Float64Array(N);
  let s = seed;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  /** Adds gen(sampleIndex, tLocal) at `start` for `dur` s. pan −1…1, send = reverb amount. */
  function add(start, dur, gen, { gain = 1, pan = 0, send = 0.2 } = {}) {
    const s0 = Math.max(0, Math.round(start * SR)), s1 = Math.min(N, Math.round((start + dur) * SR));
    const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4), gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = s0; i < s1; i++) {
      const v = gen(i - s0, (i - s0) / SR);
      L[i] += v * gl; R[i] += v * gr; RL[i] += v * gl * send; RR[i] += v * gr * send;
    }
  }
  function reverb(src, offset) {
    const out = new Float64Array(N);
    const combs = [1557, 1617, 1491, 1422].map((d) => ({ d: d + offset, buf: new Float64Array(d + offset), i: 0, z: 0 }));
    const aps = [556, 441].map((d) => ({ buf: new Float64Array(d + offset), i: 0 }));
    for (let n = 0; n < N; n++) {
      let y = 0;
      for (const c of combs) { const o = c.buf[c.i]; c.z = o * 0.75 + c.z * 0.25; c.buf[c.i] = src[n] + c.z * 0.8; c.i = (c.i + 1) % c.d; y += o; }
      y /= combs.length;
      for (const a of aps) { const o = a.buf[a.i]; a.buf[a.i] = y + o * 0.5; y = o - y * 0.5; a.i = (a.i + 1) % a.buf.length; }
      out[n] = y;
    }
    return out;
  }
  /** Masters (reverb, sub-sonic filter, soft saturation, edge fades), peak-normalises, writes a WAV. */
  function write(file, { endFade = T.hold.endFade } = {}) {
    const wl = reverb(RL, 0), wr = reverb(RR, 23);
    const out = new Float64Array(N * 2);
    const hl = lp(28), hr = lp(28);
    let peak = 0;
    for (let n = 0; n < N; n++) {
      let l = L[n] + 0.9 * wl[n], r = R[n] + 0.9 * wr[n];
      l -= hl(l); r -= hr(r);
      const t = n / SR, fade = Math.min(1, t / 0.02) * Math.min(1, (duration - t) / endFade);
      out[2 * n] = Math.tanh(l * 1.1) * fade; out[2 * n + 1] = Math.tanh(r * 1.1) * fade;
      peak = Math.max(peak, Math.abs(out[2 * n]), Math.abs(out[2 * n + 1]));
    }
    const norm = peak > 0 ? db(T.audio.peakDbfs) / peak : 1;
    const buf = Buffer.alloc(44 + N * 4);
    buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVEfmt ", 8); buf.writeUInt32LE(16, 16);
    buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28);
    buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
    for (let k = 0; k < N * 2; k++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[k] * norm)) * 32767), 44 + k * 2);
    fs.writeFileSync(file, buf);
    return { file, seconds: N / SR };
  }
  return { add, rnd, write, duration, SR };
}

// ── score primitives (100 BPM, D major colours) ──────────────────────────────
const CHORDS = {
  open: [38, 45, 57, 64],
  bm9: [47, 54, 61, 62, 66],
  g: [43, 50, 54, 59, 62],
  em9: [40, 47, 54, 55, 62],
  a6: [45, 52, 54, 57, 61],
  dmaj9: [38, 45, 54, 61, 64, 69],
};
const ARPS = { bm9: [71, 66, 73, 66, 74, 66, 73, 69], g: [67, 74, 71, 74, 78, 74, 71, 74], em9: [71, 67, 74, 67, 78, 74], a6: [69, 73, 76, 73], dmaj9: [69, 74, 78, 74, 81, 78] };
const beat = (k) => k * T.beat;

const score = {
  /** Warm pad: detuned partials, slow attack, low-passed and high-passed (the bass owns the low end). */
  pad(m, start, dur, notes, gainDb, { attack = 0.8, release = 1.0, bright = 700 } = {}) {
    notes.forEach((n, i) => {
      const f = midi(n), filt = lp(bright), low = lp(140);
      m.add(start, dur + release, (s, t) => {
        let v = 0;
        for (let k = 0; k < 3; k++) {
          const ph = 2 * Math.PI * f * (1 + [0, 0.11, -0.13][k] / 100) * t;
          v += Math.sin(ph) + 0.32 * Math.sin(2 * ph + k) + 0.12 * Math.sin(3 * ph + 2 * k);
        }
        const e = Math.min(1, t / attack) * (t > dur ? Math.exp(-(t - dur) / (release / 3)) : 1);
        const x = filt(v / 3);
        return (x - low(x)) * e * (1 + 0.06 * Math.sin(2 * Math.PI * 0.21 * t + i));
      }, { gain: db(gainDb - 3), pan: i % 2 ? 0.25 : -0.25, send: 0.45 });
    });
  },
  pluck(m, start, n, gainDb, pan = 0) {
    const f = midi(n), filt = lp(2600);
    m.add(start, 0.9, (s, t) => {
      const ph = 2 * Math.PI * f * t;
      return filt(0.7 * (2 / Math.PI) * Math.asin(Math.sin(ph)) + 0.3 * Math.sin(2 * ph), 600 + 2600 * Math.exp(-t / 0.08)) * env(t, 0.004, 0.22);
    }, { gain: db(gainDb), pan, send: 0.35 });
  },
  /** Eighth-note figure between beats a and b. */
  arp(m, fromBeat, toBeat, pattern, gainDb) {
    for (let k = 0; fromBeat + k / 2 < toBeat; k++) score.pluck(m, beat(fromBeat + k / 2), pattern[k % pattern.length], gainDb - (k % 2 ? 3 : 0), k % 2 ? 0.35 : -0.35);
  },
  bass(m, start, dur, note, gainDb) {
    const f = midi(note);
    m.add(start, dur, (s, t) => Math.sin(2 * Math.PI * f * t) * adsr(t, dur, 0.04, 0.25), { gain: db(gainDb), send: 0 });
  },
  kick(m, start, gainDb) {
    m.add(start, 0.45, (s, t) => Math.sin(2 * Math.PI * (46 + 70 * Math.exp(-t / 0.03)) * t + 0.6 * Math.exp(-t / 0.01)) * env(t, 0.002, 0.16), { gain: db(gainDb), send: 0.05 });
  },
  hat(m, start, gainDb, pan = 0) {
    const f = bp(8200, 1.4);
    m.add(start, 0.08, (s, t) => f(m.rnd()) * env(t, 0.001, 0.018), { gain: db(gainDb), pan, send: 0.15 });
  },
  /** A soft pulse (kick on beats, hats on off-beats) from beat a to b. */
  pulse(m, fromBeat, toBeat, gainDb = -21) {
    for (let k = fromBeat; k < toBeat; k++) { score.kick(m, beat(k), k % 4 === fromBeat % 4 ? gainDb + 2 : gainDb - 2); score.hat(m, beat(k + 0.5), gainDb - 12, k % 2 ? 0.3 : -0.3); }
  },
};

// ── the brand's sound cues ───────────────────────────────────────────────────
function click(m, start, gainDb, tone = 2600, pan = 0) {
  const f = bp(tone, 2.2);
  m.add(start, 0.05, (s, t) => f(m.rnd()) * env(t, 0.0006, 0.007) + 0.25 * Math.sin(Math.PI * tone * t) * env(t, 0.0005, 0.004), { gain: db(gainDb), pan, send: 0.08 });
}
function blip(m, start, n1, n2, gainDb) {
  [[0, n1], [0.075, n2]].forEach(([off, n]) => { const f = midi(n); m.add(start + off, 0.5, (s, t) => Math.sin(2 * Math.PI * f * t) * env(t, 0.006, 0.12), { gain: db(gainDb), send: 0.3 }); });
}
function whoosh(m, start, dur, gainDb, up = true) {
  const f = bp(400, 0.9);
  m.add(start, dur, (s, t) => { const p = t / dur; return f(m.rnd(), up ? 300 + 2600 * p * p : 2900 - 2600 * p) * Math.sin(Math.PI * Math.min(1, p)) ** 2; }, { gain: db(gainDb), send: 0.3 });
}
function bell(m, start, n, gainDb, dur = 2.8) {
  const f = midi(n);
  m.add(start, dur, (s, t) => (Math.sin(2 * Math.PI * f * t + Math.sin(2 * Math.PI * f * 3.5 * t) * 1.6 * Math.exp(-t / 0.35)) * 0.8 + 0.2 * Math.sin(4 * Math.PI * f * t)) * env(t, 0.003, 0.9), { gain: db(gainDb), send: 0.55 });
}
function accent(m, start, gainDb) {
  click(m, start, gainDb, 3200);
  m.add(start, 0.5, (s, t) => Math.sin(2 * Math.PI * (55 + 90 * Math.exp(-t / 0.02)) * t) * env(t, 0.002, 0.1), { gain: db(gainDb - 3), send: 0.1 });
  m.add(start, 0.8, (s, t) => Math.sin(2 * Math.PI * midi(86) * t) * env(t, 0.002, 0.18), { gain: db(gainDb - 14), send: 0.5 });
}

/**
 * Brand cues. Each takes the mix and the exact time of its picture event (from the same timeline the
 * composition uses). Levels are tuned to sit together; pass gain offsets sparingly.
 */
const cues = {
  /** A restrained low tone that opens a film (D + A), with a slow bloom. */
  openingTone(m, t = 0, dur = 4.2, gain = 0) { score.pad(m, t, dur, [38, 45], -20 + gain, { attack: 1.6, bright: 520 }); },
  /** The thread drawing: soft air whose brightness follows the stroke, one per head window. */
  lineDraw(m, windows, gain = 0) {
    for (const [t0, t1] of windows) {
      const dur = t1 - t0, f = bp(1800, 1.2);
      m.add(t0, dur + 0.05, (s, t) => { const p = Math.min(1, t / dur); return f(m.rnd(), 1400 + 1600 * p) * Math.sin(Math.PI * p) ** 1.5; }, { gain: db(-31 + Math.min(4, dur * 3) + gain), send: 0.25, pan: 0.2 * Math.sin(t0) });
    }
  },
  /** The thread's birth or a decisive arrival: a precise transient with a low body and a high ping. */
  lineAccent(m, t, gain = 0) { accent(m, t, -16 + gain); },
  /** Typing: key presses at the given times (OrvixMotion.schedule.keyTimes). */
  typing(m, times, gain = 0) { times.forEach((tk, j) => click(m, tk, -30 + 3 * Math.sin(j * 1.7) + gain, 1900 + 500 * Math.sin(j * 2.3), 0.15 * Math.sin(j))); },
  /** A small interface interaction (a line reaching a component, a button, a toggle). */
  interfaceTick(m, t, gain = 0) { click(m, t, -26 + gain, 2400); },
  /** An interface opening or a panel arriving: a rising air move that lands on t. */
  interfaceOpen(m, t, gain = 0) { whoosh(m, t - 0.35, 0.42, -26 + gain, true); accent(m, t, -21 + gain); },
  /** A response that worked (e.g. "200 OK"). */
  success(m, t, gain = 0) { blip(m, t, 76, 81, -30 + gain); },
  /** Work submitted: a two-tone rising confirmation. */
  submit(m, t, gain = 0) { blip(m, t, 69, 76, -25 + gain); },
  /** A review annotation placed: two dry paper-like ticks and a short pen stroke. */
  reviewAnnotation(m, t, gain = 0) { click(m, t - 0.06, -22 + gain, 4200); click(m, t - 0.01, -25 + gain, 3600); whoosh(m, t, 0.22, -30 + gain, false); },
  /** A review resolved / iteration accepted. */
  resolved(m, t, gain = 0) { click(m, t, -26 + gain, 2200); blip(m, t + 0.35, 74, 78, -30 + gain); },
  /** A person joins (mentor session): a warm two-note chime. */
  join(m, t, gain = 0) { blip(m, t, 74, 81, -23 + gain); score.pad(m, t, 0.9, [62, 69], -30 + gain, { attack: 0.08, release: 0.8, bright: 1400 }); },
  /** Interface folding into the line. */
  collapse(m, t0, t1, gain = 0) { whoosh(m, t0, t1 - t0, -27 + gain, false); },
  /** A stroke of the mark being drawn. */
  stroke(m, t, gain = 0) { click(m, t, -24 + gain, 3200); },
  /** The brand signature, exactly on the completed mark: resolution chord, bell, low body. */
  brandSignature(m, t, gain = 0, { sustain = 2.6 } = {}) {
    score.pad(m, t, sustain, CHORDS.dmaj9, -22 + gain, { attack: 0.05, bright: 1300, release: 1.4 });
    bell(m, t, 74, -20 + gain); bell(m, t + 0.003, 81, -28 + gain);
    accent(m, t, -24 + gain);
    score.bass(m, t, sustain, 38, -24 + gain);
  },
};

module.exports = { mixer, score, cues, CHORDS, ARPS, beat, midi, db, SR };
