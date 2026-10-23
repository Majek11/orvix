-- Peer review: engineers review each other's pull requests. Advisory only — a peer review never approves
-- work, changes its state or writes competency evidence (that stays with reviewers, see ADR 0001). The
-- author opts in per pull request, which is also their consent to show the diff to other engineers.
ALTER TABLE work_repository_links ADD COLUMN peer_review_requested_at TIMESTAMP;

CREATE TABLE peer_reviews (
    id UUID PRIMARY KEY,
    work_repository_link_id UUID NOT NULL REFERENCES work_repository_links(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- The submission round reviewed: 1 + the reviewer verdicts written before it.
    iteration_number INT NOT NULL,
    summary TEXT NOT NULL,
    strengths TEXT,
    suggestions TEXT,
    questions TEXT,
    -- [{"path": "...", "line": 12, "comment": "..."}]
    file_comments JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- The author's rating; null until they rate it.
    helpful BOOLEAN,
    rated_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT peer_reviews_one_per_round UNIQUE (work_repository_link_id, reviewer_id, iteration_number),
    CONSTRAINT peer_reviews_summary_length CHECK (char_length(summary) BETWEEN 1 AND 4000)
);

CREATE INDEX peer_reviews_reviewer ON peer_reviews (reviewer_id, created_at);
CREATE INDEX work_repository_links_peer_requested ON work_repository_links (peer_review_requested_at)
    WHERE peer_review_requested_at IS NOT NULL;
