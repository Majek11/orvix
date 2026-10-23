-- Public engineering records (useorvix.site/e/<handle>). Opt-in: nothing is public until the engineer
-- enables it. The page only shows work Orvix verified (finished tickets, resolved incidents, accepted
-- decisions); the settings below are all the engineer controls.
CREATE TABLE public_profiles (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    handle VARCHAR(30) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    headline VARCHAR(120),
    bio VARCHAR(600),
    show_github BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT public_profiles_handle_format CHECK (handle ~ '^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$')
);

CREATE UNIQUE INDEX public_profiles_handle_unique ON public_profiles (handle);
