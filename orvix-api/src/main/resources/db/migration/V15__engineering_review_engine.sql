-- V15__engineering_review_engine.sql
-- Database schema for Orvix Engineering Review Engine (Vertical Slice 17)

-- 1. Engineering Reviews (Immutable historical review records per submission iteration)
CREATE TABLE engineering_reviews (
    id UUID PRIMARY KEY,
    work_repository_link_id UUID NOT NULL REFERENCES work_repository_links(id) ON DELETE CASCADE,
    github_pull_request_id UUID REFERENCES github_pull_requests(id) ON DELETE SET NULL,
    reviewer_id UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewer_type VARCHAR(50) NOT NULL DEFAULT 'HUMAN',
    reviewer_name VARCHAR(255) NOT NULL,
    iteration_number INT NOT NULL DEFAULT 1,
    decision VARCHAR(50) NOT NULL,
    overall_assessment TEXT NOT NULL,
    strengths TEXT,
    concerns TEXT,
    questions TEXT,
    suggestions TEXT,
    required_changes TEXT,
    optional_improvements TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_eng_reviews_link ON engineering_reviews(work_repository_link_id);
CREATE INDEX idx_eng_reviews_reviewer ON engineering_reviews(reviewer_id);

-- 2. Engineering Review Dimension Evaluations (10 engineering review dimensions)
CREATE TABLE engineering_review_dimensions (
    id UUID PRIMARY KEY,
    review_id UUID NOT NULL REFERENCES engineering_reviews(id) ON DELETE CASCADE,
    dimension VARCHAR(100) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'SATISFIED',
    notes TEXT
);

CREATE INDEX idx_eng_review_dims_review ON engineering_review_dimensions(review_id);

-- 3. Engineering Review File-Level Comments
CREATE TABLE engineering_review_file_comments (
    id UUID PRIMARY KEY,
    review_id UUID NOT NULL REFERENCES engineering_reviews(id) ON DELETE CASCADE,
    file_path VARCHAR(512) NOT NULL,
    line_range VARCHAR(100),
    concern TEXT,
    question TEXT,
    suggestion TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_eng_review_comments_review ON engineering_review_file_comments(review_id);
