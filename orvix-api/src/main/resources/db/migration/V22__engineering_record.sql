-- ============================================================
-- V22: Engineering Record — Featured Evidence Curation
-- ============================================================

-- Engineers can curate key evidence items to showcase in their record.
-- References competency_evidence by ID only; no data duplication.
CREATE TABLE featured_evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    evidence_id UUID NOT NULL REFERENCES competency_evidence(id) ON DELETE CASCADE,
    note TEXT,                                  -- Optional personal annotation
    featured_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, evidence_id)
);
