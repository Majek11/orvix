// Score for the 20-second launch, rebuilt from the approved film's score with the library's cues.
const S = require("../audio/synth");
const F = require("./launch-20s.timing");
const C = F.cues;
const m = S.mixer(F.duration);
const beat = S.beat;

// Music: one low tone opens; harmony follows the scenes; breath before the mark; resolution on beat 29.
S.cues.openingTone(m, 0, 4.2);
S.score.pad(m, 2.4, 1.8, [57, 64], -27, { attack: 0.9 });
S.score.pad(m, 4.2, 3.6, S.CHORDS.bm9, -24, { attack: 0.35 });
S.score.pad(m, 7.8, 4.2, S.CHORDS.g, -24, { attack: 0.3 });
S.score.pad(m, 12.0, 1.8, S.CHORDS.em9, -23, { attack: 0.3, bright: 1100 });
S.score.pad(m, 13.8, 1.2, S.CHORDS.a6, -23, { attack: 0.25, bright: 1300, release: 0.5 });
S.score.pad(m, 15.0, 2.4, [38, 45, 57], -26, { attack: 0.6, bright: 600, release: 0.6 });
S.score.arp(m, 7, 13, S.ARPS.bm9, -27);
S.score.arp(m, 13, 20, S.ARPS.g, -26);
S.score.arp(m, 20, 23, S.ARPS.em9, -25);
S.score.arp(m, 23, 25, S.ARPS.a6, -25);
[[7, 13, 47], [13, 20, 43], [20, 23, 40], [23, 25, 45]].forEach(([a, b, n]) => S.score.bass(m, beat(a), beat(b) - beat(a), n, -24));
S.score.pulse(m, 13, 25, -21);

// Sound design, each on its picture event.
const keys = [];
for (const ty of F.TYPING) for (let c = 0; c < F.CODE[ty.line].length; c++) if (F.CODE[ty.line][c] !== " " && c % 2 === 0) keys.push(ty.start + c / ty.cps);
for (let c = 1; c < F.CURL.length; c += 2) keys.push(F.CURL_TYPING.start + c / F.CURL_TYPING.cps);
S.cues.typing(m, keys);
S.cues.interfaceTick(m, C.cursorOn, -6);
S.cues.success(m, C.ok);
S.cues.lineAccent(m, C.threadBirth);
S.cues.lineDraw(m, F.head.map(([a, b]) => [a, b]));
S.cues.interfaceOpen(m, C.challengeOpen, -2);
S.cues.interfaceTick(m, C.connectRedis);
S.cues.interfaceTick(m, C.markSave, -1);
S.cues.interfaceTick(m, C.diffUnfold[0] + 0.05);
S.cues.submit(m, C.submit);
S.cues.reviewAnnotation(m, C.comment);
S.cues.resolved(m, C.improve[0] + 0.25);
S.cues.join(m, C.join);
S.cues.collapse(m, C.collapse[0], C.collapse[1]);
S.cues.stroke(m, C.slashA);
S.cues.stroke(m, 16.78);
S.cues.brandSignature(m, C.resolution);
console.log(m.write(`${__dirname}/../assets/audio/launch-20s.wav`));
