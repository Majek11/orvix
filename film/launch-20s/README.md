# Orvix — 20-second launch film

**Output:** `out/orvix-launch-20s.mp4`
- 1920×1080 at 60 fps, 1200 frames, 20.000 s.
- Video: H.264 High, yuv420p. Audio: AAC-LC stereo at 48 kHz, -16.1 LUFS integrated, -1.6 dBTP.

Rendered with [HyperFrames](https://github.com/heygen-com/hyperframes) (`hyperframes@0.8.134`, pinned), which runs local Chrome and FFmpeg. Nothing is fetched from the network during a render.

## Render it again

```bash
cd film/launch-20s
npm ci                                   # hyperframes 0.8.134, gsap 3.14.2, Geist fonts (exact pins)
scripts/render.sh                        # → out/orvix-launch-20s.mp4, then runs scripts/verify.sh
RENDER_TMP=/path/with/space scripts/render.sh   # renders need ~2 GB of temp space
```

`render.sh` does three things:
1. Synthesises the score (`node audio/synth.js`). The output is deterministic: the same `timeline.js` always produces a byte-identical WAV.
2. Renders the film: `hyperframes render -f 60 -q high`.
3. Verifies the result with `scripts/verify.sh`: duration, size, frame rate, frame count, codecs, and that the audio is audible.

## Review tools

| Command | What it checks |
|---|---|
| `scripts/frames.sh <mp4> <dir>` | Extracts a frame every 0.5 s plus the last frame, and builds contact sheets |
| `node scripts/sync_check.js <pcm>` | Finds each sound's onset in the rendered soundtrack and compares it with its picture cue (±1 frame = 16.7 ms). Decode the PCM first: `ffmpeg -i film.mp4 -map 0:a:0 -ac 1 -ar 48000 -f s16le film.pcm` |
| `python3 scripts/snap.py <dir> <t…>` | Fast stills of chosen times in Chrome, for design iteration only. The deliverable is always the HyperFrames render. |
| `npx hyperframes lint .` | Composition lint: 0 errors. One structural warning remains: the film is a single scene by design. |

## How it is built

- **`src/timeline.js`:** the single source of timing. It holds the cues, the typed code and the thread's motion windows. Both the picture and the audio read it, which is why sound and image cannot drift apart.
- **`src/film.js`:** one deterministic `render(t)` function, called by a GSAP tween that HyperFrames seeks frame by frame. It contains:
  - **Camera:** all five scenes live in one "world", and one camera path moves through it on a monotone cubic spline. There are no cuts.
  - **Thread:** the orange line is routed through anchor elements that are measured on screen every frame. It stays attached to the interface as the camera moves and panels change. The line has a head (drawing) and a tail (letting go): each scene's history is pulled through as the next scene begins.
  - **Titles:** these sit in screen space and move with the camera at reduced speed (parallax). They leave the frame physically; they never fade out.
- **`audio/synth.js`:** the score (100 BPM, D major colours) and every sound effect, synthesised from oscillators, filtered noise and envelopes. No samples or recordings are used.
- **`index.html` + `src/film.css`:** the scenes. Typography is Geist and Geist Mono, the real Orvix brand fonts, bundled locally in `assets/fonts`. The palette follows the brief, with the brand blue as the single accent.

## What is real product, and what is representation

| On screen | Source |
|---|---|
| TASK-241 "Implement Idempotency Protection": its business context, requirements, the PayFlow company and the architecture | Real seed content: `orvix-api/.../db/migration/V13__payflow_work_assignments.sql`, `V17`, `V20` |
| Challenge screen labels: "Engineering context", "Business context", "Requirements", "Submit your work" | Real workspace page labels (`orvix-web/src/app/(dashboard)/journey/workspace`) |
| Review labels: "Concern", "File comment", "Review decision", "Request changes", "Iteration" | Real reviewer submit page (`reviewer/submit/[linkId]`) |
| Meet: shared screen, "Engineering" panel with "Experience challenge", "Engineer solution", "Previous reviews"; toolbar (mute, camera, share screen, raise hand, chat, Leave) | Real Orvix Meet components (`meet/[sessionId]/components`) |
| `//` mark | Geometry of the real favicon (`orvix-web/public/favicon.svg`), drawn by the thread |
| "Orvix" wordmark | Geist SemiBold, as in the site's wordmark (`// Orvix`) |
| URL `useorvix.site` | `orvix-web/src/lib/site-config.ts` |

These are **faithful motion-design representations, not screen captures**. They are rebuilt in HTML from the real labels and data, and recoloured to the film palette. The code, the review comment, and the people (Ada O., Tomás R.) are fictional demonstration content. No user data, secrets or real email addresses appear.

**Brand note:** the accent is the real Orvix brand primary, `#266DF0` (from `orvix-web` `globals.css` `--primary`). It is used for the thread, the `//` mark and selected emphasis. It is defined once in `src/film.css` (`--accent`, `--accent-rgb`), and the scene code reads it from there. The duplicate-charge row uses the diff's "deleted" red instead, because it is a problem state, not brand emphasis. An earlier render with the brief's burnt-orange accent is kept as `out/orvix-launch-20s-orange.mp4`.

## Quality-control log

| Round | Focus | Problems found | Changes |
|---|---|---|---|
| 1 | Story and structure | The duplicate-charge "gap" was illegible after the pull-back (≈15 px text). The headline arrived before the system had settled and overlapped it. The thread crossed scene 4's headline. The thread made a staircase into the mark. Gradient banding showed in every frame. The challenge panel dimmed into a flat grey slab (a fade, not a move). | Re-timed and re-framed scene 1 (pull-back 2.4–3.2 s, headline from 3.15 s, larger system text). Re-routed the scene 4 line. Aligned the mark's baseline with the review underline. Added static grain against banding. Replaced the dim with a physical exit. |
| 2 | Art direction and typography | The thread ran through the headline glyphs. The POS node was cramped and its labels collided. The terminal rendered blank lines (a `white-space: pre` bug), so the code card was 60 % too tall. A remnant of the panel stayed visible under scene 3, and a long vertical history line cut through scene 3. Thread slivers stuck out of the slashes. The wordmark sat 13 px below the slashes, and the lockup was off-centre. | Fixed each one, and added the thread's tail ("letting go"), which leaves only the solid `//` and the signature underline at the end. |
| 3 | Motion and continuity | Measured: no frame scores above 0.051 on FFmpeg's scene-change detector, so nothing reads as a cut. Seen in frame strips: as the panel fell away, its title slid back into view behind the editor; the room's collapse left a 46 px step in the line. | The panel exits sideways under the editor. The tail passes the room section by the end of the collapse. |
| 4 | Audio and finishing | The resolution was the loudest moment (-10.9 LUFS momentary), and there was too much low end in scenes 2–4. A suspected 500 Hz band turned out to be an artifact of the spectrogram's axis labels (a direct measurement shows 110/220/330 Hz). Sync was measured on the encoded MP4: all 8 checked events within ±1 ms. | High-passed the pads, lowered the bass, kick and resolution sub. The resolution now matches the body of the film. |
| 5 | Final pass | A 3 px kink in the line, half a second before the mark. | The line is aimed at the mark's baseline. Re-rendered and re-verified. |

## Known limitations

- **Real-world listening:** the audio was checked by measurement only (loudness, spectrum, onset sync). I did not listen to it on speakers, so a human ear should confirm the mix on real playback devices.
- **Font metrics:** local mode uses the installed Chrome. Run `hyperframes render --docker` for the strictest determinism across machines.
- **Pinned version:** HyperFrames 0.8.134 is pinned (2026-10-05). Newer releases exist, so check the output after upgrading.
