-- ============================================================
-- V54: Bastion (Cybersecurity) — identity verification and fraud prevention
-- Fictional company. KK = 12, ticket prefix BST.
-- ============================================================

INSERT INTO companies (
    id, name, industry, description, mission, engineering_culture, technical_philosophy,
    tagline, brand_color, headquarters, founded_year, employee_count, stage, customers,
    tech_stack, company_values, publication
) VALUES (
    '0c000000-0000-4000-8012-000000000001',
    'Bastion',
    'Cybersecurity',
    'Bastion is an identity verification and fraud-prevention API for fintechs and marketplaces. It checks documents and selfies, looks up national IDs through partner gateways, fingerprints devices and scores risk in a single decision call.',
    'Let honest people open an account in under two minutes while making fraud expensive and slow. Every decision Bastion returns must be explainable to the customer, the analyst and the person being verified.',
    'We are a security company first, so we review our own code the way an auditor would. Every change that touches personal data gets a second reviewer from the security guild, and every incident gets a blameless written postmortem within five working days. Analysts sit with engineers every sprint, because the people who read our case queue find our bugs first.',
    'Collect the least data that answers the question, and delete it on schedule. Sign everything that leaves the building and verify everything that comes in, with constant-time comparisons. Prefer boring, auditable rules next to models, so a risk decision can always be traced to a reason code. Third-party gateways fail often, so every external call has a timeout, a budget and an honest INCONCLUSIVE outcome.',
    'Verify real people, stop fake ones, keep nobody''s data longer than needed.',
    '#4C1D95',
    'Johannesburg, South Africa',
    2019,
    '201-500',
    'Series B',
    'Fintechs, digital lenders and online marketplaces that must verify customers and sellers before moving money.',
    'Go 1.23, Rust 1.80, Python 3.12, PostgreSQL, Redis, NATS JetStream, Kubernetes',
    E'Least data, shortest time\nEvery decision has a reason\nSign it, verify it, log it',
    'PUBLISHED'
);

-- Products
INSERT INTO products (id, company_id, name, description, business_purpose, target_users, technical_context, architecture_overview) VALUES
('0c000000-0000-4000-8012-300000000001', '0c000000-0000-4000-8012-000000000001', 'Bastion Verify API',
 'Identity verification API: document and selfie checks, national ID lookups and signed webhook results.',
 'Let customers verify an end user with one API call and receive a signed, explainable decision (APPROVED, DECLINED, REVIEW or INCONCLUSIVE) within 90 seconds at p95.',
 'Backend engineers at fintechs and marketplaces integrating onboarding and seller verification.',
 'Go services behind an Envoy gateway. Document and selfie checks run on queued workers that call vision models through a provider interface. National ID lookups go through government and partner gateways that are slow and frequently unavailable. Images are stored encrypted with per-session keys and purged on a retention schedule.',
 'Envoy Gateway → Verification Service → NATS JetStream → Check Worker → Vision providers / National ID gateways. PostgreSQL holds sessions, decisions and the audit log. Encrypted object storage holds images. A webhook dispatcher delivers signed results to customers.'),
('0c000000-0000-4000-8012-300000000002', '0c000000-0000-4000-8012-000000000001', 'Bastion Risk',
 'Real-time risk scoring with device fingerprints, velocity rules, model scores and an analyst case queue.',
 'Stop account takeover, synthetic identities and multi-accounting before money moves, while keeping false declines under 1.5% of good users.',
 'Customer fraud teams and Bastion''s own analysts who review cases flagged for manual review.',
 'A Go rules engine evaluates versioned rule sets against signals from a Rust device-fingerprinting service and a Python model service. Scores must return within 150 ms at p99. Analysts work cases in a queue backed by PostgreSQL.',
 'Rules Engine (Go) → Device Signals (Rust, Axum) + Risk Models (Python, FastAPI) → Redis velocity counters → PostgreSQL decisions and cases → Analyst case queue.');

-- Repositories
INSERT INTO repositories (id, product_id, name, language, framework) VALUES
('0c000000-0000-4000-8012-400000000001', '0c000000-0000-4000-8012-300000000001', 'bastion-verify-api', 'Go 1.23', 'chi'),
('0c000000-0000-4000-8012-400000000002', '0c000000-0000-4000-8012-300000000002', 'bastion-device-signals', 'Rust 1.80', 'Axum'),
('0c000000-0000-4000-8012-400000000003', '0c000000-0000-4000-8012-300000000002', 'bastion-risk-models', 'Python 3.12', 'FastAPI');

-- Teams
INSERT INTO teams (id, company_id, name, description, responsibilities, current_initiative) VALUES
('0c000000-0000-4000-8012-100000000001', '0c000000-0000-4000-8012-000000000001', 'Verification Platform',
 'Owns the public Verify API, the check workers and webhook delivery.',
 'Verification session lifecycle, document and selfie check orchestration, national ID gateway clients, webhook signing and delivery, data retention jobs.',
 'Trustworthy Delivery'),
('0c000000-0000-4000-8012-100000000002', '0c000000-0000-4000-8012-000000000001', 'Risk Engine',
 'Owns the rules engine, velocity counters, risk models and the analyst case queue.',
 'Rule set versioning and evaluation, velocity rules, model serving and reason codes, case assignment for analysts.',
 'Explainable Risk Decisions'),
('0c000000-0000-4000-8012-100000000003', '0c000000-0000-4000-8012-000000000001', 'Device Trust',
 'Owns the Rust device-signals service and Bastion''s key management for hashing and signing.',
 'Device fingerprint canonicalisation and hashing, key rotation, cryptographic primitives used by other teams.',
 'Explainable Risk Decisions');

-- Sprints
INSERT INTO sprints (id, team_id, title, goal, status, start_date, end_date) VALUES
('0c000000-0000-4000-8012-200000000001', '0c000000-0000-4000-8012-100000000001', 'Verification Reliability Sprint 14',
 'Make every verification session end in a definite state within 90 seconds, even when a national ID gateway is down.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8012-200000000002', '0c000000-0000-4000-8012-100000000002', 'Rules Engine Sprint 9',
 'Ship velocity rules and reason-coded scores without raising p99 scoring latency above 150 ms.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8012-200000000003', '0c000000-0000-4000-8012-100000000003', 'Device Signals Sprint 6',
 'Replace raw device attributes in storage with keyed, rotatable fingerprint hashes.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8012-200000000004', '0c000000-0000-4000-8012-100000000001', 'Retention and Delivery Sprint 3',
 'Enforce the 30-day biometric retention policy and make webhook delivery durable across restarts.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14);

-- Initiatives
INSERT INTO engineering_initiatives (id, company_id, team_id, title, description, status) VALUES
('0c000000-0000-4000-8012-900000000001', '0c000000-0000-4000-8012-000000000001', '0c000000-0000-4000-8012-100000000001',
 'Trustworthy Delivery',
 'Every result Bastion sends is signed, delivered at least once and traceable in the audit log. Covers webhook signing, an outbox for delivery, and retention jobs that leave an audit trail.',
 'ACTIVE'),
('0c000000-0000-4000-8012-900000000002', '0c000000-0000-4000-8012-000000000001', '0c000000-0000-4000-8012-100000000002',
 'Explainable Risk Decisions',
 'Every risk decision carries reason codes an analyst can act on. Covers velocity rules, model reason codes, privacy-preserving device fingerprints and shadow evaluation of new rule versions.',
 'ACTIVE');

-- Constraints
INSERT INTO engineering_constraints (company_id, product_id, constraint_text, severity, sort_order) VALUES
('0c000000-0000-4000-8012-000000000001', '0c000000-0000-4000-8012-300000000001', 'National ID numbers, document images and selfies must never appear in logs, metrics, traces or error messages.', 'REQUIRED', 1),
('0c000000-0000-4000-8012-000000000001', '0c000000-0000-4000-8012-300000000001', 'Every secret or signature comparison must be constant-time, and every outbound result must be signed.', 'REQUIRED', 2),
('0c000000-0000-4000-8012-000000000001', '0c000000-0000-4000-8012-300000000002', 'Every automated decision must store its rule set version and reason codes so it can be replayed and explained.', 'REQUIRED', 3);

-- Architecture (Bastion Verify API)
INSERT INTO architecture_components (id, product_id, name, component_type, description, technology, sort_order) VALUES
('0c000000-0000-4000-8012-800000000001', '0c000000-0000-4000-8012-300000000001', 'Edge Gateway', 'GATEWAY', 'TLS termination, API key authentication and per-customer rate limits', 'Envoy', 1),
('0c000000-0000-4000-8012-800000000002', '0c000000-0000-4000-8012-300000000001', 'Verification Service', 'SERVICE', 'Creates sessions, accepts uploads, runs the session state machine and dispatches signed webhooks', 'Go 1.23 / chi', 2),
('0c000000-0000-4000-8012-800000000003', '0c000000-0000-4000-8012-300000000001', 'Check Queue', 'QUEUE', 'Durable queue of document, selfie and ID lookup checks', 'NATS JetStream', 3),
('0c000000-0000-4000-8012-800000000004', '0c000000-0000-4000-8012-300000000001', 'Check Worker', 'WORKER', 'Runs checks through the vision provider interface and gateway clients, writes results', 'Go 1.23', 4),
('0c000000-0000-4000-8012-800000000005', '0c000000-0000-4000-8012-300000000001', 'PostgreSQL', 'DATABASE', 'Sessions, check results, decisions, webhook outbox and append-only audit log', 'PostgreSQL 16', 5),
('0c000000-0000-4000-8012-800000000006', '0c000000-0000-4000-8012-300000000001', 'Encrypted Image Store', 'STORAGE', 'Document and selfie images encrypted with per-session data keys', 'S3-compatible object storage', 6),
('0c000000-0000-4000-8012-800000000007', '0c000000-0000-4000-8012-300000000001', 'National ID Gateways', 'EXTERNAL', 'Government and partner identity registries reached over HTTPS', 'HTTPS / partner APIs', 7);

INSERT INTO architecture_relationships (from_component_id, to_component_id, relationship_type, label) VALUES
('0c000000-0000-4000-8012-800000000001', '0c000000-0000-4000-8012-800000000002', 'CALLS', 'authenticated request'),
('0c000000-0000-4000-8012-800000000002', '0c000000-0000-4000-8012-800000000005', 'READS_WRITES', 'session state'),
('0c000000-0000-4000-8012-800000000002', '0c000000-0000-4000-8012-800000000006', 'READS_WRITES', 'encrypted upload'),
('0c000000-0000-4000-8012-800000000002', '0c000000-0000-4000-8012-800000000003', 'PUBLISHES', 'check requested'),
('0c000000-0000-4000-8012-800000000003', '0c000000-0000-4000-8012-800000000004', 'CONSUMES', 'run check'),
('0c000000-0000-4000-8012-800000000004', '0c000000-0000-4000-8012-800000000007', 'CALLS', 'ID lookup'),
('0c000000-0000-4000-8012-800000000004', '0c000000-0000-4000-8012-800000000005', 'READS_WRITES', 'check result');

-- History
INSERT INTO company_history_events (company_id, title, description, event_date, sort_order) VALUES
('0c000000-0000-4000-8012-000000000001', 'First signed decision API', 'Bastion launched with document checks for two digital lenders. Every result was HMAC-signed from day one, after a design review showed customers were trusting unsigned callbacks.', '2019', 1),
('0c000000-0000-4000-8012-000000000001', 'Rules engine rewrite in Go', 'The original Python rules were rewritten as a versioned Go rules engine so each decision could be replayed against the exact rule set that made it.', '2021', 2),
('0c000000-0000-4000-8012-000000000001', 'Retention audit finding', 'An internal audit found selfies kept for 14 months in a debugging bucket. The bucket was removed, and the 30-day retention policy with crypto-shredding became a required constraint.', '2023', 3);

-- ============================================================
-- Tickets
-- ============================================================
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8012-500000000001', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8012-200000000001', '0c000000-0000-4000-8012-400000000001',
 'BST-201: Add a verification session status endpoint',
 'Add GET /v1/verifications/{id} so customers can poll a session''s state and decision without receiving any personal data back.',
 'Customers whose webhook endpoint is down currently open support tickets to ask whether a user passed. A status endpoint lets them self-serve, and the support team estimates it removes about 40 tickets a week.',
 'Build a small Go service with an in-memory or PostgreSQL session store. A session moves through CREATED → DOCUMENTS_RECEIVED → CHECKING → DECIDED. The stored session includes the national ID number and image object keys, which must never be returned by this endpoint.',
 E'1. Implement GET /v1/verifications/{id} returning id, state, decision (APPROVED, DECLINED, REVIEW, INCONCLUSIVE or null), reason_codes and timestamps.\n2. Authenticate with an API key header and return 404 (not 403) when the session belongs to another customer, so session ids cannot be probed.\n3. Use a response DTO separate from the storage model so no personal field can leak by accident.\n4. Seed a few sessions in tests for each state.',
 120, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 10),

('0c000000-0000-4000-8012-500000000002', 'c0000000-0000-0000-0000-000000000004', '0c000000-0000-4000-8012-200000000001', '0c000000-0000-4000-8012-400000000001',
 'BST-204: Redact national ID numbers from structured logs',
 'Add a logging layer that masks national ID numbers, phone numbers and email addresses before any log line is written.',
 'A routine review found full national ID numbers in request logs from the gateway client. Our data-protection commitments to customers say these never leave the primary database, so this is treated as a bug.',
 'Bastion services log JSON through Go''s log/slog. Build a slog.Handler wrapper that redacts known sensitive attribute keys (national_id, id_number, phone, email) and also scans free-text messages for 13-digit ID-shaped numbers. Keep the last two characters so support can correlate.',
 E'1. Implement a redacting slog.Handler that wraps any other handler.\n2. Redact by attribute key, including nested groups, and by pattern inside message strings.\n3. Replace values with a fixed mask such as "***********12" and never log the original length for short values.\n4. Add table-driven tests covering keys, nested groups and free text, and a benchmark showing the overhead per log call.',
 90, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 20),

('0c000000-0000-4000-8012-500000000003', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8012-200000000001', '0c000000-0000-4000-8012-400000000001',
 'BST-207: Validate document uploads before they are queued',
 'Reject uploads that are too large, the wrong type or unreadable before they reach the check queue and the vision providers.',
 'About 6% of document checks fail inside the vision provider because the upload was a PDF, a HEIC file or a truncated JPEG. Each failed call still costs money and adds 20 seconds to the user''s wait.',
 'Implement POST /v1/verifications/{id}/documents in a small Go service. Read the first bytes to detect the real content type instead of trusting the Content-Type header. Stub the queue publisher behind an interface and assert in tests that invalid files are never published.',
 E'1. Accept only JPEG and PNG detected by magic bytes; return 415 for anything else.\n2. Enforce a 10 MB limit with http.MaxBytesReader and return 413 without reading the whole body.\n3. Decode image dimensions and reject images smaller than 640x480 with 422 and a reason code.\n4. Publish an accepted upload to the CheckPublisher interface exactly once.',
 150, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 30),

('0c000000-0000-4000-8012-500000000004', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8012-200000000004', '0c000000-0000-4000-8012-400000000001',
 'BST-212: Sign outgoing webhooks with HMAC-SHA256 and a timestamp',
 'Sign every webhook body with a per-customer secret and a timestamp, and ship a verification helper customers can copy.',
 'Customers act on our webhooks by opening accounts and releasing funds. Without a signature and a timestamp, a forged or replayed callback to a customer''s endpoint would be accepted as a real decision.',
 'Webhook bodies are JSON. Compute the signature over the exact bytes sent on the wire, with the timestamp prefixed (timestamp + "." + body). Customer secrets come from a SecretStore interface you stub. Support two active secrets per customer during rotation.',
 E'1. Add a Bastion-Signature header of the form t=<unix seconds>,v1=<hex hmac>[,v1=<hex hmac>] with one v1 value per active secret.\n2. Serialise the payload once and sign and send the same byte slice.\n3. Write a Verify(header, body, secrets, now) helper that uses hmac.Equal and rejects timestamps older than 5 minutes.\n4. Test valid signatures, tampered bodies, wrong secrets, expired timestamps and rotation with two secrets.',
 180, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 40),

('0c000000-0000-4000-8012-500000000005', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8012-200000000002', '0c000000-0000-4000-8012-400000000001',
 'BST-215: Add sliding-window velocity rules to the rules engine',
 'Add a velocity rule type that counts verification attempts per ID number and per device hash over a sliding window and returns a reason code when exceeded.',
 'Fraud rings reuse one stolen identity across many accounts in a few hours. Customers asked for limits such as "no more than 3 attempts per ID number in 24 hours" without writing their own counters.',
 'The rules engine evaluates a list of rules against a request and returns reason codes. Implement the counter store behind a VelocityStore interface with a Redis sorted-set implementation and an in-memory one for tests. Counters must be keyed by hashed identifiers, never raw ID numbers.',
 E'1. Add a VELOCITY rule configured with subject (id_hash or device_hash), window and limit.\n2. Implement a sliding window with Redis ZADD, ZREMRANGEBYSCORE and ZCARD in a single MULTI or Lua script, with a key TTL equal to the window.\n3. Return reason code VELOCITY_ID_24H or VELOCITY_DEVICE_1H when a limit is exceeded.\n4. Evaluation must stay under 5 ms at p99 in a local benchmark with 10,000 keys.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 50),

('0c000000-0000-4000-8012-500000000006', 'c0000000-0000-0000-0000-000000000004', '0c000000-0000-4000-8012-200000000001', '0c000000-0000-4000-8012-400000000001',
 'BST-218: Bound national ID gateway calls with timeouts and a circuit breaker',
 'Wrap the national ID gateway client with a deadline, limited retries and a per-gateway circuit breaker that turns outages into an INCONCLUSIVE result.',
 'When one registry gateway slows down, sessions sit in CHECKING for up to 20 minutes and customers'' users abandon onboarding. Customers prefer a fast INCONCLUSIVE they can route to manual review.',
 'Define an IDGateway interface with Lookup(ctx, country, idHash) and write a stub that can be told to succeed, fail, or hang. The check worker has a 30 second budget for the whole lookup. Retries are allowed only for timeouts and 5xx responses.',
 E'1. Apply a per-attempt timeout of 8 seconds and at most 2 retries with jittered backoff inside the 30 second budget.\n2. Add a circuit breaker per gateway that opens after 50% failures over 20 calls and half-opens after 30 seconds.\n3. When the breaker is open or the budget is spent, return INCONCLUSIVE with reason code ID_GATEWAY_UNAVAILABLE.\n4. Expose breaker state and failure counts as metrics and test each state transition with a fake clock.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 60),

('0c000000-0000-4000-8012-500000000007', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8012-200000000003', '0c000000-0000-4000-8012-400000000002',
 'BST-221: Produce keyed, rotatable device fingerprint hashes',
 'Build an endpoint in the Rust device-signals service that canonicalises device attributes and returns a keyed hash, so raw attributes never need to be stored.',
 'Storing raw device attributes is personal data under our customers'' privacy policies. A keyed hash still lets the rules engine link devices across sessions without keeping the attributes themselves.',
 'Implement POST /v1/fingerprint in Axum. Input is a JSON map of attributes (user agent, screen size, timezone, installed fonts hash, and so on). Keys come from a KeyProvider trait with a current and previous key identified by a key id. Use HMAC-SHA256 from a maintained crate.',
 E'1. Canonicalise input: lowercase keys, trim values, sort keys and drop attributes outside an allow-list.\n2. Return {"key_id": ..., "hash": ...} computed with the current key; the same input always yields the same hash for one key.\n3. Add a match endpoint that recomputes with both keys during rotation and compares in constant time.\n4. Never log the raw attributes; add a property test showing attribute order does not change the hash.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 70),

('0c000000-0000-4000-8012-500000000008', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8012-200000000002', '0c000000-0000-4000-8012-400000000003',
 'BST-224: Return risk scores with reason codes from the model service',
 'Expose POST /v1/score in the Python model service that returns a score and the top three reason codes behind it.',
 'Analysts currently see a bare score of 0 to 1000 and cannot tell why a case was flagged. Customers also need reasons to send to declined users under their own consumer-protection rules.',
 'Wrap the model behind a RiskModel protocol; ship a stub logistic-regression model with fixed coefficients so contributions per feature are exact. Map features to reason codes such as NEW_DEVICE, ID_VELOCITY and DOC_QUALITY_LOW. The scoring call must return within 40 ms at p99.',
 E'1. Validate the request with Pydantic and reject unknown features.\n2. Compute per-feature contributions and return the three largest positive ones as reason codes with a human-readable description.\n3. Include model_version in every response and in the log line for the decision.\n4. Add unit tests for contribution ordering and a latency test over 1,000 requests.',
 210, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 80),

('0c000000-0000-4000-8012-500000000009', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8012-200000000004', '0c000000-0000-4000-8012-400000000001',
 'BST-230: Enforce 30-day biometric retention with crypto-shredding and an audit trail',
 'Build a retention worker that destroys image data keys and objects for sessions older than 30 days and records each purge in an append-only audit log.',
 'Our contracts promise biometric images are deleted within 30 days of a decision. Customers'' auditors ask for proof, so deletion must be both reliable and evidenced.',
 'Each session''s images are encrypted with a per-session data key stored in PostgreSQL. Destroying the key makes the images unreadable even if an object delete fails. Stub object storage behind an ObjectStore interface. The audit log is a table that the worker can only INSERT into.',
 E'1. Select due sessions in batches of 500 using an index on decided_at, and process each batch in its own transaction.\n2. Delete the data key first, then the objects; record PURGED or PURGE_PARTIAL in the audit log with counts, never image keys or personal data.\n3. Make the worker safe to run twice concurrently and safe to resume after a crash.\n4. Add an integration test with a fake clock that proves a 31-day-old session is unreadable after one run.',
 360, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 90),

('0c000000-0000-4000-8012-500000000010', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8012-200000000002', '0c000000-0000-4000-8012-400000000001',
 'BST-233: Assign analyst cases exactly once with leases',
 'Build the next-case endpoint for analysts so each REVIEW case is worked by exactly one analyst, with leases that expire if an analyst walks away.',
 'Two analysts sometimes open the same case and make conflicting decisions, which customers see as two webhooks. Cases left open overnight also block the queue for urgent ones.',
 'Implement POST /v1/cases/next and POST /v1/cases/{id}/decision over PostgreSQL. Use SELECT ... FOR UPDATE SKIP LOCKED to claim the oldest case by priority. A claim sets a 15-minute lease; decisions must present the claim token.',
 E'1. Claim one case atomically and return a random claim token; concurrent callers never receive the same case.\n2. Reject decisions with a missing, wrong or expired token with 409, comparing tokens in constant time.\n3. Expired leases return the case to the queue; record claim, release and decision events in an audit table.\n4. Add a concurrency test with 20 goroutines claiming 100 cases and assert no duplicates.',
 360, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 100),

('0c000000-0000-4000-8012-500000000011', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8012-200000000004', '0c000000-0000-4000-8012-400000000001',
 'BST-237: Make webhook delivery durable with an outbox',
 'Write decisions and their webhook events in the same transaction, then deliver from an outbox with exponential backoff, per-session ordering and a dead-letter state.',
 'When the verification service restarts between saving a decision and sending the webhook, the customer never hears about it. Lost decisions are the most common cause of escalations from large customers.',
 'Add a webhook_outbox table written in the same transaction as the decision. A dispatcher polls with SKIP LOCKED, signs the body (reuse the scheme from BST-212 or a stub signer) and posts to a stub customer endpoint you control in tests.',
 E'1. Insert the decision and the outbox row in one transaction.\n2. Retry failed deliveries with exponential backoff and full jitter for up to 24 hours, then mark DEAD and emit a metric.\n3. Deliver events for the same session in order; a failing session must not block other sessions.\n4. Include an event id so customers can deduplicate, and test crash-and-restart, 5xx, timeout and ordering cases.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 110),

('0c000000-0000-4000-8012-500000000012', 'c0000000-0000-0000-0000-000000000003', '0c000000-0000-4000-8012-200000000002', '0c000000-0000-4000-8012-400000000001',
 'BST-241: Evaluate new rule set versions in shadow mode',
 'Let the rules engine evaluate a candidate rule set alongside the live one, record where their decisions differ, and never let the candidate affect a customer.',
 'A rule change last quarter declined 4% of good users at one customer for six hours before anyone noticed. Risk analysts want to see the impact of a change on real traffic before it goes live.',
 'Rule sets are versioned JSON documents. Run the candidate in a separate goroutine with its own 20 ms budget after the live decision is computed. Store diffs in a table keyed by rule set versions. Stub the signal providers so tests are deterministic.',
 E'1. Load one live and at most one candidate rule set per customer.\n2. Evaluate the candidate without blocking or slowing the live response; drop the shadow evaluation if it exceeds its budget and count the drop.\n3. Record live decision, candidate decision and reason codes when they differ, without copying personal data.\n4. Add a report endpoint that summarises diff rates per decision pair, plus tests proving a panicking candidate cannot change the live result.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 120);

-- Acceptance criteria
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000001', 'The endpoint returns state, decision and reason codes for a session owned by the caller.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000001', 'A session belonging to another customer returns 404, and an unknown id returns the same 404 body.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000001', 'A test asserts the response JSON contains no national ID number or image key fields.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000002', 'Sensitive attribute keys are masked at any nesting depth.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000002', 'ID-shaped numbers inside free-text messages are masked.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000002', 'Non-sensitive attributes pass through unchanged and the handler can wrap any slog.Handler.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000003', 'A PDF renamed to .jpg is rejected with 415 based on its bytes.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000003', 'An 11 MB upload returns 413 and the handler does not buffer the full body.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000003', 'Rejected uploads are never passed to the CheckPublisher; accepted ones are published once.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000004', 'The signed bytes and the sent bytes are the same slice, shown by a test that verifies the captured request body.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000004', 'Verification uses hmac.Equal, never == or bytes.Equal.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000004', 'Timestamps older than 5 minutes are rejected even with a valid signature.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000004', 'During rotation a body signed with either active secret verifies.', 'MANUAL', 4),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000005', 'The fourth attempt for one ID hash inside 24 hours returns VELOCITY_ID_24H.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000005', 'Attempts older than the window stop counting, proven with a controllable clock.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000005', 'Redis keys contain only hashed identifiers and carry a TTL.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000006', 'A hanging gateway produces INCONCLUSIVE within the 30 second budget.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000006', '4xx responses are not retried; timeouts and 5xx are retried at most twice.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000006', 'Tests cover closed, open and half-open breaker states using a fake clock.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000007', 'The same attributes in any order produce the same hash for a given key.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000007', 'Attributes outside the allow-list do not change the hash.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000007', 'Matching during rotation accepts hashes made with the previous key and compares in constant time.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000008', 'Every response includes a score, model_version and up to three reason codes.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000008', 'Reason codes are ordered by contribution, verified against hand-computed values.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000008', 'Unknown or missing features return 422 with a clear message.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000009', 'Data keys are deleted before objects, and a session without its key cannot be decrypted.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000009', 'Running two workers at once purges each session exactly once.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000009', 'Audit rows contain session id, outcome and counts but no personal data.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000009', 'A failed object delete is recorded as PURGE_PARTIAL and retried on the next run.', 'MANUAL', 4),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000010', 'The concurrency test shows no case is claimed twice.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000010', 'Decisions with an expired or wrong claim token return 409.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000010', 'Expired leases make the case claimable again and leave an audit event.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000011', 'A crash after commit and before delivery still results in delivery on restart.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000011', 'Backoff delays grow exponentially with jitter and stop after 24 hours with status DEAD.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000011', 'Events for one session arrive in order while other sessions keep flowing.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000012', 'Live decisions are identical with and without a candidate rule set loaded.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000012', 'A slow or panicking candidate is dropped and counted without affecting live latency beyond 1 ms.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000012', 'The report shows diff counts per live and candidate decision pair.', 'MANUAL', 3);

-- Engineering notes
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000001', 'Returning 403 for someone else''s session tells an attacker the id exists. Same status, same body, same timing as not-found.', 'Security Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000002', 'Redaction at the handler level is the safety net, not the plan. Still avoid passing raw IDs into log calls in the first place.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000003', 'Use http.DetectContentType or check the magic bytes yourself; never trust the file extension or the client''s Content-Type.', 'Senior Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000004', 'Sign bytes, not structs. If anything re-serialises the payload after signing, signatures break for some customers and not others.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000004', 'Put the verification snippet in the README; most customers will copy it as written, so make it correct.', 'Developer Advocate', 2),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000005', 'Whatever store you use, the counter query has to be indexed by subject and time. A count over a raw table without that index will hurt at peak.', 'SRE', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000006', 'INCONCLUSIVE is a valid product answer. Customers route it to manual review; a session stuck in CHECKING has no route at all.', 'Product Manager', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000007', 'Use the subtle crate or the hmac crate''s verify_slice for comparisons. Keep key material out of Debug output.', 'Security Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000008', 'Reason descriptions are read by declined users. Write them in plain language and never reveal the exact threshold.', 'Risk Analyst', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000009', 'Delete the key first. If the process dies between steps, an orphaned encrypted object is harmless; an orphaned key is not.', 'Security Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000009', 'Batch size matters: deleting 200,000 rows in one transaction held locks for minutes in our last attempt.', 'SRE', 2),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000010', 'SKIP LOCKED keeps claims fast under contention. Order by priority, then created_at, and index exactly that.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000011', 'Per-session ordering plus parallelism across sessions: think of a partition key, not a global lock.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000012', 'Recover from panics in the shadow goroutine and give it a context with its own deadline. Never share mutable state with the live path.', 'Principal Engineer', 1);

-- Completion requirements
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000001', 'PULL_REQUEST', 'Open a pull request with the endpoint, DTO and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000001', 'TESTS_PASSING', 'Handler tests for each session state and for cross-customer access pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000002', 'PULL_REQUEST', 'Open a pull request with the redacting handler and table-driven tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000002', 'TESTS_PASSING', 'Redaction tests and the benchmark run in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000003', 'PULL_REQUEST', 'Open a pull request with the upload handler and validation tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000003', 'TESTS_PASSING', 'Tests for type, size and dimension rejection pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000004', 'PULL_REQUEST', 'Open a pull request with signing, the Verify helper and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000004', 'DOCUMENTATION', 'Document the signature header format and a copyable verification example in the README.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000005', 'PULL_REQUEST', 'Open a pull request with the VELOCITY rule, both stores and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000005', 'TESTS_PASSING', 'Window and expiry tests pass against the in-memory store and Redis.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000006', 'PULL_REQUEST', 'Open a pull request with the wrapped client, breaker and stub gateway.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000006', 'TESTS_PASSING', 'Breaker state-transition and budget tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000007', 'PULL_REQUEST', 'Open a pull request with the fingerprint and match endpoints.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000007', 'TESTS_PASSING', 'Unit and property tests pass with cargo test.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000008', 'PULL_REQUEST', 'Open a pull request with the scoring endpoint and the stub model.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000008', 'TESTS_PASSING', 'Contribution and latency tests pass with pytest.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000009', 'PULL_REQUEST', 'Open a pull request with the retention worker and migrations.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000009', 'TESTS_PASSING', 'Integration tests for purge, concurrency and partial failure pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000009', 'DOCUMENTATION', 'Explain the deletion order and the audit row format in the README.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000010', 'PULL_REQUEST', 'Open a pull request with the claim and decision endpoints.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000010', 'TESTS_PASSING', 'The concurrent claim test passes reliably over 20 runs.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000011', 'PULL_REQUEST', 'Open a pull request with the outbox, dispatcher and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000011', 'ARCHITECTURE_REVIEW', 'Explain in the PR why the outbox gives at-least-once delivery and what customers must do to deduplicate.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000012', 'PULL_REQUEST', 'Open a pull request with shadow evaluation, diff storage and the report endpoint.'),
(gen_random_uuid(), '0c000000-0000-4000-8012-500000000012', 'ARCHITECTURE_REVIEW', 'Describe in the PR how the live path is isolated from the candidate and what happens under load.');

-- ============================================================
-- Incidents
-- ============================================================
INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication
) VALUES (
    '0c000000-0000-4000-8012-600000000001',
    '0c000000-0000-4000-8012-000000000001',
    '0c000000-0000-4000-8012-300000000001',
    'INCIDENT #318: Customers rejecting a share of Bastion webhooks as badly signed',
    'DEPLOYMENT_REGRESSION',
    'SEV_2',
    'Since 10:20 SAST, customer endpoints return 401 for about 3% of decision webhooks. Several customers report "signature mismatch" in their verification code. Most webhooks still verify correctly.',
    'Affected decisions are retried and then dead-lettered, so those users stay stuck in onboarding. Two large lenders paused automatic approval and moved to manual review.',
    'Release 4.18.0 replaced the JSON encoder used by the HTTP delivery client. The dispatcher signs the payload bytes produced by the old encoder, then the delivery client re-serialises the struct with the new encoder before sending. The new encoder writes non-ASCII characters (for example names with diacritics such as "Zoë" or "Ngũgĩ") as raw UTF-8 instead of \u escapes, so the bytes sent differ from the bytes signed only for payloads containing non-ASCII names.',
    'Roll back 4.18.0, then redeliver dead-lettered events from the outbox. Permanent fix: sign and send the same serialised byte slice.',
    '0c000000-0000-4000-8012-500000000004',
    'Reading evidence across deploys and logs, spotting a pattern in which payloads fail, understanding that a signature covers exact bytes, avoiding blaming a coincident key rotation.',
    'PUBLISHED'
);

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8012-600000000001', 'METRICS', 'Webhook delivery outcomes (last 6 hours)',
E'time   delivered_2xx  rejected_401  timeout  5xx\n08:00      11,904            2       14    3\n09:00      12,311            1       11    5\n10:00      12,087          211       16    2   <- 4.18.0 deployed 10:18\n11:00      11,520          362       13    4\n12:00      11,812          355       12    6\n\nrejected_401 by customer (11:00-12:00):\n  lender-a (KE/TZ users)   148 / 3,210  (4.6%)\n  market-b (ZA users)       121 / 4,902  (2.5%)\n  lender-c (NG users)        86 / 3,690  (2.3%)\nsigning_key_rotations today: 1 (market-b, 10:05)', 1),
('0c000000-0000-4000-8012-600000000001', 'LOGS', 'Dispatcher logs for rejected deliveries (sample)',
E'2026-10-21T10:22:41Z WARN webhook.deliver event=evt_8f21 customer=lender-a status=401 body_sha256_signed=9c1e..a2 body_sha256_sent=4b7f..19 name_ascii=false\n2026-10-21T10:22:43Z INFO webhook.deliver event=evt_8f22 customer=lender-a status=200 body_sha256_signed=e01d..77 body_sha256_sent=e01d..77 name_ascii=true\n2026-10-21T10:23:05Z WARN webhook.deliver event=evt_8f40 customer=market-b status=401 body_sha256_signed=31aa..0c body_sha256_sent=d2c4..58 name_ascii=false\n2026-10-21T10:23:06Z INFO webhook.deliver event=evt_8f41 customer=market-b status=200 body_sha256_signed=77b0..3e body_sha256_sent=77b0..3e name_ascii=true\n2026-10-21T10:23:09Z WARN webhook.deliver event=evt_8f44 customer=lender-c status=401 body_sha256_signed=af02..d1 body_sha256_sent=6e9b..2a name_ascii=false\n-- 917 of 917 rejected deliveries since 10:18 have name_ascii=false; 0 accepted deliveries have mismatched hashes', 2),
('0c000000-0000-4000-8012-600000000001', 'DEPLOYMENT_HISTORY', 'Recent deployments',
E'10:18  verification-service 4.18.0  "Switch delivery client to faster JSON encoder" (rolled to 100% by 10:24)\n10:05  key-rotation job              rotated webhook secret for market-b (old secret still active for 24h)\n09:12  risk-models 2.9.1             "Recalibrate DOC_QUALITY_LOW threshold"\nyesterday 16:40 verification-service 4.17.3  "Bump chi to 5.1"', 3),
('0c000000-0000-4000-8012-600000000001', 'DATABASE_INFO', 'Webhook secrets for affected customers',
E'customer   active_secret_ids        rotated_at            previous_valid_until\nlender-a   whsec_a7                 2026-07-02 08:00Z     -\nmarket-b   whsec_m4, whsec_m5       2026-10-21 10:05Z     2026-10-22 10:05Z\nlender-c   whsec_c2                 2026-05-19 11:30Z     -\n\nNote: signature header for market-b carries two v1 values during rotation.', 4);

INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication
) VALUES (
    '0c000000-0000-4000-8012-600000000002',
    '0c000000-0000-4000-8012-000000000001',
    '0c000000-0000-4000-8012-300000000002',
    'INCIDENT #331: Risk scoring latency spike pushes decisions to manual review',
    'PERFORMANCE_DEGRADATION',
    'SEV_2',
    'Risk score p99 rose from 120 ms to 4.1 s after 14:00 SAST. The rules engine hits its 2 s budget on a third of calls and falls back to REVIEW. The analyst case queue grew from 300 to 5,800 cases in two hours.',
    'Customers see far more REVIEW decisions and slower onboarding. Analysts cannot keep up and approval times exceed 6 hours for some users.',
    'Rule set v57, published at 13:55, added a DEVICE_VELOCITY_24H rule implemented as a COUNT(*) over the verification_attempts table filtered by device_hash and created_at. There is no index on device_hash, so every evaluation runs a sequential scan over about 48 million rows, saturating PostgreSQL CPU and connections. The risk model deploy at the same time is unrelated.',
    'Disable the DEVICE_VELOCITY_24H rule (roll back to rule set v56) to restore latency, then drain the review backlog. Permanent fix: move velocity counting to an indexed, windowed counter store.',
    '0c000000-0000-4000-8012-500000000005',
    'Separating coincident changes, reading query statistics, connecting a configuration release to database load, choosing the fastest safe rollback.',
    'PUBLISHED'
);

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8012-600000000002', 'METRICS', 'Rules engine and database dashboards',
E'time    score_p99   rules_eval_p99   model_p99   pg_cpu   pg_active_conns   review_rate\n13:30     118 ms         41 ms        32 ms     31%        22 / 200          6.1%\n13:50     121 ms         43 ms        33 ms     30%        24 / 200          6.0%\n14:00     1.9 s          1.8 s        34 ms     88%       141 / 200         19.4%\n14:30     4.1 s          4.0 s        35 ms     97%       198 / 200         33.8%\n15:00     4.0 s          3.9 s        33 ms     96%       197 / 200         34.2%', 1),
('0c000000-0000-4000-8012-600000000002', 'DATABASE_INFO', 'pg_stat_statements top queries (14:00-15:00)',
E'calls    mean_ms   total_s   query\n412,880   1,640    677,123   SELECT count(*) FROM verification_attempts WHERE device_hash = $1 AND created_at > now() - interval ''24 hours''\n413,002       2.1      867   SELECT count(*) FROM verification_attempts WHERE id_hash = $1 AND created_at > $2\n 98,114       0.8       78   INSERT INTO decisions (...)\n\nEXPLAIN (first query):\n  Seq Scan on verification_attempts  (rows=48,201,554)\n    Filter: (device_hash = $1 AND created_at > ...)\n\nIndexes on verification_attempts: pkey(id), idx_attempts_id_hash_created(id_hash, created_at)', 2),
('0c000000-0000-4000-8012-600000000002', 'DEPLOYMENT_HISTORY', 'Releases and rule set publications',
E'13:58  risk-models 3.2.0         "Retrain model on September data" (canary 10% → 100% at 14:20)\n13:55  rule set v57 (all customers)  "Add DEVICE_VELOCITY_24H: >5 attempts per device hash in 24h → REVIEW"\n11:10  device-signals 1.14.2     "Rotate fingerprint key, previous key valid 7 days"\nyesterday  rules-engine 6.4.0  "Add evaluation timeout metric"', 3),
('0c000000-0000-4000-8012-600000000002', 'LOGS', 'Rules engine timeouts',
E'2026-10-22T14:31:07Z WARN rules.eval customer=market-b ruleset=v57 rule=DEVICE_VELOCITY_24H elapsed_ms=2000 outcome=TIMEOUT fallback=REVIEW\n2026-10-22T14:31:07Z WARN rules.eval customer=lender-a ruleset=v57 rule=DEVICE_VELOCITY_24H elapsed_ms=2000 outcome=TIMEOUT fallback=REVIEW\n2026-10-22T14:31:08Z INFO rules.eval customer=lender-c ruleset=v57 rule=ID_VELOCITY_24H elapsed_ms=3 outcome=PASS\n2026-10-22T14:31:08Z INFO model.score model_version=3.2.0 elapsed_ms=29\n-- 99.7% of TIMEOUT lines since 14:00 name rule=DEVICE_VELOCITY_24H', 4);

-- ============================================================
-- Decision scenario
-- ============================================================
INSERT INTO decision_scenarios (
    id, company_id, title, category, business_context, engineering_context, problem,
    current_architecture, constraints, available_evidence, decision_options,
    affected_systems, relevant_competencies, difficulty, industry, publication
) VALUES (
    '0c000000-0000-4000-8012-700000000001',
    '0c000000-0000-4000-8012-000000000001',
    'Where should document and selfie images live, and for how long?',
    'SECURITY',
    'Bastion keeps document and selfie images for 30 days so analysts can review disputed decisions and customers can answer regulator queries. A large lender prospect asks for images to be deleted immediately after a decision, while two existing customers need 90 days for their own audits. Images are the most sensitive data Bastion holds.',
    'Images are encrypted with per-session data keys and stored in S3-compatible object storage; keys live in PostgreSQL wrapped by a master key in a KMS. Analysts view images in the case tool. The vision providers receive images over TLS and contractually delete them after processing.',
    'Decide the storage and retention model for images: how long they are kept, who controls that, where they are stored and how deletion is proven, without breaking analyst review or customers'' audit needs.',
    'Verify API → Encrypted Image Store (per-session keys) → Case tool for analysts. Retention worker purges after 30 days.',
    'Deletion must be provable to customer auditors. Analysts need images for any case open less than 14 days. No raw images in logs, backups older than 35 days or developer environments. Budget allows one engineer-quarter of work. Customers in several countries have different data-residency rules.',
    'Stored images: 41 TB, growing 2.3 TB a month. 92% of analyst image views happen within 3 days of the decision. Disputes opened after 30 days: 0.4% of decisions. Two customers have contractual 90-day retention. One prospect requires deletion within 24 hours of a decision. Backups currently kept 35 days.',
    '[{"id":"fixed30","label":"Keep a fixed 30-day policy for everyone","summary":"Simple and already built; turns away customers with different needs"},{"id":"per_customer","label":"Per-customer retention from 0 to 90 days","summary":"Configurable retention with crypto-shredding and audit evidence per purge"},{"id":"derived_only","label":"Keep only derived features and hashes","summary":"Delete images right after checks; analysts review features, not images"},{"id":"customer_bucket","label":"Store images in customer-owned storage","summary":"Customers hold the images and keys; Bastion gets time-limited access"}]',
    'Verification Service, Encrypted Image Store, Retention Worker, Case Tool, Key Management',
    'SECURITY,SYSTEM_DESIGN,TRADE_OFF_REASONING,COMMUNICATION',
    'SENIOR',
    'CYBERSECURITY',
    'PUBLISHED'
);
