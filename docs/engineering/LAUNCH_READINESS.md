# Launch readiness — release candidate (2026-10-18)

**Verdict: release candidate, not yet a GO.** All four product decisions are implemented and
enforced server-side. The open security items from the first sprint are closed or explicitly
accepted, and the full local verification passes. What remains needs **you or production
services**: the database preflight, credentials, approving the first mentors, and smoke tests on
the real domain. Nothing has been committed or deployed.

## Gates

| Gate | Status | Evidence / what is missing |
|---|---|---|
| Backend tests | ✅ | 258 tests, 0 failures, 0 errors, 0 skipped (JUnit + Testcontainers PostgreSQL 16 + real LiveKit 1.13.7) |
| Frontend | ✅ | TypeScript ✓, lint **0 problems** (was 30 at the first baseline), production build ✓, `npm audit --omit=dev` 0 vulnerabilities |
| End-to-end on the local stack | ✅ | `scripts/verify.sh e2e`: 8/8 stages (details below) |
| Product decisions | ✅ | Curated mentors (ADR 0001), email verification required, reviewer-only reviews, deletion deferred (ADR 0002) |
| Open P0/P1 security findings in code | ✅ | None. See SECURITY_REVIEW.md "Security closure sprint" |
| Migrations V1→V39 on a clean database | ✅ | Every backend test; V36 (in-place token hashing) and V39 (guarded uniques) also tested on disposable databases with seeded data |
| **Production DB preflight** | ❌ **you** | DEPLOYMENT_RUNBOOK §3 (read-only). V32 deletes duplicates if any exist; V39 skips indexes on duplicates |
| **Credentials / external services** | ❌ **you** | SMTP + verified domain; GitHub OAuth App callback `<web>/github/callback`; `ORVIX_BFF_SHARED_SECRET` on API **and** web; LiveKit Cloud keys + webhook (when Meet goes on); Calendly signing key (optional) |
| **Approve the first mentors** | ❌ **you, after deploy** | All existing mentor profiles start PENDING (§5.6 of the runbook) |
| Real-service verification | ⚠️ | Not exercised: real email delivery, LiveKit Cloud, real GitHub OAuth, real cameras and other browsers, HTTPS cookie and HSTS behaviour (DEPLOYMENT_RUNBOOK §5–6) |
| Credentials are plug-and-play | ✅ | Every integration reports on `/admin/integrations` (configured / off / needs fixing / failing, with live checks), at startup in the log, and through `scripts/smoke-prod.sh`. One checklist: [CREDENTIALS_CHECKLIST.md](CREDENTIALS_CHECKLIST.md). `render.yaml` no longer breaks the first deploy (Meet provider defaulted to `none`). |
| Error monitoring | ✅ built, off | Sentry for the API and web app; on as soon as `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` are set. Scrubbing tested on what arrives. |
| Work committed | ❌ **you** | Everything is uncommitted in the working tree, as requested |

## Test record (2026-10-18, second session; local machine)

| Suite | Result | Real or mocked |
|---|---|---|
| Backend, all | 258 / 258 | Real PostgreSQL 16 and LiveKit server in containers; GitHub API **mocked**; no SMTP (raw tokens taken from services) |
| `bff_auth.py` | 19 / 19 | Real: production web build + API. Cookie flags, CSRF, refresh, logout, headers |
| `engineer_journey.py` | 23 / 23 | Real API + Mailpit (captured, not delivered) |
| `auth_mail.py` | 22 / 22 | Real API + Mailpit |
| `mentor_context.py` | 8 / 8 | Real API |
| `mentor_journey_ui.py` | 7 / 7 | Two real Chrome browsers + production build |
| `meet_two_clients.py` | 23 / 23 in the final run | Real LiveKit SFU, Chrome's **synthetic** camera and microphone. Of 9 runs after the lock-race fix, one failed the allow-microphone check (product, now mitigated) and one failed on the test's own timing (test fixed). |
| `meet_failures.py` | 5 / 5 | Real LiveKit; the server stopped and restarted during the test |
| `meet_reconcile_without_webhooks.py` | stale-token participant evicted after 4.8 s | Real LiveKit with webhooks **disabled** |

The one failing two-browser run: LiveKit acknowledged an "allow microphone" update about 1.7 s
after a mute without applying it. The adapter now reads permissions back, retries once, and
otherwise tells the host it was not applied live. The next four runs passed. That is mitigated,
but not proven impossible.

## Decisions made during implementation (for your review)

- **A password reset marks the email verified.** The reset link was delivered to that address,
  which proves control of it.
- **GitHub sign-in** grants access only with a GitHub-**verified** primary email, and never links
  to an unverified Orvix account.
- **Admins may approve their own mentor profile.** They hold the authority; every approval is
  audited. Mentors cannot.
- **Re-approval:** a change to the headline, company, role, years of experience or scheduling link
  sends an approved profile back to review. Bio and topics don't.
- **Static CSP with `'unsafe-inline'` scripts** instead of nonces, which would make every page
  dynamic. Accepted because the tokens are HttpOnly (SECURITY_REVIEW.md).
- **Everyone signs in once more after deployment** (new HttpOnly session cookies).

## Known limitations

- Meet's stale-token protection relies on the API: webhooks (about 1 s) and the reconciler (default
  60 s). LiveKit's own token revocation did not block a stale token in local tests.
- Password-reset requests still send mail synchronously, so timing differs slightly for unknown
  emails (P3).
- No account deletion (ADR 0002). There is no admin UI beyond mentor approvals; role changes use
  the admin API or SQL.
- The AI mentor is scripted ("Guided hints"), unchanged.
