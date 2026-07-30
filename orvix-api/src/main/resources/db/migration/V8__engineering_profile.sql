CREATE TABLE engineer_profiles (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE UNIQUE,
    experience_level VARCHAR(50) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE profile_technologies (
    profile_id UUID NOT NULL REFERENCES engineer_profiles(id) ON DELETE CASCADE,
    technology VARCHAR(100) NOT NULL,
    PRIMARY KEY (profile_id, technology)
);

CREATE TABLE profile_interests (
    profile_id UUID NOT NULL REFERENCES engineer_profiles(id) ON DELETE CASCADE,
    interest VARCHAR(100) NOT NULL,
    PRIMARY KEY (profile_id, interest)
);

CREATE TABLE profile_industries (
    profile_id UUID NOT NULL REFERENCES engineer_profiles(id) ON DELETE CASCADE,
    industry VARCHAR(100) NOT NULL,
    PRIMARY KEY (profile_id, industry)
);

ALTER TABLE company_enrollments ADD COLUMN role VARCHAR(255);
UPDATE company_enrollments SET role = 'Backend Engineer' WHERE role IS NULL;
ALTER TABLE company_enrollments ALTER COLUMN role SET NOT NULL;
