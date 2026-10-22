# Orvix — Security, QA & Red-Team Audit

**Date:** 2026-09-24
**Scope:** `orvix-api` (Spring Boot 3.4.1 / Java 21) and `orvix-web` (Next.js 16 / React 19).
**Method:** Full source reconnaissance (358 backend Java files, 33 migrations, the Next.js app), three independent domain audits, and **runtime red-team probing against a live instance** (local API on a throwaway Postgres, real JWTs issued by the app — no token forgery required for the confirmed authorization findings).

This document has four parts:

1. Architecture & attack surface (Phase 1)
2. Findings register (Phase 2)
3. Remediation performed in this pass (Phase 3)
4. Final gate status + what remains (Phase 4)

> **VS35.5 update (2026-09-24, second pass):** F8, F9, F11, F6 and F10 (partial) plus the frontend QA
> bugs were remediated in a follow-up hardening pass. See **PART 5 — VS35.5 remediation** at the end
> for per-finding status, root cause, fix, tests, verification and remaining risk. The register in
> Part 2 reflects the original audit; Part 5 supersedes the "OPEN" status of the items it covers.

> **2026-10-18 update:** the current register is [docs/engineering/SECURITY_REVIEW.md](docs/engineering/SECURITY_REVIEW.md).
> Since this audit: **F5** resolved (legacy reviews are reviewer-only), **F8** fixed with a real LiveKit
> provider, **F13** featured-evidence ownership fixed, **F14** partly fixed, and new findings (Calendly
> webhook, GitHub OAuth account linking, workspace IDOR, booking integrity) were found and fixed.

---

## PART 1 — ARCHITECTURE & ATTACK SURFACE

### A. System architecture

```
Next.js 16 (App Router, client components)
      │  Bearer JWT (access, 15 min) + opaque refresh token (7 d), stored in JS-readable cookies
      ▼
Spring Boot REST API  ──►  PostgreSQL (Neon in prod), Flyway V1–V30
      │
      ├─ Orvix Meet: self-signed LiveKit JWTs (livekit-client 2.x on the browser)
      └─ External: GitHub OAuth + webhooks, Calendly scheduling webhook
```

### B. Authentication architecture

- Email/password (BCrypt) + GitHub OAuth login. Email verification and password reset are token-based; links are **logged to stdout** (no email provider wired yet).
- `JwtService` signs HS256 tokens with `jwt.secret`; claims: `sub` (user UUID), `role`, `email`. `JwtAuthenticationFilter` sets the principal to the **UUID string** and authority to `ROLE_<claim>`.
- Refresh tokens are random UUIDs persisted in `refresh_tokens`, rotated on use, revoked on logout.
- **Authoritative role source is inconsistent:** most authorization reads the role from the JWT claim (via `ROLE_*`), but a few services correctly re-read the **DB role** (`EngineeringReviewService.getReviewHistoryForAssignment`). The DB role is the correct source and is what the fixes in this pass use.

### C. Authorization architecture

- `SecurityConfig` permits `/api/v1/auth/**` and the GitHub/Calendly webhooks; **every other endpoint only requires authentication.** The single role-gated controller is `AdminController` (`@PreAuthorize("hasRole('ADMIN')")`).
- Therefore **all resource-level authorization must be enforced inside services.** The audit's central theme is where that enforcement is missing.

### D. Resource ownership model

| Resource | Owner | Correctly scoped before this pass? |
|---|---|---|
| Legacy `Submission` (experience reflection) | engineer | Read: **no** (peer-review feed); write: yes |
| Engineering review + competency evidence | reviewer→engineer | **No** (any engineer could grade) |
| Architecture decision (ADR) | engineer | **No** (open read + open accept/reject) |
| Engineering outcome + private reflection | engineer | **No** (open company/team dump) |
| Mentor session / workspace / private notes | engineer + assigned mentor | **Yes** (participant-scoped; private notes mentor-only) |
| Meet token | session participants | Yes (participant check), but see M-Meet |
| Meet host controls (server) | assigned mentor | Yes (`verifyHostAuthority`) — but no-ops (see H-Meet) |
| Incident / mentor(AI) session | engineer | Yes |

### E. Meet security architecture

`BookedMentorSession → OrvixMeetService.generateMeetToken` issues a self-signed LiveKit JWT with `roomJoin`, `canPublish`, `canSubscribe`, **`canPublishData: true`**, identity = user UUID, and a signed `metadata` claim `{"role": "ENGINEER|MENTOR", "sessionId": ...}`. Room name is `orvix-meet-<sessionId>`. Token TTL is 2 h.

- **Trust anchor that works:** the receiver derives sender identity/role from the LiveKit `participant` object (backed by the signed token metadata), **not** from the message body. Good.
- **Trust anchor that was missing:** the client acted on host-governance events (mute/remove/lock/**end**) without checking the sender's role — fixed this pass (C1).
- Host controls are enforced server-side for **authority** but perform no real media action (see H-Meet).

### F. Realtime security

Data channel event types: `CHAT_MESSAGE`, `REACTION` (whitelisted), `HAND_STATE`, `PARTICIPANT_*`, `MEETING_LOCKED/ENDED`, `WORKSPACE_UPDATED`. Chat is length-capped (1000) and rendered as plain text (no XSS). Reactions are whitelisted on send and receive.

### G. Data sensitivity classification

| Class | Examples |
|---|---|
| PUBLIC | landing page, scenario catalogs |
| AUTHENTICATED | experiences, own journey/competency dashboards |
| USER_PRIVATE | own submissions, own outcomes, **outcome reflections**, GitHub token (AES-GCM encrypted) |
| SESSION_PRIVATE | mentor session context, workspace, submission under review |
| MENTOR_PRIVATE | `session_mentor_private_notes` |
| SYSTEM_SECRET | `jwt.secret`, `github.*-secret`, `orvix.meet.api-secret`, DB creds |

### H. Attack surface & existing controls

Controls present: BCrypt, AES-256-GCM for GitHub tokens (constant-time webhook HMAC compare), refresh-token rotation, bucket4j rate limiting on auth/refresh/submission, CSP `default-src 'self'` + `frameOptions deny` on API responses, CORS locked to configured origins, password-reset email-enumeration protection, `open-in-view: false`.

---

## PART 2 — FINDINGS REGISTER

Legend: **C**onfirmed at runtime, **S**tatic (code-confirmed), Sev = severity.

| ID | Sev | Area | Finding | Ev | Status |
|----|-----|------|---------|----|--------|
| F1 | CRITICAL | Meet realtime | Any participant can publish `MEETING_ENDED` / `PARTICIPANT_REMOVED/MUTED/LOCKED` and every client acts on it — an engineer can end the mentor's meeting or force the mentor's mic/camera off | S | **FIXED** |
| F2 | HIGH | Engineering review | Any engineer (or a 2nd throwaway account) could claim + submit reviews and write **arbitrary competency levels** to a target engineer's progression; also grade never-submitted or already-approved work | S | **FIXED** |
| F3 | HIGH | Decisions | `accept`/`reject` had **no authorization**: any user rejects anyone's ADR; author self-accepts to grant own competency evidence. `getDecision`/`getTeamDecisions` open IDOR | **C** | **FIXED** |
| F4 | HIGH | Outcomes | `GET /outcomes/company/{id}` and `/team/{id}` and `/{id}` had no membership check → dump of every user's **private reflections** | **C** | **FIXED** |
| F5 | HIGH | Reviews | `GET /reviews/pending` returns other engineers' **submission content** to any authenticated user; `GET /reviews/queue` leaked every active engineer's **email**; reviewer email stored as `reviewerName` | **C** (pending), S (email) | **PARTIAL** (email + reviewerName fixed; peer-content feed = product decision, see below) |
| F6 | HIGH | GitHub webhook | `github.webhook-secret` defaults to public `orvix-dev-webhook-secret`; if unset in prod, anyone can forge signatures and drive users' work state. Also PR match is by number across **all** users | S | **PARTIAL** (fail-fast added; cross-user PR match not yet fixed) |
| F7 | MEDIUM | Error handling | `ResponseStatusException` (used by the whole workspace/private-notes layer) and 404/405/415/bad-JSON were mapped to **500**; generic handler could echo internal (SQL/Hibernate) root-cause messages | **C** (private-notes→500) | **FIXED** |
| F8 | MEDIUM | Meet host controls | `admit/reject/mute/camera/remove/lock/unlock` only write timeline events — **no LiveKit server action**, no persisted lock/admit state. A "removed" user keeps their 2 h token and can rejoin/publish | S | **OPEN** (documented) |
| F9 | MEDIUM | DB integrity | No unique constraints on `submissions(user_id,experience_id)`, `reviews(submission_id)`, `contributions(user_id)`, `architecture_decisions(user_id,scenario_id)` → duplicate-row races; a duplicate then **permanently 500s the user's own pages** (self-DoS) | S | **OPEN** (recommended migration) |
| F10 | MEDIUM | Frontend tokens | Access + refresh tokens in JS-readable cookies, no `Secure`, login cookie has no `SameSite`; no security headers / CSP on the web app | S | **OPEN** |
| F11 | MEDIUM | Frontend deps | `npm audit`: 1 critical (Next.js image-optimization RCE), 5 high — fixed by `next@16.3.6`; `shadcn` in prod deps pulls 4 more | S | **OPEN** |
| F12 | LOW | Decisions | Peer `review` and other flows let engineers farm competency evidence by repeated calls; incident/outcome flows lack a state machine | S | **PARTIAL** (decision review/accept gated; others open) |
| F13 | LOW | Milestones/record | `POST /journey/milestone` accepts arbitrary milestone strings; featured-evidence id not owner-checked | S | **OPEN** |
| F14 | LOW | Info leak | `EngineerRecordController` & `EngineeringReviewController` `printStackTrace`/return `e.getMessage()` | S | **PARTIAL** (review controller still prints; see remediation) |
| — | INFO | Frontend QA | Several broken flows: waiting-room admit can't work (LiveKit only connects when ACTIVE; waiting list is hardcoded `"p1"`), raise-hand has no receiver, "resend verification" calls password-reset, mic toggle flips camera, signup/verify routes blocked by middleware, GitHub callback path 404s | S | **OPEN** (QA backlog) |

Not vulnerabilities (verified correct): mentor session/workspace/**private-notes** access control; Meet participant token check; GitHub SSRF/token-forwarding (host pinned to github.com, repo ownership checked); no SQL string-concatenation anywhere; signup cannot self-assign role/ADMIN (runtime-confirmed); admin endpoints role-gated (runtime-confirmed); no seeded accounts/passwords in migrations.

---

## PART 3 — REMEDIATION PERFORMED

All backend fixes enforce authorization **server-side in services** and are covered by regression tests.

### F1 — Meet realtime governance spoofing (CRITICAL) — FIXED
`orvix-web/src/app/meet/[sessionId]/hooks/useMeetDataChannel.ts`: host-governance events (`PARTICIPANT_ADMITTED/REJECTED/MUTED/CAMERA_DISABLED/REMOVED`, `MEETING_LOCKED/ENDED`) are now **ignored unless the sender's LiveKit metadata role is `MENTOR`** (the role is signed into the token by the backend and cannot be forged by a client). Targeted actions additionally require the event's `targetId` to match the local participant identity.
*Test:* covered by code review; frontend has no test runner configured (documented).

### F2 — Engineering review authorization (HIGH) — FIXED
`EngineeringReviewService`: new `requireReviewerRole()` (DB role must be `REVIEWER`/`FACILITATOR`/`ADMIN`) gates `getReviewQueue`, `claimReview`, `submitReview`. Added work-state checks (claim only `PR_SUBMITTED`/`UPDATED`; submit only `PR_SUBMITTED`/`UNDER_REVIEW`/`UPDATED`). Reviewer email no longer stored as `reviewerName`; `engineerEmail` removed from the queue payload.
*Tests:* `EngineeringReviewControllerTest.testReviewQueue_ForbiddenForPlainEngineer`, `testSubmitReview_ForbiddenForPlainEngineer`; existing reviewer-role lifecycle tests still green.

### F3 — Decision authorization (HIGH) — FIXED
`DecisionService`: `accept`/`reject` now require a staff role, forbid acting on your own ADR, and require status `UNDER_REVIEW`. `getDecision`/`getTeamDecisions` require owner / staff / same-company enrollment. Peer `review` requires `UNDER_REVIEW` and only **staff** approvals write competency evidence. `propose` refuses to overwrite a finalised (ACCEPTED/REJECTED/SUPERSEDED) ADR.
*Tests:* `DecisionServiceAuthTest` (6 cases).

### F4 — Outcome IDOR + reflection leak (HIGH) — FIXED
`OutcomeService`: `getOutcome`/`getCompanyOutcomes`/`getTeamOutcomes` require owner / staff / same-company enrollment. Private `ReflectionDTO` is **stripped for any non-owner viewer**, even authorized company peers.
*Tests:* `OutcomeServiceAuthTest` (3 cases).

### F5 (partial) — reviewer/engineer email exposure — FIXED (content feed = open item)
Emails removed from the review queue and from stored reviewer names (see F2). The legacy `/reviews/pending` peer-review **content** feed is a product decision (is peer review open to all engineers?) and is left as an open item — see Part 4.

### F6 (partial) — GitHub webhook secret — FIXED (fail-fast)
`GitHubWebhookService.validateSecret()` (`@PostConstruct`) refuses to start under the `prod` profile when the secret is blank or the public default. Cross-user PR-number matching remains an open item.
*Tests:* `GitHubWebhookServiceSecretTest` (4 cases).

### F7 — GlobalExceptionHandler (MEDIUM) — FIXED
Added handlers for `ResponseStatusException` (honours its status — previously masked as 500), `NoResourceFoundException` (404), `HttpRequestMethodNotSupportedException` (405), `HttpMediaTypeNotSupportedException` (415), `HttpMessageNotReadableException` and `MethodArgumentTypeMismatchException` (generic 400, no parser internals leaked), `MissingRequestHeaderException` (400).
*Tests:* `GlobalExceptionHandlerTest` (3 cases).

**Files changed:** `EngineeringReviewService.java`, `DecisionService.java`, `DecisionController.java`, `OutcomeService.java`, `GlobalExceptionHandler.java`, `GitHubWebhookService.java`, `useMeetDataChannel.ts`. **Tests added:** `DecisionServiceAuthTest`, `OutcomeServiceAuthTest`, `GitHubWebhookServiceSecretTest`, `GlobalExceptionHandlerTest`, + 2 cases in `EngineeringReviewControllerTest`.

---

## PART 4 — FINAL GATE STATUS

### Remediated this pass
CRITICAL: 1 (F1) · HIGH: 3 full (F2, F3, F4) + 2 partial (F5, F6) · MEDIUM: 1 (F7).

### Still open (must be scheduled before GA)
- **F8 Meet host controls are cosmetic** — integrate the LiveKit **server SDK** (RoomService: `removeParticipant`, `mutePublishedTrack`, `updateRoom` metadata for lock) and gate token issuance on lock/removal state. Until then, "remove/mute/lock/end" are advisory only.
- **F9 DB integrity** — add unique constraints (new migration): `submissions(user_id,experience_id)`, `reviews(submission_id)`, `contributions(user_id)`, `architecture_decisions(user_id,scenario_id)`, plus `engineering_reviews(work_repository_link_id,iteration_number)`. **Guard the migration for pre-existing duplicates.** This also fixes a self-DoS.
- **F5 peer-review content feed** — **product decision required:** should `/reviews/pending` (legacy) expose other engineers' submission bodies to every engineer? If peer review is intended, keep it but make it pseudonymous and consider role/enrollment scoping; if not, gate to reviewer roles like the engineering-review system now is.
- **F6 webhook PR matching** — look up the linked PR by `(githubPrId)` and verify `repository.full_name` matches the linked repo; don't `findAll()` on every webhook.
- **F10 frontend tokens/headers** — move refresh token to an HttpOnly+Secure+SameSite cookie (or at least add Secure/SameSite), add security headers/CSP in `next.config.ts`.
- **F11 dependencies** — `next@16.3.6`; move `shadcn` to devDependencies.
- **F12–F14** — add state machines to incident/outcome/PR-review flows; allowlist client-settable milestones; owner-check featured evidence; remove `printStackTrace`/message echo in `EngineeringReviewController` and `EngineerRecordController`.
- **Frontend QA backlog** (see INFO row) — waiting-room admit, raise-hand receiver, resend-verification endpoint, mic/camera toggle bug, middleware public paths, GitHub callback path.

### Final security-gate answers
- **Authentication bypass by anonymous?** No — non-auth routes are limited and enforced (runtime-confirmed 401).
- **Can User A read User B's private data?** Was **yes** (decisions, outcomes/reflections, submissions-in-review, emails); now **no** for decisions/outcomes/reflections/emails. Legacy peer-submission feed = pending product decision.
- **Can a non-assigned mentor become host?** No (`verifyHostAuthority`), and a non-mentor can no longer spoof host events (F1).
- **Can an engineer perform mentor/reviewer-only actions?** Was yes (reviews, ADR accept/reject); now no.
- **Can a participant join another session?** Token is participant-scoped; room isolation relies on provider auth (self-signed token restricts room). Acceptable, revisit with F8.
- **Can a client forge privileged Meet events?** No longer (F1).
- **Private mentor notes exposed to engineers?** No — verified correct (mentor-only, backend-enforced).
- **Cross-company isolation?** Company/product/team reads are enrollment-scoped; decisions/outcomes now enrollment-scoped too.
- **Secrets exposed?** No live secrets in the repo; `.env` is gitignored. Dev **defaults** exist for JWT/meet/webhook/GitHub secrets — F6 now fails fast for the webhook secret in prod; **the same fail-fast should be added for `jwt.secret` and `orvix.meet.api-secret`.**
- **Is the frontend trusted for authz?** No — backend independently enforces. Private-notes UI flag is backed by a real 403.

### Test status
Backend regression suite: see `orvix-api` surefire run (baseline 124 green; new auth/exception/webhook tests added). Frontend build/deps: F11 open.

---

## PART 5 — VS35.5 REMEDIATION (second hardening pass)

**Environment note (affects F8 verification):** the backend has **no LiveKit server SDK dependency**,
the configured Meet server URL is a placeholder (`wss://meet.orvix.dev`), and only dev credentials
exist. There is no reachable LiveKit server in this environment, so true provider-side enforcement
(`RoomServiceClient.*`) and a two-browser acceptance test **cannot be executed or verified here.**
The remediation therefore makes the **server (DB + token issuance) authoritative** — which is
independently verifiable and closes new/rejoined access — and adds a provider seam for the forcible
live-disconnect that a real LiveKit deployment must complete.

### F8 — Meet host controls → server-authoritative
**Status: PARTIALLY FIXED** (DB/token authority FIXED and tested; live provider disconnect requires a LiveKit deployment).

- **Root cause:** host controls only wrote timeline events; authority lived in the client. A removed
  user kept a 2 h token; lock/end were client signals.
- **Fix:**
  - New table `meet_participant_states` (V31) + `booked_mentor_sessions.meet_locked`. Host actions
    (`admit/reject/mute/camera/remove/lock/unlock/end`) now **persist authoritative state**, validate
    the target is a real session participant (target identity = user UUID, not the old fake `"p1"`),
    and call a provider seam.
  - **Token issuance is now the enforcement point** (`OrvixMeetService.generateMeetToken`): a `removed`
    participant is refused a token; a `locked` meeting refuses any engineer who has not been `admitted`
    (host always allowed); an ended/COMPLETED session already refuses tokens. `muted`/`cameraDisabled`
    are baked into the token as restricted `canPublishSources`, so the restriction **survives reconnect**.
  - Data-channel governance defense from the first pass is retained (client ignores host events unless
    the sender's signed metadata role is `MENTOR`), so `MEETING_ENDED`/`PARTICIPANT_REMOVED` etc. still
    cannot be forged by a participant.
  - `LiveKitRoomService` interface + `NoopLiveKitRoomService` provide the provider-push seam.
- **Files:** `V31__meet_governance_state.sql`, `MeetParticipantState`, `MeetParticipantStateRepository`,
  `BookedMentorSession` (+`meet_locked`), `OrvixMeetService`, `LiveKitRoomService`, `NoopLiveKitRoomService`.
- **Tests:** `OrvixMeetServiceTest` — removedParticipantCannotObtainAnotherToken, lockedMeetingRejectsUnadmittedEngineerButAllowsAdmitted,
  mutedParticipantTokenCannotPublishMicrophone, endedMeetingCannotIssueNewToken, hostActionOnNonSessionParticipantIsRejected,
  plus retained authority/IDOR tests (15 total).
- **Verification:** unit-tested end-to-end (host action → persisted state → token issuance decision;
  JWT payload decoded to confirm `canPublishSources` excludes microphone when muted).
- **Remaining risk:** without the LiveKit server SDK, an **already-connected** removed participant is not
  forcibly disconnected, and reuse of a still-valid *old* token (reconnect Case A/D) is not blocked at the
  provider until `LiveKitRoomService` is implemented against a real server (`removeParticipant`,
  `mutePublishedTrack`, `updateParticipant`, `updateRoomMetadata`, `deleteRoom`) and, ideally, meeting
  token TTL is shortened with client refresh. **Two-browser acceptance is BLOCKED on a LiveKit deployment.**

### F9 — Database integrity → DB-level uniqueness
**Status: FIXED.**
- **Root cause:** logical one-per relationships were enforced only by racing check-then-insert code; a
  duplicate then permanently 500'd the owner's own pages (Optional finders).
- **Fix:** guarded migration `V32__integrity_unique_constraints.sql` — for each of `submissions(user_id,
  experience_id)`, `reviews(submission_id)`, `contributions(user_id)`, `architecture_decisions(user_id,
  scenario_id)`, `engineering_reviews(work_repository_link_id, iteration_number)` it first **reconciles
  pre-existing duplicates** (keep earliest by `created_at`,`id`; delete the rest) then adds a
  `CREATE UNIQUE INDEX IF NOT EXISTS`. Deterministic and safe on a clean DB (DELETEs are no-ops) and the
  current DB. Constraint violations now map to a clean **409** (no SQL leaked) via `GlobalExceptionHandler`.
- **Duplicates found:** none observed on a freshly-migrated database; the migration reconciles any that
  exist in an already-populated DB before adding the index (documented in-file).
- **Files:** `V32__integrity_unique_constraints.sql`, `GlobalExceptionHandler` (DataIntegrityViolation→409).
- **Tests:** `SubmissionUniquenessIntegrationTest` (Testcontainers: second duplicate submission rejected by
  DB, owner still has exactly one row); `GlobalExceptionHandlerTest.dataIntegrityViolationMapsTo409NotLeakingSql`.

### F11 — Next.js security upgrade
**Status: FIXED.**
- **Root cause:** `next@16.2.12` (critical image-optimization RCE + high postcss/sharp) and the `shadcn`
  CLI shipped in prod `dependencies` (4 more high/moderate advisories).
- **Fix:** `next` and `eslint-config-next` → **16.3.6**; moved `shadcn` to `devDependencies`; added an
  `overrides` pin `nanoid@^3.3.18` (postcss transitive). Lockfile regenerated (`npm install`).
- **Verification:** `npm audit --omit=dev` → **0 vulnerabilities** (was 1 critical + 5 high);
  `npm run build` succeeds on 16.3.6.
- **Remaining risk:** dev-only advisories may remain in the full (non-prod) tree; middleware still uses
  `middleware.ts` (Next 16 renders it as "Proxy" and deprecates it in favour of `proxy.ts` — functional, migrate later).

### F6 — GitHub webhook identity → repository-aware
**Status: FIXED.**
- **Root cause:** PR matched by `githubPrId || prNumber` across `findAll()`; repo A PR #42 could mutate
  repo B PR #42, and `repository.full_name` was ignored.
- **Fix:** match by the **globally-unique** `pull_request.id` (`findByGithubPrId`) and additionally verify
  the webhook's `repository.full_name` equals the linked repository's `fullName`; otherwise ignore.
- **Files:** `GitHubWebhookService`, `GitHubPullRequestRepository` (+`findByGithubPrId`).
- **Tests:** `GitHubWebhookIdentityTest` (same PR number/different repo does not mutate; mismatched repo
  ignored; matching repo processed).

### F10 — Auth token architecture
**Status: PARTIALLY FIXED (obvious cookie weaknesses closed; HttpOnly migration documented).**
- **Root cause:** access + refresh tokens set in JS-readable cookies without `Secure`, and the login/GitHub
  writes had no `SameSite`.
- **Fix:** all cookie writes (`login`, `github/callback`, `api.ts` refresh) now set `SameSite=Strict` and
  add `Secure` on HTTPS.
- **Remaining risk / decision:** tokens remain **readable by JS** because the SPA reads them for the
  `Authorization` header. Moving to **HttpOnly** cookies requires an SSR/route-handler proxy or a
  BFF pattern — a dedicated slice (documented, not done here to avoid destabilising auth). No CSP was added
  to the web app yet (requires enumerating LiveKit/WebRTC/OAuth/font directives with report-only first).

### Frontend QA bugs
**Status: FIXED / re-verified.**
- Raise-hand receiver added (`useMeetDataChannel.ts` now handles `HAND_STATE`).
- Resend-verification now calls `POST /auth/resend-verification` (authenticated) instead of the
  password-reset endpoint (`verify-email-sent`, `login`).
- GitHub OAuth login callback path fixed: backend redirect → `/github/callback` (route group `(auth)`
  is not in the URL); middleware `PUBLIC_PATHS` now includes `/signup`, `/verify-email`,
  `/verify-email-sent`, `/github/callback`.
- Mic/camera toggle: **re-verified — already correct** in the current code (`toggleMic`/`toggleCamera`
  and `handleMicChange` have no stray cross-toggle); no change needed.
- Waiting-room admit: partially addressed — admit now persists authoritative `admitted` state that gates
  token issuance for a locked room; the full lobby↔active LiveKit reconnect UX remains tied to the F8
  provider integration.

### F5 — Review visibility (`/reviews/pending`)
**Status: OPEN — PRODUCT DECISION REQUIRED (unchanged, not silently resolved).**
- **Current behavior:** any authenticated user calling `GET /reviews/pending` receives other engineers'
  submission **content** (no identity/email). This is the legacy peer-review feed.
- **Security implication:** cross-user exposure of submission bodies if peer review is not intended to be open.
- **Decision required:** (A) **Open peer review** — keep, but make pseudonymous and consider enrollment
  scoping; or (B) **Reviewer-only** — gate to `REVIEWER/FACILITATOR/ADMIN` like the engineering-review
  system now is. The engineering-review (competency-granting) path is already reviewer-gated; this decision
  only concerns the legacy peer feed. **Left unchanged pending product direction.**

### VS35.5 files changed
- Backend: `mentorship/service/OrvixMeetService.java`, `mentorship/service/LiveKitRoomService.java` (new),
  `mentorship/service/NoopLiveKitRoomService.java` (new), `mentorship/entity/MeetParticipantState.java` (new),
  `mentorship/repository/MeetParticipantStateRepository.java` (new), `mentorship/entity/BookedMentorSession.java`,
  `github/service/GitHubWebhookService.java`, `github/service/GitHubOAuthService.java`,
  `github/repository/GitHubPullRequestRepository.java`, `exception/GlobalExceptionHandler.java`,
  migrations `V31__meet_governance_state.sql`, `V32__integrity_unique_constraints.sql`.
- Frontend: `middleware.ts`, `lib/api.ts`, `app/(auth)/login/page.tsx`, `app/(auth)/github/callback/page.tsx`,
  `app/(auth)/verify-email-sent/page.tsx`, `app/meet/[sessionId]/hooks/useMeetDataChannel.ts`,
  `package.json`, `package-lock.json`.
- Tests added: `OrvixMeetServiceTest` (F8 cases), `GitHubWebhookIdentityTest`, `SubmissionUniquenessIntegrationTest`,
  `GlobalExceptionHandlerTest` (409 case), plus the first-pass tests.
