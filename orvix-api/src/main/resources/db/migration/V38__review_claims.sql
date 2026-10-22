-- ============================================================
-- V38: Record who claimed a piece of work for review
-- ------------------------------------------------------------
-- Claiming moved work to UNDER_REVIEW but did not record the reviewer, so any other reviewer could
-- submit a review on work someone else was reviewing. claimed_by is set on claim; only that
-- reviewer (or an administrator) may then submit. Additive and nullable: existing rows are untouched.
-- ============================================================

ALTER TABLE work_repository_links
    ADD COLUMN IF NOT EXISTS claimed_by UUID REFERENCES users(id) ON DELETE SET NULL;
