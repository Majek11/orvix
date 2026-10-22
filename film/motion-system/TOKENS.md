# Orvix brand and motion tokens

Generated from `lib/tokens.js` by `scripts/tokens-doc.js` — edit the tokens, then `npm run tokens`.
Colours are also available to CSS as `--om-*` custom properties (`OrvixMotion.applyTokens()`).

## Colour

| Token | Value | Use |
|---|---|---|
| `color.bg` | `#141413` | Stage (every video) |
| `color.surface` | `#F2EFE9` | Light product surfaces: challenge screen, review card |
| `color.surfaceRaised` | `#F7F5F0` | Components on light surfaces |
| `color.surfaceLine` | `#DDD8CD` | Hairlines on light |
| `color.surfaceBorder` | `#C8C2B5` | Component borders on light |
| `color.surfaceMuted` | `#5D5A52` | Secondary text on light |
| `color.surfaceFaint` | `#8A857A` | Labels on light |
| `color.inkOnDark` | `#F5F3EE` | Primary text on dark |
| `color.inkOnLight` | `#15140F` | Primary text on light |
| `color.accent` | `#266DF0` | **The only accent**: the thread, the // mark, selected emphasis |
| `color.accentRgb` | `38, 109, 240` | Accent as r,g,b (for alpha) |
| `color.accentHead` | `#D4E3FF` | The thread's moving tip |
| `color.muted` | `#8F8A80` | Secondary text and labels on dark |
| `color.line` | `#2B2A27` | Hairlines on dark |
| `color.node` | `#3A3934` | Component borders on dark |
| `color.codeBg` | `#1B1A18` | Code surfaces |
| `color.codeText` | `#E9E5DC` | Code text |
| `color.syntax.keyword` | `#9C978C` | Code syntax |
| `color.syntax.string` | `#D8C3A5` | Code syntax |
| `color.syntax.annotation` | `#B9B2A5` | Code syntax |
| `color.syntax.punct` | `#8F8A80` | Code syntax |
| `color.ok` | `#9FBF8F` | Functional: success, added diff lines |
| `color.removed` | `#C98B7C` | Functional: deleted lines, a problem row |
| `color.problem` | `#E9B49B` | Functional: a problem note |
| `color.resolved` | `#3F5E36` | Functional: “Addressed” on light |
| `color.meetBg` | `#0E0E0D` | Orvix Meet surface |
| `color.meetTile` | `#191816` | Meet tiles |

## Typography

Typeface: **Geist** ("Geist", sans-serif) and **Geist Mono** ("Geist Mono", monospace) — the Orvix brand fonts, bundled in `assets/fonts`.

| Token | Size (px on 1920×1080) | Weight | Tracking | Leading |
|---|---|---|---|---|
| `type.display` | 98 | 600 | -0.038em | 1.02 |
| `type.headline` | 86 | 600 | -0.038em | 1.02 |
| `type.title` | 54 | 600 | -0.028em | 1.1 |
| `type.body` | 24 | 400 |  | 1.5 |
| `type.label` | 16 (mono) | 500 | 0.14em |  |
| `type.chip` | 16 (mono) | 500 |  |  |
| `type.code` | 20 |  |  | 34 |
| `type.codeLarge` | 28 |  |  | 46 |
| `type.wordmark` | 200 | 600 | -0.045em |  |
| `type.tagline` | 40 | 400 | -0.01em |  |
| `type.cta` | 26 | 500 |  |  |
| `type.minReadable` | 18 | | | |

## Space

- `space.gutter`: 160px
- `space.titleTop`: 96px
- `space.panelPad`: 72px
- `space.radiusPanel`: 26px
- `space.radiusCard`: 18px
- `space.radiusControl`: 9px

## Easing (cubic-bezier)

- `ease.inOut` = `cubic-bezier(0.65, 0, 0.35, 1)` — Camera moves; the line travelling between anchors
- `ease.out` = `cubic-bezier(0.16, 1, 0.3, 1)` — Arrivals: words, cards, the line reaching its target
- `ease.outSoft` = `cubic-bezier(0.22, 0.61, 0.36, 1)` — Soft arrivals
- `ease.in` = `cubic-bezier(0.55, 0, 0.9, 0.4)` — Departures: panels leaving, the line letting go
- `ease.drift` = `cubic-bezier(0.45, 0, 0.55, 1)` — Slow holds
- `ease.linear` = `cubic-bezier(0, 0, 1, 1)` — Progress bars, pen lifts

## Motion

- `motion.wordStagger`: 0.07 s
- `motion.wordReveal`: 0.55 s
- `motion.wordRise`: 0.32 em
- `motion.cardReveal`: 0.5 s
- `motion.panelOpen`: 0.6 s
- `motion.cameraMove`: 0.8–1.2 s
- `motion.typingCps`: 90–130 chars/s
- `motion.cursorBlink`: 1.06 s
- `motion.collapse`: 0.9 s
- `motion.parallax`: 0.85 × camera
- `motion.letterReveal`: 0.32 s

## The thread

- `thread.width`: 3.2px
- `thread.glowWidth`: 9px
- `thread.glowOpacity`: 0.32
- `thread.glowBlur`: 5px
- `thread.cornerRadius`: 18px
- `thread.headRadius`: 4.5px
- `thread.headGlowRadius`: 13px
- `thread.offset`: 16px

## Hold times (minimum on screen)

- `hold.headlineMin`: 1.5 s
- `hold.brandMin`: 2 s
- `hold.ctaMin`: 1.4 s
- `hold.endFade`: 0.35 s

## Audio

- Tempo 100 BPM (one beat = 0.60 s); scene boundaries and the brand resolution sit on beats.
- 48000 Hz; every score is normalised to -16 LUFS integrated (± 2.5 LU) with the true peak below -1.5 dBTP.

## Brand

- Name: Orvix
- Tagline: “Engineering is more than writing code.”
- CTA: “Start your engineering journey” · URL: `useorvix.site` (from `orvix-web/src/lib/site-config.ts`)
- Mark: the “//” of `orvix-web/public/favicon.svg` (viewBox 16 17 33 30; slashes `18,46 24,46 34,18 28,18` and `31,46 37,46 47,18 41,18`)

## Video

1920×1080, 60 fps, H264 + AAC stereo.
