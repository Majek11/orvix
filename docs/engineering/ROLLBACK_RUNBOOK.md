# Rollback runbook

What to do if a deployment goes wrong. The guiding rule: **roll back the code first; touch the
database only if the data is wrong**, and then only from the pre-deploy Neon branch.

## Decide

| Symptom | Action |
|---|---|
| API doesn't start: `Refusing to start with insecure production configuration` | Fix the named environment variable(s); redeploy. No rollback needed. |
| API doesn't start: a Flyway migration failed | Postgres rolled back *that* migration. Go to **B**. |
| API runs, but a feature is broken | **A** (code rollback). Migrations V33–V35 are additive, so the previous code still runs against them. |
| Meet misbehaves | Set `ORVIX_MEET_ENABLED=false`, redeploy. No other rollback needed. |
| Calendly webhook misbehaves | Unset `CALENDLY_WEBHOOK_SIGNING_KEY` (webhook disabled), redeploy. |
| Data was deleted or corrupted (e.g. V32 removed rows you needed) | **C** |

## A. Roll back the code

1. Render → service → Deploys → pick the previous successful deploy → **Rollback**. For the web
   app, promote the previous deployment the same way.
2. Check: `/actuator/health` is UP; log in works.
3. About the schema: the previous code validates the schema with `ddl-auto=validate`, which only
   checks that the columns it needs exist. New columns (V33 `waiting_since`/`connected`…, V34
   `version`) are ignored by older code. V34's `version` column has a default, so inserts by old
   code still work.

### Rolling back across V36–V39 (this release)

Code rollback is safe for the schema (all changes are additive), but note the effects:

| Migration | Effect of running the previous build |
|---|---|
| V36 (hashed tokens) | The previous build looks tokens up in plaintext and no longer finds them. **Everyone is logged out**, and pending verification or reset links stop working (users request new ones). There is no data loss. Do **not** try to "un-hash": the raw tokens are gone by design. |
| V36 (`token_version`) | Ignored by the old build, which means revocation-on-reset is not enforced while rolled back. |
| V37 (mentor approval) | The old build ignores `approval_status`: **every published mentor becomes bookable again**, including unapproved ones. If that is unacceptable, unpublish unapproved mentors while rolled back: `UPDATE mentor_profiles SET is_published = false WHERE approval_status <> 'APPROVED';` (reversible; note which rows you changed). |
| V38, V39 | Ignored by the old build; unique indexes keep protecting data. |
| Web app only | The previous web app calls the API directly with tokens in JavaScript cookies. Verified users can sign in again; the new API still accepts Bearer tokens (CORS allows the web origin). But it loses the HttpOnly protection and has no screens for "verify your email" (login just fails for unverified accounts) or mentor approval. Prefer rolling back **both** together; web-only is acceptable as a short emergency measure. |

## B. A migration failed

1. Read the error in the deploy log (the migration version and SQL error).
2. In Neon, read `SELECT * FROM flyway_schema_history ORDER BY installed_rank DESC LIMIT 5;`.
   Flyway records a failed row on databases without transactional DDL. On PostgreSQL the failed
   migration is rolled back, and normally nothing is recorded.
3. Do **not** enable any "repair on migrate" option. If a failed row exists, fix the cause first
   (data or migration), then remove that single failed row deliberately:
   `DELETE FROM flyway_schema_history WHERE success = false AND version = '<v>';`. This runs on
   production only after checking it on a Neon branch.
4. Redeploy the fixed build.

## C. Restore data

1. Neon → Branches → the `pre-deploy-YYYYMMDD` branch made in DEPLOYMENT_RUNBOOK §3.
2. Prefer **copying the specific rows back** from the branch (connect to the branch and
   `COPY`/`INSERT … SELECT` the affected rows) over restoring the whole database, which would also
   lose everything written after the deploy.
3. A full restore (Neon "Reset from parent / restore to point in time") is the last resort. Agree
   the cut-off time first and announce it to users.

## After any rollback

- Write down what happened, the time window, and which users were affected.
- Add a test that would have caught it before redeploying.
