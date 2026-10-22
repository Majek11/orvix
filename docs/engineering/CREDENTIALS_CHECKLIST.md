# Credentials checklist: plugging in production services

Every feature is built. What stays off until you add credentials is listed here, one service per
section. Each section says where the credential comes from, which variables to set, any setting
outside Orvix, and how to confirm it works.

**Where to confirm everything:** sign in as an administrator and open **Mentor and reviewer tools →
Integrations** (`/admin/integrations`). Each card shows **Working / Configured / Off / Needs fixing /
Failing**, the variables involved (names only, never values) and the exact URLs to paste into each
provider. **Run live check** calls the real service with the credentials. **Send test email to me**
mails only you. The deploy log prints the same summary at startup (`[Integrations] …` lines).

**The final check:**

```bash
SMOKE_ADMIN_EMAIL=<you> SMOKE_ADMIN_PASSWORD=<…> \
  scripts/smoke-prod.sh --web https://<site> --api https://<api-host> --live-checks --send-test-email
```

It is read-only apart from the one test email to you. It exits non-zero if anything required for
launch is not ready.

Where the variables go: the **API** runs on Render, with variables listed in `render.yaml`
(`sync: false` means Render asks for the value). The **web app** runs on Vercel or similar. Variables
marked *build-time* only take effect after the web app is **rebuilt**, not just restarted.

---

## 0. Generate the Orvix secrets (no account needed)

| API variable | Command | Also on the web app |
|---|---|---|
| `JWT_SECRET` | `openssl rand -base64 48` | — |
| `GITHUB_ENCRYPTION_KEY` | `openssl rand -base64 48` (**never change it later**: stored GitHub connections become unreadable) | — |
| `GITHUB_WEBHOOK_SECRET` | `openssl rand -hex 32` | — |
| `ORVIX_BFF_SHARED_SECRET` | `openssl rand -base64 48` | **yes, same value** |

**Confirm:** the API starts. Production refuses to start when any of these is missing, short or a
public development value. On the integrations page, *Signing and encryption keys* shows Configured.
*Web app ↔ API link* shows **Working** once you have loaded any page through the web app. If the two
values differ, it shows **Needs fixing**, with the time of the last rejected request.

## 1. Database: Neon (required)

- **Get:** Neon → project → Connection details (pooled host).
- **API:** `PGHOST`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`. SSL is enforced by the prod profile.
- **Before the first deploy:** run the read-only preflight in DEPLOYMENT_RUNBOOK §3.
- **Confirm:** *Database* → Run live check → **Working**, schema at **V39**, 0 pending migrations.

## 2. Email: any SMTP provider (required; signup needs it)

Email verification is mandatory, so **nobody can finish signing up without this**.

- **Get:** an SMTP provider, e.g. Resend, Postmark, Brevo or SES (several have free tiers). Verify your
  sending domain with them, adding the SPF/DKIM DNS records they give you.
- **API:** `SPRING_MAIL_HOST`, `SPRING_MAIL_PORT` (587), `SPRING_MAIL_USERNAME`,
  `SPRING_MAIL_PASSWORD`, `APP_MAIL_FROM` (e.g. `Orvix <no-reply@yourdomain>`, on the verified domain).
  For Resend: host `smtp.resend.com`, user `resend`, password = API key.
- **Confirm:** *Email* → Run live check → **Working** (SMTP login accepted; nothing sent). Then **Send
  test email to me** and check it lands in the **inbox, not spam**. If it lands in spam, the domain's
  SPF/DKIM records are incomplete.

## 3. GitHub: OAuth App and webhook (required)

- **Get:** GitHub → Settings → Developer settings → OAuth Apps → New.
  - **Authorization callback URL:** copy *callbackUrl* from the GitHub card (`https://<site>/github/callback`).
    One URL serves both "Sign in with GitHub" and "Connect GitHub".
- **API:** `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `APP_FRONTEND_URL` (`https://<site>`, no trailing slash),
  `CORS_ALLOWED_ORIGINS` (`https://<site>`, plus the www origin if used).
- **Webhook:** on each repository or organisation, Payload URL = *webhookUrl* from the *GitHub webhook*
  card, content type JSON, secret = `GITHUB_WEBHOOK_SECRET`, events: Pull requests.
- **Confirm:**
  - *GitHub sign-in* → Run live check. The check sends GitHub a deliberately invalid code.
    - **Working:** GitHub accepted the client ID and secret.
    - **Failing**, "GitHub does not know this client ID": wrong `GITHUB_CLIENT_ID`.
    - **Failing**, `incorrect_client_credentials`: wrong secret.
  - The callback URL is not covered by the check. Sign in with GitHub once to prove it.
  - *GitHub webhook* turns **Working** after the first signed delivery. GitHub sends a "ping" as soon as
    the webhook is created, and "Redeliver" repeats it. **Needs fixing** means deliveries are arriving
    with a different secret.

## 4. Web app link (required)

- **Web app:** `ORVIX_API_URL` = `https://<api-host>/api/v1`; `ORVIX_BFF_SHARED_SECRET` (step 0).
  Leave `ORVIX_ENABLE_HSTS` unset.
- **Confirm:** the *Web app* section of the integrations page shows *Web server → API* **Working**,
  *Web proxy shared secret* Configured, and *HTTPS-only (HSTS)* Configured. The smoke test checks the
  security headers and cookie flags.

## 5. Error monitoring: Sentry (optional, strongly recommended)

Without it, production errors are only in the hosts' logs.

- **Get:** sentry.io (free developer plan) → create a project → Settings → Client Keys → DSN. One
  project for both sides is fine; two (API, web) is tidier.
- **API:** `SENTRY_DSN`; optionally `SENTRY_ENVIRONMENT` (default `production`).
- **Web app:** `NEXT_PUBLIC_SENTRY_DSN` (**build-time**: rebuild). The CSP then allows the DSN's
  ingest host automatically.
- **What is sent:** errors only. No performance tracing, request bodies, cookies or headers. Tokens in
  URLs or messages and email addresses are replaced by `[redacted]`/`[email]` before sending
  (`SentryScrubber`, `src/lib/monitoring/scrub.ts`), and these redactions are tested. Sentry is listed
  on the privacy page.
- **Confirm:** *Error monitoring* → Run live check, and *Web error monitoring* → Send test event. Both
  events must appear in Sentry within a minute. The page cannot see Sentry's side, so it says
  "Configured", not "Working".

## 6. Orvix Meet: LiveKit Cloud (optional at launch)

Until then, sessions can be booked and the meeting page says live meetings are unavailable.

- **Get:** cloud.livekit.io → project → Settings → Keys (API key and secret), and the project URL
  `wss://<project>.livekit.cloud`.
- **API:** `ORVIX_MEET_SERVER_URL`, `ORVIX_MEET_API_KEY`, `ORVIX_MEET_API_SECRET`, then
  **`ORVIX_MEET_PROVIDER=livekit`** and **`ORVIX_MEET_ENABLED=true`**. `render.yaml` ships with
  `none`/`false`. Switching the provider to `livekit` without the keys stops the API from starting.
- **Web app:** `ORVIX_CSP_CONNECT_SRC="wss://<project>.livekit.cloud https://<project>.livekit.cloud"`
  (**build-time**). The default already allows `*.livekit.cloud`.
- **LiveKit webhook:** project → Settings → Webhooks → URL = *webhookUrl* from the *Orvix Meet* card.
  It is signed with the same API key, so there is no extra secret.
- **Confirm:**
  - *Orvix Meet* → Run live check → **Working** (LiveKit accepted the key and secret).
  - *Browser access to the meeting server* → Configured. "Needs fixing" means this build's CSP would
    block the room; the card gives the exact value to rebuild with.
  - After the first real meeting, the Meet card reports webhooks arriving.
  - Then do the two-device checklist in DEPLOYMENT_RUNBOOK §6.

## 7. Calendly webhook (optional)

Booking works through Orvix without it. With it, Calendly's own booking events (reschedules,
cancellations) are received.

- **Get:** Calendly API v2 → webhook subscription to *webhookUrl* from the *Calendly webhook* card
  (`invitee.created`, `invitee.canceled`), with a signing key.
- **API:** `CALENDLY_WEBHOOK_SIGNING_KEY`.
- **Confirm:** the card turns **Working** after the first signed delivery.

## 8. AI mentor: Anthropic Claude (optional at launch)

Until then, the mentor panels say the AI mentor isn't switched on yet. Nothing scripted is shown in
production: the API refuses to start with `ORVIX_MENTOR_PROVIDER=mock`.

- **Get:** console.anthropic.com → API keys → create a key. Set a monthly spend limit there too.
- **API:** `ANTHROPIC_API_KEY`, then **`ORVIX_MENTOR_PROVIDER=claude`**. `render.yaml` ships with
  `none`. Switching to `claude` without the key stops the API from starting.
- **Optional:** `ORVIX_MENTOR_MONTHLY_LIMIT` (replies per engineer per calendar month, default 150;
  0 = unlimited), `ORVIX_MENTOR_MODEL` (default `claude-sonnet-5-5`), `ORVIX_MENTOR_EFFORT`
  (`low`/`medium`/`high`, default `medium`).
- **Cost:** every reply is recorded in `mentor_usage` with its tokens and cost. Instructions, session
  context and the conversation so far are prompt-cached, so follow-up turns mostly pay cache-read prices.
- **Confirm:**
  - *AI mentor (Claude)* → Run live check → **Working** (Anthropic accepted the key and knows the model;
    no tokens are used).
  - Then ask the mentor one question in the workspace. To test from a machine:
    `ANTHROPIC_API_KEY=... ./mvnw test -Dtest=ClaudeMentorProviderLiveTest` (two real calls, under a cent).

## 9. Payments: Paystack (optional at launch)

Until then nobody can subscribe and nothing is restricted. Prices: Pro is ₦10,000 / $10 a month; Free
gets one company and 30 AI mentor replies a month, Pro every company and 300.

- **Get:** a Paystack business account (verification can take days, so start early; USD needs it
  approved separately). Dashboard -> Settings -> API Keys & Webhooks: the **secret key**.
- **Plans:** Dashboard -> Payments -> Plans -> create **Orvix Pro (NGN)**, monthly, ₦10,000, and
  **Orvix Pro (USD)**, monthly, $10. Copy each plan code (`PLN_...`).
- **API:** `PAYSTACK_SECRET_KEY`, `PAYSTACK_PLAN_PRO_NGN`, `PAYSTACK_PLAN_PRO_USD` (either may be left
  out to sell in one currency), then **`ORVIX_BILLING_PROVIDER=paystack`**. If the plan prices differ
  from the defaults, also set `ORVIX_PRO_PRICE_NGN_MINOR` / `ORVIX_PRO_PRICE_USD_MINOR` (kobo/cents),
  so the price engineers see matches what Paystack charges.
- **Webhook:** Paystack -> Settings -> API Keys & Webhooks -> Webhook URL = *webhookUrl* from the
  *Payments (Paystack)* card. Renewals, failed payments and cancellations arrive only this way.
- **Paid plans start:** the Terms promise notice before paid plans. Choose a date (e.g. 30 days out),
  set `ORVIX_PAID_PLANS_START` (ISO-8601, e.g. `2026-12-01T00:00:00+01:00`) and announce it. Until that
  date everyone keeps full access and the app shows a banner with the date; from it, Free limits apply.
- **Confirm:**
  - *Payments (Paystack)* -> Run live check -> **Working** (Paystack accepted the key).
  - With a **test** key first: subscribe on /billing with a Paystack test card, return to Orvix, see
    "You're on Pro"; the card then reports webhooks arriving. Switch to the live key afterwards.
  - Admins can grant Pro without payment from a user's page (audited), e.g. for scholarships.
- **Paid mentor sessions** use the same secret key (no plans needed). A mentor sets a price in the
  Mentor hub and adds a Nigerian bank account (verified with the bank; Orvix keeps only the last four
  digits). Engineers pay through Paystack; the mentor's 80% settles to their bank as a Paystack
  subaccount, and Orvix's 20% is a flat `transaction_charge` on each payment
  (`ORVIX_SESSION_COMMISSION_PERCENT` to change it). Sessions are priced in naira.
  - An unpaid booking holds the time for 30 minutes, then is released.
  - A cancelled paid session (admin, or Calendly cancellation by either side) is refunded in full.
    A failed refund shows as "refund failed" on the admin Sessions page: refund it in Paystack.
  - **Check once in test mode:** pay for a session, then in Paystack -> Transactions open it and confirm
    the split (subaccount gets 80%). Subaccounts are created with `percentage_charge: 0` because every
    charge carries an explicit `transaction_charge`; Paystack's docs disagree on which side
    `percentage_charge` describes, so this is worth one look before going live.

---

## Month-end order of work

1. Step 0 secrets + Neon preflight (§1) → set the API variables → deploy the API. Watch for
   `Production configuration validated.` and the `[Integrations]` lines.
2. Set the web app variables (§4, §5) → build and deploy the web app.
3. Make yourself an admin (DEPLOYMENT_RUNBOOK §5.6) → `/admin/integrations` → run every live check.
4. Configure the GitHub OAuth App callback and webhook, and the LiveKit webhook, using the URLs
   shown on the cards.
5. `scripts/smoke-prod.sh … --live-checks --send-test-email` → exit 0.
6. The human checks in DEPLOYMENT_RUNBOOK §5–6 (real signup email, GitHub sign-in, two-device Meet).
