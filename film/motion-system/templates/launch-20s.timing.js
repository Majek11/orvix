/*
 * 20-second product launch: the approved Orvix launch film (film/launch-20s), rebuilt on the motion
 * system. Timing, camera, thread route and copy are the approved values, copied verbatim.
 */
(function (root) {
  const BPM = 100;
  const BEAT = 60 / BPM;

  // Code typed in scene 01 (the same naive endpoint the challenge in scene 02 asks to fix).
  const CODE = [
    '@PostMapping("/api/v1/charge")',
    "ChargeResponse charge(ChargeRequest req) {",
    "  var tx = transactions.save(Transaction.from(req));",
    "  return ChargeResponse.of(tx);",
    "}",
  ];
  const CURL = "$ curl -X POST localhost:8080/api/v1/charge";

  // When each line starts typing and how fast (chars per second). Deterministic, slightly uneven.
  const TYPING = [
    { line: 0, start: 0.55, cps: 92 },
    { line: 1, start: 0.9, cps: 104 },
    { line: 2, start: 1.24, cps: 128 },
    { line: 3, start: 1.66, cps: 118 },
    { line: 4, start: 1.92, cps: 60 },
  ];
  const CURL_TYPING = { start: 2.02, cps: 150 };

  const CUES = {
    toneIn: 0.0,
    cursorOn: 0.2,
    ok: 2.42, // "200 OK" appears
    pullBack: [2.4, 3.2],
    threadBirth: 2.7, // the orange line leaves the cursor
    headline1: 3.15,
    underline1: [3.45, 3.85],
    sceneBoundary: [4.2, 7.8, 12.0, 15.0],
    challengeOpen: 4.2,
    boundary: [4.95, 5.85], // the line traces the Payment Service boundary
    connectRedis: 6.05,
    markSave: 6.6, // the line underlines transactions.save(...)
    pushIn: [6.9, 7.95],
    diffUnfold: [7.8, 8.45],
    submit: 8.7,
    comment: 9.3,
    improve: [10.5, 11.1],
    toMeet: [11.25, 12.3],
    join: 12.3,
    headline4: 12.6,
    collapse: [14.1, 15.0],
    darkness: [15.0, 16.0],
    signature: [16.0, 17.4],
    slashA: 16.45,
    slashB: 16.85,
    resolution: 17.4, // beat 29: the mark is complete
    tagline: 17.7,
    cta: 18.05,
    end: 20.0,
  };

  // The thread's head along its route: [t0, t1, fromAnchor, toAnchor, ease]. Shared with the audio,
  // whose line-drawing sound follows exactly these windows.
  const THREAD = [
    [2.7, 3.05, 0, 1, "out"],
    [3.45, 3.85, 1, 2, "inOut"],
    [3.95, 4.8, 2, 5, "inOut"],
    [4.95, 5.85, 5, 7, "inOut"],
    [5.85, 6.05, 7, 8, "out"],
    [6.25, 6.75, 8, 10, "inOut"],
    [8.45, 8.95, 10, 12, "inOut"],
    [9.0, 9.3, 12, 13, "out"],
    [9.35, 9.8, 13, 15, "inOut"],
    [11.2, 12.0, 15, 18, "inOut"],
    [12.0, 12.55, 18, 19, "inOut"],
    [12.6, 12.95, 19, 20, "inOut"],
    [14.1, 15.3, 20, 21, "inOut"],
    [15.3, 15.65, 21, 22, "inOut"],
    [15.7, 16.45, 22, 23, "inOut"],
    [16.45, 16.7, 23, 24, "inOut"],
    [16.7, 16.78, 24, 25, "linear"],
    [16.78, 17.0, 25, 26, "inOut"],
    [17.0, 17.08, 26, 27, "linear"],
    [17.08, 17.4, 27, 28, "out"],
  ];

  const TAIL = [
    [7.0, 8.3, 0, 10, "inOut"],
    [11.4, 12.4, 10, 13, "inOut"],
    [13.9, 15.0, 13, 19.6, "inOut"],
    [15.0, 17.35, 19.6, 23, "in"],
    [17.45, 17.95, 23, 27, "inOut"],
  ];
  const CAMERA = [
    [0.0, 0, -18, 1.3, 0], [2.4, 0, -26, 1.22, 0], [3.2, -60, 277, 0.56, 0], [3.92, -48, 268, 0.57, 0],
    [4.35, 2400, 0, 0.84, -6], [4.85, 3780, -110, 0.98, 0], [5.9, 3810, -80, 1.0, 0], [6.75, 3990, 300, 1.04, 0],
    [7.95, 4400, 384, 1.24, 0], [11.1, 4425, 392, 1.27, 0], [12.3, 6320, 380, 0.9, 0], [14.0, 6332, 384, 0.92, 0],
    [15.2, 7480, 560, 0.98, 0], [16.25, 8528, 655, 1.0, 0], [20.0, 8528, 655, 1.05, 0],
  ];
  const timing = {
    id: "launch-20s", duration: 20.0, BPM, BEAT, CODE, CURL, TYPING, CURL_TYPING, cues: CUES, head: THREAD, tail: TAIL, camera: CAMERA,
    sync: [["thread is born", CUES.threadBirth], ["challenge opens", CUES.challengeOpen], ["line reaches Redis", CUES.connectRedis],
      ["submitted", CUES.submit], ["mentor joins", CUES.join], ["first stroke of the mark", CUES.slashA], ["the mark completes", CUES.resolution]],
  };
  if (typeof module !== "undefined" && module.exports) module.exports = timing;
  else ((root.OrvixMotion = root.OrvixMotion || {}).timings = root.OrvixMotion.timings || {})["launch-20s"] = timing;
})(typeof self !== "undefined" ? self : this);
