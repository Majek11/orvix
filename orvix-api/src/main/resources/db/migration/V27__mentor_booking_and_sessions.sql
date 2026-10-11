-- ============================================================
-- V27: Mentor Booking & Session Infrastructure
-- ============================================================

CREATE TABLE IF NOT EXISTS mentor_profiles (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id              UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    headline             VARCHAR(255),
    bio                  TEXT,
    company              VARCHAR(255),
    role                 VARCHAR(255),
    years_experience     INT DEFAULT 0,
    is_published         BOOLEAN NOT NULL DEFAULT FALSE,
    scheduling_provider  VARCHAR(50) NOT NULL DEFAULT 'CALENDLY',
    calendly_url         VARCHAR(500),
    calendly_user_uri    VARCHAR(500),
    scheduling_connected BOOLEAN NOT NULL DEFAULT FALSE,
    created_at           TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_mentor_profiles_user_id ON mentor_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_mentor_profiles_published ON mentor_profiles(is_published);

CREATE TABLE IF NOT EXISTS mentor_expertise (
    id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mentor_id UUID NOT NULL REFERENCES mentor_profiles(id) ON DELETE CASCADE,
    topic     VARCHAR(100) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_mentor_expertise_mentor_id ON mentor_expertise(mentor_id);

CREATE TABLE IF NOT EXISTS booked_mentor_sessions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    engineer_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mentor_id           UUID NOT NULL REFERENCES mentor_profiles(id) ON DELETE CASCADE,
    booking_provider    VARCHAR(50) NOT NULL DEFAULT 'CALENDLY',
    external_booking_id VARCHAR(255) UNIQUE,
    topic               VARCHAR(100) NOT NULL,
    context             TEXT,
    experience_id       UUID REFERENCES experiences(id) ON DELETE SET NULL,
    scheduled_start     TIMESTAMP WITH TIME ZONE NOT NULL,
    scheduled_end       TIMESTAMP WITH TIME ZONE NOT NULL,
    timezone            VARCHAR(100) NOT NULL DEFAULT 'UTC',
    meeting_url         VARCHAR(500),
    status              VARCHAR(50) NOT NULL DEFAULT 'SCHEDULED',
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_booked_mentor_sessions_engineer_id ON booked_mentor_sessions(engineer_id);
CREATE INDEX IF NOT EXISTS idx_booked_mentor_sessions_mentor_id ON booked_mentor_sessions(mentor_id);
CREATE INDEX IF NOT EXISTS idx_booked_mentor_sessions_ext_id ON booked_mentor_sessions(external_booking_id);
