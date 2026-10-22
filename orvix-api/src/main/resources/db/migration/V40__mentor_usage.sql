-- ============================================================
-- V40: AI mentor usage ledger (2026-10-22)
-- ------------------------------------------------------------
-- One row per mentor reply produced by a model provider: who asked, what kind of turn, which model
-- answered, the tokens billed and the cost in millionths of a US dollar (computed from the
-- provider's published prices at the time of the reply). Used for the per-user monthly quota,
-- cost reporting in the admin console and, later, plan limits.
-- ============================================================

CREATE TABLE mentor_usage (
    id                 UUID PRIMARY KEY,
    user_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mentor_session_id  UUID REFERENCES mentor_sessions(id) ON DELETE SET NULL,
    kind               VARCHAR(20)  NOT NULL,
    provider           VARCHAR(20)  NOT NULL,
    model              VARCHAR(100) NOT NULL,
    prompt_version     VARCHAR(40)  NOT NULL,
    input_tokens       BIGINT NOT NULL DEFAULT 0,
    output_tokens      BIGINT NOT NULL DEFAULT 0,
    cache_read_tokens  BIGINT NOT NULL DEFAULT 0,
    cache_write_tokens BIGINT NOT NULL DEFAULT 0,
    cost_micros        BIGINT NOT NULL DEFAULT 0,
    created_at         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    CONSTRAINT ck_mentor_usage_kind CHECK (kind IN ('SESSION_OPEN', 'MESSAGE', 'HINT', 'INCIDENT'))
);

CREATE INDEX idx_mentor_usage_user_created ON mentor_usage(user_id, created_at);
CREATE INDEX idx_mentor_usage_created ON mentor_usage(created_at);
