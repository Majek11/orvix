-- ============================================================
-- V31: Server-authoritative Orvix Meet governance state
-- ------------------------------------------------------------
-- The audit (F8) found that host controls (mute/camera/remove/lock/end) were
-- effectively client/realtime-enforced. This migration adds the persisted,
-- server-authoritative state that token issuance and host endpoints read/write,
-- so a removed or restricted participant cannot obtain (or re-obtain) a valid
-- meeting token, and lock/unlock cannot be faked by a client.
-- ============================================================

ALTER TABLE booked_mentor_sessions
    ADD COLUMN IF NOT EXISTS meet_locked BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS meet_participant_states (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id       UUID NOT NULL REFERENCES booked_mentor_sessions(id) ON DELETE CASCADE,
    user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    admitted         BOOLEAN NOT NULL DEFAULT FALSE,
    removed          BOOLEAN NOT NULL DEFAULT FALSE,
    muted            BOOLEAN NOT NULL DEFAULT FALSE,
    camera_disabled  BOOLEAN NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_meet_participant_state UNIQUE (session_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_meet_participant_states_session ON meet_participant_states(session_id);
CREATE INDEX IF NOT EXISTS idx_meet_participant_states_user ON meet_participant_states(user_id);
