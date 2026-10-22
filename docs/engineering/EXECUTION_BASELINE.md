# Orvix execution baseline

## Security closure sprint — baseline (2026-10-18, second session)

Re-verified before any change in this session (not taken from the previous report):

| Check | Result |
|---|---|
| Git | `main` at `2727552`, in sync with origin. 102 uncommitted entries (previous sprint + user's own `.vscode`, `Dockerfile`, `application.yml`, root `package*.json`). Nothing staged, no stash. |
| `scripts/verify.sh` (inspected first: local and disposable only) | backend **230 tests, 0 failures/errors/skips**; frontend TypeScript pass, build pass, `npm audit --omit=dev` 0 vulnerabilities; lint **11 problems (7 errors, 4 warnings)**, all pre-existing |
| Migrations | V1–V35 on clean PostgreSQL 16 (every `@SpringBootTest`) |

Confirmed gaps at the start (by reading the code):
- `JwtAuthenticationFilter` trusted the token's role claim and never consulted the database:
  no revocation, unverified accounts had full access, and demoted admins kept access until
  the token expired.
- Refresh, verification and reset tokens were stored in plaintext; check-then-set allowed double use.
- Tokens were in JavaScript-readable cookies; the web app sent no CSP or other security headers.
- Any account could publish a mentor profile; reviews were reviewer-only, but claims were not
  owned by the claimant.
- The stale-token Meet rejoin was closed only by webhooks.

Outcome: see LAUNCH_READINESS.md and SECURITY_REVIEW.md ("Security closure sprint").

---

# First sprint baseline (2026-10-18)

This records the state of the repository **before** the October sprint changes, so later
work can be measured against it. "Verified" means a command was run or code was read in this
session; anything else is marked unverified.

## Repository

| Item | State |
|---|---|
| Branch | `main`, in sync with `origin/main` (`git@github.com:Majek11/orvix.git`) |
| Latest commit | `2727552` Animate the auth brand panel with contextual product stories |
| Uncommitted (user's) | `.vscode/settings.json`, `orvix-api/Dockerfile` (drops `SERVER_PORT`, plain `java -jar`), `orvix-api/src/main/resources/application.yml` (mail health check off) |
| Untracked (user's) | root `package.json` / `package-lock.json` (a stray `livekit-client` dependency at the monorepo root; `orvix-web` has its own) |
| Secrets on disk | root `.env` exists and is git-ignored (`.gitignore:2`). Not read. |
| Other root files | `Dockerfile`, `render.yaml`, `SECURITY_AUDIT.md`, `starter.tgz`, `skills-lock.json` |

Earlier notes said V15–V32 were uncommitted; that is no longer true. They are committed
(`fd59d4e`) and pushed.

## Stack

- **orvix-api:** Spring Boot 3.4.1, Java 21 target (local JVM is 25), PostgreSQL 16, Flyway
  V1–V32, JPA `ddl-auto=validate`, jjwt 0.12.5, bucket4j, spring-mail. Authorization lives in
  the services (every non-auth route only needs authentication).
- **orvix-web:** Next.js 16.4.0, React 19.2, Tailwind 4, shadcn v4 on base-ui, `livekit-client`
  2.22.3.
- **Local infra:** `orvix-api/docker-compose.yml` (Postgres only). `run-dev.sh` sources the
  root `.env`, which points at Neon, so by default local dev talks to a **remote** database.

## Baseline checks (run before any change)

| Check | Command | Result |
|---|---|---|
| Backend tests (unit + Testcontainers PG16) | `./mvnw -B test` | **178 tests, 0 failures, 0 errors, 0 skipped**, 45 classes |
| Clean-DB migrations V1→V32 | applied to disposable PG16 | all applied, 86 tables (DB audit agent) |
| Frontend typecheck | `npx tsc --noEmit` | pass |
| Frontend lint | `npm run lint` | **21 errors, 9 warnings** (pre-existing; 16 of the errors are in Meet files) |
| Frontend build | `npm run build` | pass |
| npm audit, production deps | `npm audit --omit=dev` | 0 vulnerabilities |
| npm audit, all | `npm audit` | 9 high, all dev-only (shadcn CLI → ts-morph → fast-glob) |

Pre-existing lint errors: `react-hooks/set-state-in-effect` (Meet page, LiveKit hook,
WorkspacePanel, GitHub widgets, mentor panel), `no-explicit-any` (api.ts, pull-request page,
data channel), `react/jsx-no-comment-textnodes` (Meet page ×2), `react-hooks/refs` (Meet page).

## What exists and works (verified by tests or reading)

- Auth: signup, login, refresh rotation, email verification, password reset (single use,
  1 h expiry, revokes refresh tokens), BCrypt, rate limits on login, signup and refresh.
- Production config validator refuses dev-default secrets, non-HTTPS CORS and URLs, and a
  placeholder Meet URL when Meet is enabled.
- GitHub: AES-GCM token encryption, constant-time webhook HMAC, delivery-id dedupe, PR matched
  by global id and repo name.
- Engineering review (competency-granting) is reviewer-gated; decisions and outcomes are
  scoped by membership.
- Meet: participant checks on token and context; host checks on every control; persisted
  lock, admit, remove, mute and camera state; token refused when removed, locked or ended.
- Testcontainers runs the full Flyway chain on PG16 in every `@SpringBootTest`.

## What is incomplete or broken (verified)

### Orvix Meet
- **No real media provider.** `NoopLiveKitRoomService` is the only implementation, and there
  is no LiveKit server SDK. The token is hand-built with jjwt and has these defects:
  - The secret is zero-padded when short, so the signature cannot verify.
  - The algorithm follows key length, so a 64-byte secret produces HS512.
  - The display name is nested inside the video grant.
  - It lives for 2 hours.
- With no provider the API still issues tokens for the placeholder `wss://meet.orvix.dev`, and
  the client then fails to connect. It pretends instead of saying Meet is unavailable.
- Meet context is **hard-coded**: PayFlow company, track, sprint and a fixed "Retry-Safe Payment"
  challenge. The submission falls back to the engineer's first submission of *any* experience,
  with status "SUBMITTED" and language "Java / Spring Boot" hard-coded. Reviews are always empty.
- Frontend:
  - **Waiting room deadlock.** The client only connects in ACTIVE, so a waiting engineer
    never receives "admitted". The host's waiting list is a fake `"p1"`, which the API rejects.
  - `isOtherParticipantWaiting` is true whenever *anyone, including yourself*, fetched a token before.
  - Screen share is local only and never published.
  - RTT and connection quality are `Math.random()`.
  - Mic, camera and device switching flip raw `MediaStreamTrack`s, not the published LiveKit
    tracks. Tracks are published without a source, which LiveKit rejects when
    `canPublishSources` is set.
  - The remote speaker indicator never fires.
  - A provider-side disconnect (removed, room deleted) is not handled.
- Host mute and camera-off are permanent for the session: there is no way to lift them.
- Production: `orvix.meet.enabled=false`.

### Security (from three read-only audits this session; details in `SECURITY_REVIEW.md`)
- **P0** Calendly webhook (`/integrations/scheduling/webhook`):
  - No signature check.
  - Forged events cancel or reschedule sessions, or swap the join URL.
  - Unknown bookings create sessions for `mentors.get(0)` + `userRepository.findAll().get(0)`.
- **P0** `/reviews/pending` returns every other engineer's unreviewed submission body to any
  account (F5). Any account can post the single allowed review on any submission (N2).
- **P1** GitHub:
  - The connect-flow state is not bound to the browser (token-capture CSRF).
  - Login auto-links accounts by email, including unverified accounts and synthetic noreply
    addresses (pre-account takeover).
  - Login CSRF.
  - `github_user_id` is not unique.
- **P1** Session workspace child items (discussion, decision, action) are looked up by id
  without checking their session (IDOR).
- **P1** Booking:
  - Client-chosen `meetingUrl`, `externalBookingId` and times.
  - No end > start check.
  - No mentor double-booking guard.
- **P1** Lost update on `booked_mentor_sessions`: token issuance saves the whole row and can
  undo a concurrent lock.
- **P2** Prod access tokens last 24 h (`application-prod.yml` overrides the 15 min default) and
  are not revoked on reset.
- **P2** Rate limits miss reset, resend and verify, and the key is probably the proxy IP.
- **P2** Verification tokens appear in request logs (the URI is logged).
- **P2** Featured evidence is not owner-checked (F13). Decision review skips the read check.
- **P2** Prod `repair-on-migrate` is not a real property; `baseline-on-migrate` is true in prod.
- **P3** Spring Security 6.4.2 is affected by CVE-2025-22228; more P3 items are in the review.

### Data integrity
- V32 keeps the *earliest* duplicate. That can delete the reviewed submission or the approved
  PR together with its reviews. Run the duplicate-count preflight on prod before deploying.
- More Optional finders have no DB unique: incidents, GitHub PR ids, connections and others.

### Unverified
- Production DB migration history (Neon). It was not read and must not be touched in this sprint.
- Render deployment (previously `no-server`). Out of scope.
- Real SMTP delivery. No provider credentials.

## Prioritised backlog

| P | Item |
|---|---|
| P0 | Authenticate the Calendly webhook; never auto-create sessions from defaults |
| P0 | `/reviews/pending` + legacy review submit: reviewer-only (safest default) |
| P1 | Real LiveKit provider: SDK tokens (short TTL), room creation, server-enforced remove (token revocation), permission updates, lock, end, signed webhooks enforcing state on join |
| P1 | Meet frontend: real lobby/admission flow, published screen share, real quality, LiveKit-native mute and device switch, disconnect reasons, explicit "unavailable" state |
| P1 | Meet context from real data (experience, matching submission only, real reviews) |
| P1 | Workspace child IDOR; booking validation + overlap constraint; session lost update (`@Version`) |
| P1 | GitHub OAuth: bind state to user/browser; no email auto-link to unverified accounts; unique `github_user_id` |
| P2 | Prod JWT TTL 15 min; token version on reset; rate limits on reset/resend/verify; redact tokens in logs; F13; decision review read check; Flyway prod flags; V32 preflight doc |
| P2 | Local dev: Postgres + LiveKit + Mailpit compose, env templates, one verification script |
| P2 | Meet lint errors (fixed as part of the rewrite); real two-client test against a LiveKit server |
| P3 | Remaining audit P3s, Spring Boot patch upgrade, HttpOnly cookies (F10) |
