-- V29__meeting_lifecycle_schema.sql
-- Add meeting started and ended timestamps to booked_mentor_sessions

ALTER TABLE booked_mentor_sessions
    ADD COLUMN IF NOT EXISTS meeting_started_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS meeting_ended_at TIMESTAMP WITH TIME ZONE;
