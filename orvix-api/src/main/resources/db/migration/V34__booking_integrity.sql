-- ============================================================
-- V34: Booking integrity
-- ------------------------------------------------------------
-- 1. Optimistic locking for booked_mentor_sessions. Host actions (lock, end) and token issuance
--    update the same row; without a version column the last writer silently overwrote the other
--    (e.g. a token request could undo a concurrent lock). Existing rows start at version 0.
-- 2. A session must end after it starts. Added NOT VALID so existing rows are not checked (and
--    the migration cannot fail on old data); every new or updated row is checked.
--
-- Mentor double-booking is prevented in BookedSessionService (row lock on the mentor + overlap
-- query) rather than with an exclusion constraint, which would need the btree_gist extension.
-- ============================================================

ALTER TABLE booked_mentor_sessions
    ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;

ALTER TABLE booked_mentor_sessions
    ADD CONSTRAINT ck_booked_mentor_sessions_time CHECK (scheduled_end > scheduled_start) NOT VALID;
