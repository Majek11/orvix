// Score for the 6-second logo reveal: an opening tone, the drawn line, two strokes, the signature.
const S = require("../audio/synth");
const OS = require("../lib/schedule");
const D = require("./logo-6s.timing");
const C = D.cues;
const m = S.mixer(D.duration);
const sig = OS.signature(C.signature[0], C.signature[1], 0);
S.cues.openingTone(m, 0, C.signature[1]);
S.cues.lineDraw(m, sig.head.map(([a, b]) => [a, b]));
sig.strokes.forEach((t) => S.cues.stroke(m, t));
S.cues.brandSignature(m, C.signature[1]);
console.log(m.write(`${__dirname}/../assets/audio/logo-6s.wav`));
