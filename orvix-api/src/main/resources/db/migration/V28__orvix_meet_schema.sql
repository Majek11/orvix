-- V28__orvix_meet_schema.sql
-- Add Orvix Meet tracking columns to booked_mentor_sessions

ALTER TABLE booked_mentor_sessions
    ADD COLUMN IF NOT EXISTS meet_room_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS meet_joined_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS meet_provider VARCHAR(50) DEFAULT 'LIVEKIT';
