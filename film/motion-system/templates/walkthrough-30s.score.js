// Score for the 30-second walkthrough: harmony follows the chapters, sounds follow the events.
const S = require("../audio/synth");
const OS = require("../lib/schedule");
const D = require("./walkthrough-30s.timing");
const C = D.cues;
const m = S.mixer(D.duration);
const sig = OS.signature(C.signature[0], C.signature[1], 19);
S.cues.openingTone(m, 0, 2.6);
S.score.pad(m, 2.4, 6.0, S.CHORDS.bm9, -25, { attack: 0.6 }); // 01 Practice
S.score.pad(m, 8.4, 5.6, S.CHORDS.g, -25, { attack: 0.5 }); // 02 Build
S.score.pad(m, 14.0, 5.6, S.CHORDS.em9, -25, { attack: 0.5 }); // 03 Review
S.score.pad(m, 19.6, 5.0, S.CHORDS.a6, -25, { attack: 0.5 }); // 04 Mentor session
S.score.arp(m, 4, 14, S.ARPS.bm9, -29);
S.score.arp(m, 14, 23, S.ARPS.g, -28);
S.score.arp(m, 23, 33, S.ARPS.em9, -28);
S.score.arp(m, 33, 41, S.ARPS.a6, -28);
S.score.pulse(m, 16, 40, -24);
S.cues.lineDraw(m, [...D.head, ...sig.head].map(([a, b]) => [a, b]));
S.cues.lineAccent(m, D.head[0][0], -4);
S.cues.interfaceOpen(m, C.panelEnter[0] + 0.7, -4);
S.cues.interfaceTick(m, C.redis);
S.cues.interfaceTick(m, C.focusRequirement[0], -3);
S.cues.typing(m, OS.keyTimes(OS.typing(D.code.map((l) => l.text), C.typing, { cps: [90, 110, 105, 100, 105, 30] })));
S.cues.submit(m, C.submit);
S.cues.reviewAnnotation(m, C.annotation);
S.cues.resolved(m, C.resolved - 0.35);
S.cues.interfaceOpen(m, C.roomEnter[0] + 0.5, -6);
S.cues.join(m, C.join);
S.cues.collapse(m, C.collapse[0], C.collapse[1]);
sig.strokes.forEach((t) => S.cues.stroke(m, t));
S.cues.brandSignature(m, C.signature[1]);
console.log(m.write(`${__dirname}/../assets/audio/walkthrough-30s.wav`));
