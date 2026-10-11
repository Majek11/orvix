-- ============================================================
-- V30: Collaborative Session Workspace Infrastructure
-- ============================================================

CREATE TABLE IF NOT EXISTS session_workspaces (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id          UUID NOT NULL UNIQUE REFERENCES booked_mentor_sessions(id) ON DELETE CASCADE,
    shared_notes        TEXT,
    next_steps          TEXT,
    version             BIGINT NOT NULL DEFAULT 1,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_session_workspaces_session_id ON session_workspaces(session_id);

CREATE TABLE IF NOT EXISTS session_discussion_points (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id        UUID NOT NULL REFERENCES session_workspaces(id) ON DELETE CASCADE,
    content             TEXT NOT NULL,
    created_by          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_session_discussion_points_workspace_id ON session_discussion_points(workspace_id);

CREATE TABLE IF NOT EXISTS session_technical_decisions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id        UUID NOT NULL REFERENCES session_workspaces(id) ON DELETE CASCADE,
    title               VARCHAR(255) NOT NULL,
    description         TEXT,
    created_by          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_session_technical_decisions_workspace_id ON session_technical_decisions(workspace_id);

CREATE TABLE IF NOT EXISTS session_action_items (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id        UUID NOT NULL REFERENCES session_workspaces(id) ON DELETE CASCADE,
    title               VARCHAR(255) NOT NULL,
    description         TEXT,
    assignee_id         UUID REFERENCES users(id) ON DELETE SET NULL,
    status              VARCHAR(50) NOT NULL DEFAULT 'OPEN',
    created_by          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    completed_at        TIMESTAMP WITH TIME ZONE,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_session_action_items_workspace_id ON session_action_items(workspace_id);
CREATE INDEX IF NOT EXISTS idx_session_action_items_assignee_id ON session_action_items(assignee_id);

CREATE TABLE IF NOT EXISTS session_mentor_private_notes (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id          UUID NOT NULL UNIQUE REFERENCES booked_mentor_sessions(id) ON DELETE CASCADE,
    mentor_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    notes               TEXT,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_session_mentor_private_notes_session_id ON session_mentor_private_notes(session_id);
CREATE INDEX IF NOT EXISTS idx_session_mentor_private_notes_mentor_id ON session_mentor_private_notes(mentor_id);
