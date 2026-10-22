// Score for the 10-second feature announcement.
const S = require("../audio/synth");
const OS = require("../lib/schedule");
const D = require("./feature-10s.timing");
const C = D.cues;
const m = S.mixer(D.duration);
const sig = OS.signature(C.signature[0], C.signature[1], 7);
S.cues.openingTone(m, 0, 2.0);
S.score.pad(m, 1.8, 4.8, S.CHORDS.bm9, -25, { attack: 0.5 });
S.score.pad(m, 6.6, 1.4, S.CHORDS.a6, -26, { attack: 0.3, release: 0.5 });
S.score.arp(m, 3, 11, S.ARPS.bm9, -28);
S.cues.lineDraw(m, [...D.head, ...sig.head].map(([a, b]) => [a, b]));
S.cues.interfaceOpen(m, C.roomEnter[0] + 0.6, -4);
S.cues.join(m, C.join);
S.cues.interfaceTick(m, C.focusReview[0]);
S.cues.collapse(m, C.collapse[0], C.collapse[1]);
sig.strokes.forEach((t) => S.cues.stroke(m, t));
S.cues.brandSignature(m, C.signature[1]);
console.log(m.write(`${__dirname}/../assets/audio/feature-10s.wav`));
