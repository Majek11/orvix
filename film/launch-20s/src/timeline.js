/*
 * Orvix launch film: the single source of timing.
 *
 * Loaded by the composition (window.ORVIX_FILM) and by the audio synthesiser (require), so every
 * sound lands on the frame of the event it belongs to. Times are seconds; the film is 20.000 s at
 * 60 fps. Music is 100 BPM (one beat = 0.6 s); scene boundaries and the final resolution sit on beats.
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

  const FILM = { BPM, BEAT, CODE, CURL, TYPING, CURL_TYPING, CUES, THREAD, DURATION: 20, FPS: 60 };
  if (typeof module !== "undefined" && module.exports) module.exports = FILM;
  else root.ORVIX_FILM = FILM;
})(typeof self !== "undefined" ? self : this);
