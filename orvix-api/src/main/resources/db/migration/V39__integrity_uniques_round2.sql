-- ============================================================
-- V39: Uniqueness for one-per-key relationships (round 2, after V32)
-- ------------------------------------------------------------
-- The application already assumes these are unique (Optional finders / get-or-create). Without a
-- constraint, a concurrent double request creates a second row and the owner's page then fails
-- permanently (IncorrectResultSizeDataAccessException). With it, the loser gets a clean 409.
--
-- NON-DESTRUCTIVE and GUARDED: each unique index is created only if no duplicates exist. If a
-- database already has duplicates, that index is skipped with a NOTICE (the migration never fails
-- and never deletes rows). Resolve them by hand using the preflight query in
-- docs/engineering/DEPLOYMENT_RUNBOOK.md §3, then create the index in a follow-up migration.
--
-- Deliberately NOT unique: github_repositories.full_name (two collaborators may connect the same
-- repository), booked_mentor_sessions per mentor (overlap is checked in the service).
-- ============================================================

CREATE OR REPLACE FUNCTION pg_temp.orvix_unique_if_clean(idx text, tbl text, cols text) RETURNS void AS $$
DECLARE dupes bigint;
BEGIN
    EXECUTE format('SELECT count(*) FROM (SELECT 1 FROM %I GROUP BY %s HAVING count(*) > 1) d', tbl, cols) INTO dupes;
    IF dupes > 0 THEN
        RAISE NOTICE 'V39: % duplicate group(s) in %(%); unique index % NOT created.', dupes, tbl, cols, idx;
    ELSE
        EXECUTE format('CREATE UNIQUE INDEX IF NOT EXISTS %I ON %I (%s)', idx, tbl, cols);
    END IF;
END $$ LANGUAGE plpgsql;

SELECT pg_temp.orvix_unique_if_clean('uq_incidents_user_scenario',          'incidents',            'user_id, scenario_id');
SELECT pg_temp.orvix_unique_if_clean('uq_incident_postmortems_incident',    'incident_postmortems', 'incident_id');
SELECT pg_temp.orvix_unique_if_clean('uq_outcome_reflections_outcome',      'outcome_reflections',  'outcome_id');
SELECT pg_temp.orvix_unique_if_clean('uq_mentor_sessions_user_assign_mode', 'mentor_sessions',      'user_id, assignment_id, mode');
SELECT pg_temp.orvix_unique_if_clean('uq_github_prs_github_pr_id',          'github_pull_requests', 'github_pr_id');
SELECT pg_temp.orvix_unique_if_clean('uq_github_prs_link',                  'github_pull_requests', 'work_repository_link_id');
SELECT pg_temp.orvix_unique_if_clean('uq_github_repos_connection_name',     'github_repositories',  'connection_id, full_name');
