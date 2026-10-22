# Deployment runbook (API on Render, database on Neon, web app separately)

> **Plugging in credentials?** Start with [CREDENTIALS_CHECKLIST.md](CREDENTIALS_CHECKLIST.md): one
> section per service, with how to confirm each one on `/admin/integrations` and with `scripts/smoke-prod.sh`.

Nothing in this document has been run against production. It is the plan for the month-end
deployment. Each step says what to check before moving on.

## 0. Before you start

- [ ] The release commit has passed `scripts/verify.sh` (backend + frontend) and the two-browser
      Meet test (`scripts/e2e/meet_two_clients.py`) locally.
- [ ] You have: Neon console access, Render dashboard access, the GitHub OAuth App, an SMTP
      provider, a LiveKit Cloud project (only if Meet goes live) and a Calendly webhook
      subscription (optional).
- [ ] Pick a quiet window. The database migrations below need a few minutes of care.

## 1. Environment variables

Set these on the Render service (`render.yaml` lists them; secrets use `sync: false`). The
production profile **refuses to start** if any required secret is missing, uses a public dev
default, or a URL is not https (`ProductionConfigValidator`).

| Variable | Required | How to obtain |
|---|---|---|
| `SPRING_PROFILES_ACTIVE=prod` | yes | fixed |
| `PGHOST`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | yes | Neon → Connection details (pooled host). SSL is enforced by the prod profile. |
| `JWT_SECRET` | yes | `openssl rand -base64 48` |
| `JWT_EXPIRATION_MS` | no | Default 900000 (15 min). Keep it short. |
| `GITHUB_ENCRYPTION_KEY` | yes | `openssl rand -base64 48`. Encrypts stored GitHub tokens. **Changing it makes existing GitHub connections unreadable; users must reconnect.** |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | yes | GitHub → Settings → Developer settings → OAuth Apps |
| `GITHUB_WEBHOOK_SECRET` | yes | `openssl rand -hex 32`; set the same value on the repository webhook(s) |
| `APP_FRONTEND_URL` | yes | e.g. `https://useorvix.site` (https, no trailing slash) |
| `CORS_ALLOWED_ORIGINS` | yes | Comma-separated web origins, e.g. `https://useorvix.site,https://www.useorvix.site` |
| `SPRING_MAIL_HOST`, `SPRING_MAIL_PORT`, `SPRING_MAIL_USERNAME`, `SPRING_MAIL_PASSWORD`, `APP_MAIL_FROM` | for email | An SMTP provider (Resend, Postmark, SES…). `APP_MAIL_FROM` must be on a verified sending domain. Without these, verification and reset emails are **not delivered** (warning only). |
| `CALENDLY_WEBHOOK_SIGNING_KEY` | optional | From the Calendly webhook subscription (API v2). Unset = scheduling webhook disabled (503). |
| `ORVIX_BFF_SHARED_SECRET` | yes | `openssl rand -base64 48`. **Same value on the web app.** Lets the API rate-limit per browser IP behind the web proxy; prod refuses to start without it. |
| `ORVIX_MEET_ENABLED` | yes (`false` until §6) | |
| `ORVIX_MEET_PROVIDER` | yes (`none` until §6) | `livekit` once the three LiveKit values are set. `livekit` **without** them stops the API from starting. |
| `ORVIX_MEET_SERVER_URL`, `ORVIX_MEET_API_KEY`, `ORVIX_MEET_API_SECRET` | for Meet | LiveKit Cloud → project → Settings → Keys (see ORVIX_MEET.md) |
| `SENTRY_DSN` | optional | Sentry → project → Client Keys. Unset = no error monitoring (startup warning). |
| `SENTRY_ENVIRONMENT` | no | Default `production` |
| `GITHUB_REDIRECT_URI` | **remove** | No longer used (both OAuth flows return to the web app) |

**Web app** (Vercel or similar). These are server-side variables; the browser only talks to the web origin:

| Variable | Required | Notes |
|---|---|---|
| `ORVIX_API_URL` | yes | `https://<api-host>/api/v1`, used by the `/api/backend` proxy |
| `ORVIX_BFF_SHARED_SECRET` | yes | same value as on the API |
| `ORVIX_CSP_CONNECT_SRC` | when Meet is on | **Build-time.** `wss://<project>.livekit.cloud https://<project>.livekit.cloud`. Default allows `*.livekit.cloud`. |
| `ORVIX_ENABLE_HSTS` | no | HSTS is sent by production builds; set `false` only for a non-HTTPS deployment |
| `NEXT_PUBLIC_SENTRY_DSN` | optional | **Build-time.** Sentry DSN for browser and web-server errors; the CSP allows its ingest host automatically. |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | no | e.g. `production` |

`NEXT_PUBLIC_API_URL` is no longer needed (the browser never calls the API directly).

**User-visible effects of this release (tell users):**
- **Everyone signs in once more.** Sessions moved from JavaScript cookies to HttpOnly cookies on the
  web origin, so old browser cookies are ignored. (Server-side refresh tokens stay valid; they are
  hashed in place by V36.)
- **Unverified accounts must verify their email** before using the app. The login page shows a
  "verify your email" message with a resend button.
- **Mentors are hidden until approved.** V37 sets every existing mentor profile to "pending
  review". Approve the real mentors right after deploying (§5.6).

## 2. External configuration

- **GitHub OAuth App:** set the *Authorization callback URL* to `https://<web-host>/github/callback`.
  It is used for both "Sign in with GitHub" and "Connect GitHub". The old API callback
  `/api/v1/github/oauth/callback` has been removed.
- **GitHub repository webhooks:** `https://<api-host>/api/v1/github/webhook`, content type JSON,
  secret = `GITHUB_WEBHOOK_SECRET`, events: Pull requests (and Pull request reviews if used).
- **Calendly (optional):** webhook subscription to `https://<api-host>/api/v1/integrations/scheduling/webhook`
  for `invitee.created` and `invitee.canceled`, with a signing key.
- **LiveKit Cloud (when Meet goes live):** webhook `https://<api-host>/api/v1/meet/livekit/webhook`.

## 3. Database preflight (read-only; run in the Neon SQL editor)

Take a Neon **branch** (or snapshot) first: Neon → Branches → Create branch from `main`, named
`pre-deploy-YYYYMMDD`. This is the rollback point.

Then, on production, read only:

```sql
-- 3.1 Where is the schema now?
SELECT version, description, success, installed_on
FROM flyway_schema_history ORDER BY installed_rank DESC LIMIT 10;

-- 3.2 Any failed migration? Must return 0 rows.
SELECT * FROM flyway_schema_history WHERE success = false;

-- 3.3 V32 deletes duplicates. Each query must return 0 rows, otherwise STOP (see 3.4).
SELECT user_id, experience_id, count(*) FROM submissions GROUP BY 1,2 HAVING count(*) > 1;
SELECT submission_id, count(*) FROM reviews GROUP BY 1 HAVING count(*) > 1;
SELECT user_id, count(*) FROM contributions GROUP BY 1 HAVING count(*) > 1;
SELECT user_id, scenario_id, count(*) FROM architecture_decisions GROUP BY 1,2 HAVING count(*) > 1;
SELECT work_repository_link_id, iteration_number, count(*) FROM engineering_reviews GROUP BY 1,2 HAVING count(*) > 1;

-- 3.4 V35 creates a unique index only if this returns 0 rows (otherwise it skips with a NOTICE).
SELECT github_user_id, count(*) FROM github_connections GROUP BY 1 HAVING count(*) > 1;

-- 3.6 V39 creates each unique index only if its table has no duplicates (else NOTICE, index skipped).
--     Rows returned here mean that index will be skipped; resolve them by hand later.
SELECT 'incidents', count(*) FROM (SELECT 1 FROM incidents GROUP BY user_id, scenario_id HAVING count(*) > 1) d
UNION ALL SELECT 'incident_postmortems', count(*) FROM (SELECT 1 FROM incident_postmortems GROUP BY incident_id HAVING count(*) > 1) d
UNION ALL SELECT 'outcome_reflections', count(*) FROM (SELECT 1 FROM outcome_reflections GROUP BY outcome_id HAVING count(*) > 1) d
UNION ALL SELECT 'mentor_sessions', count(*) FROM (SELECT 1 FROM mentor_sessions GROUP BY user_id, assignment_id, mode HAVING count(*) > 1) d
UNION ALL SELECT 'github_pull_requests.github_pr_id', count(*) FROM (SELECT 1 FROM github_pull_requests GROUP BY github_pr_id HAVING count(*) > 1) d
UNION ALL SELECT 'github_pull_requests.link', count(*) FROM (SELECT 1 FROM github_pull_requests GROUP BY work_repository_link_id HAVING count(*) > 1) d
UNION ALL SELECT 'github_repositories', count(*) FROM (SELECT 1 FROM github_repositories GROUP BY connection_id, full_name HAVING count(*) > 1) d;

-- 3.7 How many mentors will need approval after V37 (all of them start PENDING).
SELECT count(*) FROM mentor_profiles;

-- 3.5 V34 adds a NOT VALID check; this tells you whether old rows would violate it (informational).
SELECT count(*) FROM booked_mentor_sessions WHERE scheduled_end <= scheduled_start;
```

**3.4 — if any V32 query returns rows:** do not deploy as is. V32 keeps the *earliest* row in each
group and deletes the rest, with cascades: reviews, PRs, PR reviews and ADR alternatives/reviews.
The rows deleted could be the ones that matter (a reviewed submission, an approved PR). Either
reconcile the duplicates by hand on the branch first, or change V32 (before it has ever run on
production) to keep the most valuable row and copy the rest to archive tables.

## 4. Migration order

Flyway applies pending migrations automatically when the API starts, in version order, each in its
own transaction. Versions that may be pending, depending on 3.1:

| Version | Effect | Risk |
|---|---|---|
| V15–V31 | Feature schema (reviews, competency, company world, mentor, incidents, ADRs, outcomes, record, journey, identity, bookings, Meet) + seed data | Additive; seed inserts fail loudly if rows already exist |
| **V32** | Deletes duplicates (see 3.3), then adds unique indexes | **Data deletion** if duplicates exist |
| V33 | `meet_participant_states`: waiting / presence columns | Additive |
| V34 | `booked_mentor_sessions.version` + `CHECK … NOT VALID` | Additive |
| V35 | Unique `github_connections.github_user_id` (skipped if duplicates) | Never fails |
| V36 | `users.token_version`; refresh, verification and reset tokens **hashed in place** (SHA-256); `refresh_tokens.rotated_at` | Rewrites token columns. Open sessions keep working; an older build could no longer read them (see ROLLBACK) |
| V37 | `mentor_profiles.approval_status` (+ reviewer columns); **all existing profiles become PENDING** | Mentors disappear from discovery until approved (§5.6) |
| V38 | `work_repository_links.claimed_by` | Additive |
| V39 | Guarded unique indexes (see 3.6) | Never fails; skips an index if duplicates exist |

Safe order: 3 (preflight) → deploy API (migrations run) → check the logs for
`Successfully applied N migrations … now at version v35`. If a migration fails, the API does not
start and Postgres rolls that migration back. Go to ROLLBACK_RUNBOOK.md.

## 5. Deploy and verify

1. Deploy the API (Render). Watch the logs for:
   - `Production configuration validated.` (otherwise the log lists the missing or unsafe keys by name only);
   - `Successfully applied … migrations`;
   - `Orvix Meet is DISABLED` (expected until §6).
2. `curl https://<api-host>/actuator/health` → `{"status":"UP"}`.
3. Deploy the web app with `ORVIX_API_URL` and `ORVIX_BFF_SHARED_SECRET` (and `ORVIX_CSP_CONNECT_SRC` if Meet will be on).
4. Smoke test (use a fresh test account, then delete or label it):
   - [ ] Sign up → verification email arrives (real inbox) → link verifies.
   - [ ] Log in / log out; refresh after 15 min still works (silent refresh).
   - [ ] Forgot password → email → reset → old password rejected.
   - [ ] Sign in with GitHub (new account) and Connect GitHub (existing account) both return to `/github/callback` and complete.
   - [ ] Open a scenario, submit, see it under Today / In review.
   - [ ] As an ENGINEER: `/reviews` shows only "Feedback you received" (no peer queue).
   - [ ] Book a mentor with a chosen time → it appears under My sessions at that time.
   - [ ] Meet page shows "Live meetings are unavailable" while Meet is disabled.
   - [ ] CORS: the browser console shows no CORS errors on the production web origin.
   - [ ] `POST /api/v1/integrations/scheduling/webhook` without a signature returns 401 (or 503 if no key).
5. Integrations: make yourself an admin (§5.6), open `/admin/integrations`, run every live check,
   then run `scripts/smoke-prod.sh --web https://<site> --api https://<api-host> --live-checks --send-test-email`
   with `SMOKE_ADMIN_EMAIL`/`SMOKE_ADMIN_PASSWORD` set. It exits 0 when everything required is ready.
6. Rate limiting key: hit `/api/v1/auth/login` 11 times in a minute from one machine → 429; then
   from a second network → not limited. That confirms per-client keys (forwarded headers trusted).

### 5.6 Bootstrap an administrator and approve mentors

1. Promote one trusted account (Neon SQL editor):
   `UPDATE users SET role = 'ADMIN', token_version = token_version + 1 WHERE email = '<you>';`
   Log in again.
2. Open **Mentor and reviewer tools → Mentor approvals** (`/admin/mentors`). Review each pending
   profile and approve it, or reject it with a reason (ADR 0001).
3. Smoke test: an engineer sees the approved mentor under Mentors and can book.

### 5.7 Security smoke test (production)

- `curl -sI https://<web>/login` shows `Content-Security-Policy`, `Strict-Transport-Security`,
  `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Permissions-Policy`.
- After logging in, the browser's dev tools show `orvix_at` / `orvix_rt` as **HttpOnly; Secure**.
  `document.cookie` does not contain them.
- An unverified test account gets "Verify your email" at login.

## 6. Turning Orvix Meet on

1. Set the LiveKit variables and the LiveKit webhook (§2). Keep `ORVIX_MEET_ENABLED=false`, deploy.
2. Set `ORVIX_MEET_ENABLED=true`, redeploy. The log shows `Orvix Meet is ENABLED with the LiveKit provider`.
3. With two real accounts on two devices (one on a phone network), book a session and:
   - [ ] both see and hear each other; screen share works;
   - [ ] mentor mutes and then allows the engineer's mic; the engineer cannot unmute in between;
   - [ ] mentor locks; a rejoining engineer waits and is admitted;
   - [ ] mentor removes the engineer; the engineer cannot rejoin (also after a page reload);
   - [ ] mentor ends the meeting; the engineer is disconnected; the session shows Completed.
4. If any check fails: set `ORVIX_MEET_ENABLED=false` and redeploy (the rest of the app is unaffected).

## What has been verified, and where

| Area | Verified locally (real services) | Still needs production services |
|---|---|---|
| Migrations V1→V39 | Clean PostgreSQL 16 in every backend test; V36 in-place token hashing and V39 duplicate guard on disposable DBs | Read-only preflight on Neon (§3) |
| Signup, verification, reset | API + Mailpit (`auth_mail.py`, 22 checks) | Real SMTP delivery to real inboxes (provider and domain not configured) |
| Sessions, cookies, CSRF, headers | Production web build + API (`bff_auth.py`, 19 checks) | HTTPS: `Secure` cookie flag and HSTS on the real domain (§5.7) |
| Mentor approval | API tests + browser journey (`mentor_journey_ui.py`) | Approving the real mentors (§5.6) |
| Reviews policy | API tests incl. concurrency; engineer journey | — |
| Orvix Meet | Two Chrome browsers through a self-hosted LiveKit 1.13.7 (23 checks), failure handling (5), reconciler with webhooks disabled | LiveKit Cloud project, its webhook, real cameras, Safari/Firefox/mobile, NAT/TURN |
| Integration status, live checks, smoke test | API tests against Mailpit SMTP, real LiveKit, a GitHub token-endpoint stand-in and a Sentry ingest stand-in (scrubbing checked on what arrives); browser test `integrations_ui.py` (9 checks); `smoke-prod.sh` against the local stack | Each live check against the real provider, once the credentials exist |
| Error monitoring (Sentry) | Events from the API (logback + test event) and from the browser reached a local ingest stand-in, with tokens and emails redacted | A real Sentry project receiving them |
| GitHub OAuth | Mocked GitHub API in integration tests | The real OAuth App and callback URL |
| Calendly | Signed-webhook logic unit-tested | A real Calendly subscription |

## Known limitations at launch

- Real email delivery, GitHub OAuth and LiveKit Cloud have not been exercised with production
  credentials. The local equivalents (Mailpit, mocked GitHub API, self-hosted LiveKit) passed.
- See LAUNCH_READINESS.md for the open items and SECURITY_REVIEW.md for open findings.
