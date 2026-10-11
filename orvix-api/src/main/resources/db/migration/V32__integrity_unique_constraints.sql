-- ============================================================
-- V32: Database-level uniqueness backstops (audit F9)
-- ------------------------------------------------------------
-- The audit found several logical one-to-one / one-per relationships enforced only by
-- check-then-insert application code, which races under concurrency and — worse — a duplicate
-- row then permanently 500s the owner's own pages (the repositories use Optional finders).
--
-- Each block first RECONCILES any pre-existing duplicates by keeping the earliest row
-- (lowest created_at, ties broken by id) and deleting the later ones, then adds a UNIQUE index.
-- Using CREATE UNIQUE INDEX IF NOT EXISTS makes the migration deterministic and safe on both a
-- clean database and the current one. On a clean database the DELETEs are no-ops.
-- ============================================================

-- submissions: one reflection per (user, experience)
DELETE FROM submissions s
USING submissions dup
WHERE s.user_id = dup.user_id
  AND s.experience_id = dup.experience_id
  AND (s.created_at, s.id) > (dup.created_at, dup.id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_submissions_user_experience
    ON submissions(user_id, experience_id);

-- reviews: current product rule is one review per submission
DELETE FROM reviews r
USING reviews dup
WHERE r.submission_id = dup.submission_id
  AND (r.created_at, r.id) > (dup.created_at, dup.id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_reviews_submission
    ON reviews(submission_id);

-- contributions: one contribution per user (ContributionRepository.findByUserId is Optional)
DELETE FROM contributions c
USING contributions dup
WHERE c.user_id = dup.user_id
  AND (c.created_at, c.id) > (dup.created_at, dup.id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_contributions_user
    ON contributions(user_id);

-- architecture_decisions: one ADR per (user, scenario) (repository finder is Optional)
DELETE FROM architecture_decisions a
USING architecture_decisions dup
WHERE a.user_id = dup.user_id
  AND a.scenario_id = dup.scenario_id
  AND (a.submitted_at, a.id) > (dup.submitted_at, dup.id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_architecture_decisions_user_scenario
    ON architecture_decisions(user_id, scenario_id);

-- engineering_reviews: iteration number must be unique per work link
DELETE FROM engineering_reviews e
USING engineering_reviews dup
WHERE e.work_repository_link_id = dup.work_repository_link_id
  AND e.iteration_number = dup.iteration_number
  AND (COALESCE(e.created_at, TIMESTAMPTZ 'epoch'), e.id) > (COALESCE(dup.created_at, TIMESTAMPTZ 'epoch'), dup.id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_engineering_reviews_link_iteration
    ON engineering_reviews(work_repository_link_id, iteration_number);
