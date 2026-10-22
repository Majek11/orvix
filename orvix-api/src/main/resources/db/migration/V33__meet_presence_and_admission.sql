-- ============================================================
-- V33: Orvix Meet presence and lobby admission
-- ------------------------------------------------------------
-- Purely additive: new nullable/defaulted columns on meet_participant_states.
--
--  waiting_since   set when an engineer asks to join a locked meeting and has not been
--                  admitted; the host's participant list shows them as "waiting" while it is
--                  recent. Cleared on admit / remove.
--  connected       whether the media provider last reported the participant in the room
--                  (driven by LiveKit participant_joined / participant_left webhooks).
--  last_joined_at / last_left_at   presence timestamps from the same webhooks.
--
-- No existing rows are modified other than receiving the column defaults.
-- ============================================================

ALTER TABLE meet_participant_states
    ADD COLUMN IF NOT EXISTS waiting_since  TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS connected      BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS last_joined_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS last_left_at   TIMESTAMP WITH TIME ZONE;

