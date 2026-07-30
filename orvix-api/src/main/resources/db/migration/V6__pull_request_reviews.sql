CREATE TABLE pull_request_reviews (
    id UUID PRIMARY KEY,
    pull_request_id UUID NOT NULL REFERENCES pull_requests(id) ON DELETE CASCADE,
    reviewer VARCHAR(255) NOT NULL,
    summary TEXT NOT NULL,
    decision VARCHAR(50) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE pull_request_review_comments (
    id UUID PRIMARY KEY,
    review_id UUID NOT NULL REFERENCES pull_request_reviews(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
