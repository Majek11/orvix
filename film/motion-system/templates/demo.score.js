// Score for the demo reel, from the same timing table as the picture.
const S = require("../audio/synth");
const OS = require("../lib/schedule");
const D = require("./demo.timing");
const C = D.cues;
const m = S.mixer(D.duration);

S.cues.openingTone(m, 0, 2.2);
S.score.pad(m, 1.75, 3.45, S.CHORDS.bm9, -25, { attack: 0.5 });
S.score.pad(m, 5.2, 4.4, S.CHORDS.g, -25, { attack: 0.4 });
S.score.arp(m, 3, 9, S.ARPS.bm9, -28);
S.score.arp(m, 9, 16, S.ARPS.g, -27);
S.score.pulse(m, 10, 16, -23);

const sig = OS.signature(C.signature[0], C.signature[1], 13);
S.cues.lineDraw(m, [...D.head, ...sig.head].map(([a, b]) => [a, b]));
S.cues.lineAccent(m, C.threadBirth);
S.cues.interfaceTick(m, C.boundary[1]);
S.cues.interfaceOpen(m, C.reconcile, -4);
S.cues.resolved(m, C.resolve);
S.cues.typing(m, OS.keyTimes(OS.typing(D.code, C.typing, { cps: [70, 80, 105, 95, 40] })));
S.cues.reviewAnnotation(m, C.annotation);
S.cues.collapse(m, C.converge[0], C.converge[1]);
sig.strokes.forEach((t) => S.cues.stroke(m, t));
S.cues.brandSignature(m, C.signature[1]);

console.log(m.write(`${__dirname}/../assets/audio/demo.wav`));
