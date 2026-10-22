-- ============================================================
-- V35: One GitHub account per Orvix account
-- ------------------------------------------------------------
-- github_connections.github_user_id identifies the GitHub account. Two Orvix users linked to the
-- same GitHub account would share webhook-driven work state and let one read the other's repos.
-- The application now refuses such links (GitHubOAuthService); this index is the database backstop.
--
-- Guarded: if a database already contains duplicates, the index is NOT created and a notice is
-- raised instead, so the migration never fails or deletes data. Resolve duplicates by hand
-- (see docs/engineering/DEPLOYMENT_RUNBOOK.md, preflight query) and add the index afterwards.
-- ============================================================

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM github_connections
        GROUP BY github_user_id HAVING COUNT(*) > 1
    ) THEN
        RAISE NOTICE 'V35: duplicate github_user_id values exist; uq_github_connections_github_user_id not created.';
    ELSE
        CREATE UNIQUE INDEX IF NOT EXISTS uq_github_connections_github_user_id
            ON github_connections (github_user_id);
    END IF;
END $$;
