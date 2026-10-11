-- ============================================================
-- V26: Engineering Outcome Follow-ups & Decision Reversals
-- ============================================================

ALTER TABLE engineering_outcomes
    ADD COLUMN IF NOT EXISTS follow_up_note TEXT,
    ADD COLUMN IF NOT EXISTS follow_up_decision_id UUID REFERENCES architecture_decisions(id) ON DELETE SET NULL;
