-- ============================================================
-- V41: Admin console (2026-10-22)
-- ------------------------------------------------------------
-- 1. Account suspension: a suspended user cannot sign in, refresh a session or use an access token.
--    Nothing is deleted; an administrator can reinstate the account.
-- 2. Audit log targets: who or what an action was done to (target_type + target_id) and a short,
--    human-readable description (details). Existing rows keep NULLs.
-- ============================================================

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS suspended_at     TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS suspended_reason VARCHAR(500);

ALTER TABLE audit_logs
    ADD COLUMN IF NOT EXISTS target_type VARCHAR(40),
    ADD COLUMN IF NOT EXISTS target_id   UUID,
    ADD COLUMN IF NOT EXISTS details     VARCHAR(1000);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_created ON audit_logs(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON audit_logs(target_type, target_id);
