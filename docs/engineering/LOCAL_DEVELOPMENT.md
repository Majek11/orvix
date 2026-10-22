# Local development

Everything here runs on your machine against **local, disposable services**. It does not need
production credentials, and nothing points at the production database.

## Prerequisites

- Java 21+ (the build targets 21; JDK 25 also works)
- Node 20+ and npm
- Docker (Compose v2). Docker also runs the Testcontainers tests.
- Optional: Python 3 + Playwright and Chrome, for the two-browser Meet test

## 1. Start the services

```bash
cd orvix-api
docker compose up -d          # PostgreSQL 16, LiveKit server 1.13.7, Mailpit
```

| Service | Address | Notes |
|---|---|---|
| PostgreSQL | `localhost:5432`, db/user `orvix`, password `orvixpassword` | Data persists in the `orvix-pgdata` volume |
| LiveKit | `ws://localhost:7880` (+ 7881/tcp, 50000–50100/udp) | Real SFU. Config `orvix-api/dev/livekit.yaml`. Webhooks go to `host.docker.internal:8080`. |
| Mailpit | SMTP `localhost:1025`, UI http://localhost:8025 | Catches all mail. **Nothing is delivered** to real inboxes. |

The ports are configurable (`ORVIX_DB_PORT`, `ORVIX_SMTP_PORT`, `ORVIX_MAILPIT_UI_PORT`,
`ORVIX_LIVEKIT_PORT`). That lets you run a second throwaway copy:
`COMPOSE_PROJECT_NAME=orvix-verify ORVIX_DB_PORT=55432 docker compose -p orvix-verify up -d`.

On SELinux hosts (Fedora/RHEL) the LiveKit config mount uses `:z`, which is already set.

## 2. Run the API

```bash
cp orvix-api/.env.example orvix-api/.env.local     # git-ignored; edit if needed
set -a; source orvix-api/.env.local; set +a
cd orvix-api && ./mvnw spring-boot:run
```

- Flyway applies all migrations to the local database on start.
- Health: http://localhost:8080/actuator/health.
- The log should include `[Meet] LiveKit provider configured`.

`orvix-api/run-dev.sh` is different. It loads the repository-root `.env`, which points at the
**Neon (remote) database**. Use the steps above for isolated local work.

### Without a media provider

Set `ORVIX_MEET_PROVIDER=none` (or leave it unset). The Meet page then shows **"Live meetings are
unavailable"** and the API issues no tokens. Nothing pretends a call is happening.

## 3. Run the web app

```bash
cp orvix-web/.env.example orvix-web/.env.local      # ORVIX_API_URL + ORVIX_BFF_SHARED_SECRET (same as the API)
cd orvix-web && npm ci && npm run dev               # http://localhost:3000
```

The browser talks only to the web app. Calls go through the same-origin proxy `/api/backend/*`,
which keeps the session in **HttpOnly** cookies (`orvix_at`, `orvix_rt`) and forwards to the API.
You will not see tokens in `document.cookie`; that is intended.

To test the production build locally (the real CSP, without `unsafe-eval`):

```bash
cd orvix-web
ORVIX_CSP_CONNECT_SRC="ws://localhost:7880 http://localhost:7880" ORVIX_ENABLE_HSTS=false npm run build
npm start                                            # reads ORVIX_API_URL / ORVIX_BFF_SHARED_SECRET from .env.local
```

`next dev` may rewrite `orvix-web/AGENTS.md` (a Next.js-managed block). Review it before committing.

## 4. Try the main journeys

1. **Sign up** at http://localhost:3000/signup. You get **no session until you verify**: open the
   verification email in Mailpit (http://localhost:8025), click the link, then log in. Logging in
   before that shows "Verify your email" with a resend button.
2. **Make yourself an administrator** (local database only):
   `scripts/dev/make-admin.sh you@example.com`. The script refuses anything but a local
   `orvix…-db` container. Log in again afterwards. Admins and reviewers can use the review queue.
3. **Become a mentor** with a second account: **Mentor and reviewer tools → Mentor hub**
   (`/mentor/scheduling`). Fill in the profile, publish it and connect a scheduling URL (any https
   URL). It shows **Pending review** and engineers cannot see it.
4. **Approve the mentor** as the admin: **Mentor and reviewer tools → Mentor approvals**
   (`/admin/mentors`).
5. **Book a session:** as an engineer, open **Mentors → mentor → Book**, enter the time and confirm.
   The Calendly webhook is disabled locally unless `CALENDLY_WEBHOOK_SIGNING_KEY` is set.
6. **Meet:** **My sessions → Join** in two browsers (a normal window and a private one), one per
   account.

All of this can be scripted through the real flows (Mailpit links, the local admin script, the
admin API):

```bash
MAILPIT_URL=http://localhost:8025 python3 scripts/e2e/seed.py > /tmp/orvix-seed.json
```

## 5. Verify

```bash
scripts/verify.sh            # backend + frontend + e2e (e2e is reported as SKIPPED if the stack isn't up)
scripts/verify.sh backend    # JUnit + Testcontainers (throwaway PostgreSQL and LiveKit; never your databases)
scripts/verify.sh frontend   # TypeScript, lint (zero warnings), production build, npm audit
scripts/verify.sh e2e        # browser/API journeys against the running local stack
```

For the e2e stage, start the API with `ORVIX_RATE_LIMIT_AUTH_PER_MINUTE=500`: the scripts sign up
and log in many accounts from one IP, and the default limit is 10 per minute. The individual
scripts live in `scripts/e2e/` (each documents its usage), including
`meet_reconcile_without_webhooks.py`, which needs a LiveKit server started **without** webhooks.

## Stopping and cleaning up

```bash
cd orvix-api
docker compose down               # keep data
docker compose down -v            # also delete the local database volume (local data only)
```
