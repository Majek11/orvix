-- ============================================================
-- V37: Curated mentors (product decision, 2026-10-18)
-- ------------------------------------------------------------
-- A mentor profile is publicly discoverable and bookable only once an administrator has approved
-- it. States: PENDING (default), APPROVED, REJECTED, SUSPENDED.
--
-- Existing profiles: ALL start as PENDING. Nothing is auto-approved, because before this migration
-- any account could publish itself. An administrator reviews and approves the real mentors after
-- deployment (docs/engineering/decisions/0001-mentor-approval.md). Existing booked sessions are
-- not touched: they keep working; only new discovery and new bookings require approval.
-- ============================================================

ALTER TABLE mentor_profiles
    ADD COLUMN IF NOT EXISTS approval_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    ADD COLUMN IF NOT EXISTS reviewed_by     UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS reviewed_at     TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS review_note     VARCHAR(500);

ALTER TABLE mentor_profiles
    ADD CONSTRAINT ck_mentor_profiles_approval_status
        CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'));

CREATE INDEX IF NOT EXISTS idx_mentor_profiles_discovery ON mentor_profiles(approval_status, is_published);
