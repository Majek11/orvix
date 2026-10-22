-- ============================================================
-- V36: Authentication token hardening
-- ------------------------------------------------------------
-- 1. users.token_version: embedded in every access token ("tv" claim) and checked on every request.
--    Bumping it (password reset, role change) immediately invalidates all access tokens issued before.
-- 2. Refresh, email-verification and password-reset tokens are now stored as SHA-256 hex digests.
--    Existing rows are hashed IN PLACE, so tokens already held by users (open sessions, unexpired
--    links) keep working: the application hashes the presented token and compares digests.
--    sha256() is built into PostgreSQL 11+.
-- 3. refresh_tokens.rotated_at: when a refresh token was exchanged. Presenting a rotated token again
--    (outside a short grace window for concurrent tabs) is treated as theft and revokes the family.
--
-- Not destructive: no rows are deleted. Rollback of the code (not the data) is safe for (1) and (3);
-- for (2), an older build would no longer find hashed tokens and users would simply log in again.
-- ============================================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;

UPDATE refresh_tokens
   SET token = encode(sha256(convert_to(token, 'UTF8')), 'hex')
 WHERE token !~ '^[0-9a-f]{64}$';

UPDATE email_verification_tokens
   SET token = encode(sha256(convert_to(token, 'UTF8')), 'hex')
 WHERE token !~ '^[0-9a-f]{64}$';

UPDATE password_reset_tokens
   SET token = encode(sha256(convert_to(token, 'UTF8')), 'hex')
 WHERE token !~ '^[0-9a-f]{64}$';

ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS rotated_at TIMESTAMP;
