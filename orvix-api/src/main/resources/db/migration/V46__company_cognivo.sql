-- ============================================================
-- V46: Cognivo (Artificial Intelligence) - LLM inference platform
-- Fictional company. Ticket prefix COG. Company number KK=04.
-- ============================================================

INSERT INTO companies (id, name, industry, description, mission, engineering_culture, technical_philosophy,
    tagline, brand_color, headquarters, founded_year, employee_count, stage, customers, tech_stack, company_values, publication)
VALUES ('0c000000-0000-4000-8004-000000000001', 'Cognivo', 'Artificial Intelligence',
 'Cognivo hosts open-weight language models behind a streaming API, so developers in Africa and beyond can build on them without running their own GPUs.',
 'Make fast, affordable model inference available to every developer, wherever they are. A developer in Kigali should get the same time-to-first-token and the same price per 1k tokens as one anywhere else.',
 'GPU time is the most expensive thing we own, so we account for it the way a bank accounts for money. Every serving change ships with a load test that reports time-to-first-token, tokens per second and cost per 1k tokens. On-call rotates across all three teams, and every incident review ends with a ticket, not a promise.',
 'Measure at the token, not the request. Keep the hot path in Rust and C++, keep orchestration in Python and Go, and keep the interfaces between them boring. Never drop a stream silently: a client gets tokens or a clear error. Billing is derived from events that can be replayed, never from counters that cannot.',
 'Open-weight models, served fast and billed to the token.',
 '#5B21B6', 'Cape Town, South Africa', 2021, '51-200', 'Series A',
 'Developers and product teams across Africa and beyond who call open-weight language models through an API instead of running their own GPUs.',
 'Python 3.12, FastAPI, Rust, Axum, C++, CUDA, Go, PostgreSQL, Kafka, Redis, Kubernetes',
 E'Measure every token\nNever drop a stream silently\nBilling must be replayable',
 'PUBLISHED');

-- Products
INSERT INTO products (id, company_id, name, description, business_purpose, target_users, technical_context, architecture_overview) VALUES
('0c000000-0000-4000-8004-300000000001', '0c000000-0000-4000-8004-000000000001', 'Cognivo Inference API',
 'Streaming completion and chat API in front of a fleet of GPU serving workers.',
 'Serve completion and chat requests for open-weight models with p95 time-to-first-token under 600 ms and per-token billing, so customers can put model calls on their own hot paths.',
 'Application developers and startups calling models from chat apps, coding tools, document pipelines and agents.',
 'A Rust (Axum) gateway authenticates keys, counts prompt tokens with an embedded tokenizer, enforces rate limits and routes to model pools. Python (FastAPI) serving workers run continuous batching on top of a C++/CUDA runtime and manage a paged KV-cache in GPU memory. Tokens stream back to clients as server-sent events.',
 'Client -> API Gateway (Rust) -> Model Router -> Serving Worker pool (Python + C++/CUDA, paged KV-cache) -> SSE stream back through the gateway. Every finished request emits a usage event to Kafka, which the metering worker aggregates into the usage ledger in PostgreSQL.'),
('0c000000-0000-4000-8004-300000000002', '0c000000-0000-4000-8004-000000000001', 'Cognivo Control Plane',
 'Go services that place model replicas on GPU nodes, roll out model versions and turn usage events into invoices.',
 'Keep GPU utilisation high without breaking latency SLOs, and bill every customer exactly once for the tokens they used.',
 'Cognivo''s own serving and finance teams, and enterprise customers who reserve dedicated capacity.',
 'Go 1.23 services read node inventory from Kubernetes and talk to serving workers over gRPC. Usage metering consumes Kafka and writes per-minute aggregates to PostgreSQL; invoices are rebuilt from those aggregates.',
 'Deployment API -> Placement Scheduler -> Kubernetes GPU node pools. Usage events (Kafka) -> Metering Worker -> Usage Ledger (PostgreSQL) -> Invoice Builder. An SLO evaluator reads latency events and pages on error-budget burn rate.');

-- Repositories
INSERT INTO repositories (id, product_id, name, language, framework) VALUES
('0c000000-0000-4000-8004-400000000001', '0c000000-0000-4000-8004-300000000001', 'cognivo-serving', 'Python 3.12', 'FastAPI'),
('0c000000-0000-4000-8004-400000000002', '0c000000-0000-4000-8004-300000000001', 'cognivo-gateway', 'Rust 1.80', 'Axum'),
('0c000000-0000-4000-8004-400000000003', '0c000000-0000-4000-8004-300000000002', 'cognivo-control-plane', 'Go 1.23', 'net/http + gRPC');

-- Teams
INSERT INTO teams (id, company_id, name, description, responsibilities, current_initiative) VALUES
('0c000000-0000-4000-8004-100000000001', '0c000000-0000-4000-8004-000000000001', 'Serving Runtime',
 'Owns the serving workers that turn prompts into tokens on GPUs.',
 'Request batching, the continuous batching scheduler, paged KV-cache management, token streaming, and the Python bindings to the C++/CUDA runtime.',
 'Time-to-first-token under 600 ms'),
('0c000000-0000-4000-8004-100000000002', '0c000000-0000-4000-8004-000000000001', 'Gateway and Traffic',
 'Owns everything between a customer''s HTTP request and a serving worker.',
 'API key authentication, request validation, the tokenizer, rate limits, model routing and fallback, and SSE proxying.',
 'Fair sharing under load'),
('0c000000-0000-4000-8004-100000000003', '0c000000-0000-4000-8004-000000000001', 'Fleet and Metering',
 'Owns GPU capacity and the path from tokens to invoices.',
 'Replica placement on GPU nodes, model rollouts, usage metering, invoice inputs and latency SLO reporting.',
 'Exactly-once usage billing');

-- Sprints
INSERT INTO sprints (id, team_id, title, goal, status, start_date, end_date) VALUES
('0c000000-0000-4000-8004-200000000001', '0c000000-0000-4000-8004-100000000001', 'Inference Latency Sprint 9',
 'Bring p95 time-to-first-token on the shared 8B pool from 910 ms to under 600 ms at 40 requests per second without lowering output tokens per second per GPU.',
 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8004-200000000002', '0c000000-0000-4000-8004-100000000002', 'Gateway Fairness Sprint 4',
 'Stop a single API key from starving other customers: token-based rate limits, early request validation and health-aware fallback across model pools.',
 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8004-200000000003', '0c000000-0000-4000-8004-100000000003', 'Metering Accuracy Sprint 6',
 'Make usage billing replay-safe end to end, place replicas so one node drain never breaks the latency SLO, and page on SLO burn rate instead of static thresholds.',
 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14);

-- Initiatives
INSERT INTO engineering_initiatives (id, company_id, team_id, title, description, status) VALUES
('0c000000-0000-4000-8004-900000000001', '0c000000-0000-4000-8004-000000000001', '0c000000-0000-4000-8004-100000000001',
 'Time-to-first-token under 600 ms',
 'Three sprints on the serving path: measure TTFT per stage, move from fixed-window batching to iteration-level continuous batching, and manage KV-cache blocks so long prompts stop crowding out everyone else.',
 'ACTIVE'),
('0c000000-0000-4000-8004-900000000002', '0c000000-0000-4000-8004-000000000001', '0c000000-0000-4000-8004-100000000003',
 'Exactly-once usage billing',
 'Every usage event carries a request_id and is deduplicated at the ledger, per-minute aggregates can be rebuilt from raw events, and invoices match gateway token counts to within 0.1%.',
 'ACTIVE');

-- Constraints
INSERT INTO engineering_constraints (company_id, product_id, constraint_text, severity, sort_order) VALUES
('0c000000-0000-4000-8004-000000000001', '0c000000-0000-4000-8004-300000000001', 'Usage is billed from usage events keyed by request_id. Every consumer of usage events must be idempotent; replaying a partition must never change an invoice.', 'REQUIRED', 1),
('0c000000-0000-4000-8004-000000000001', '0c000000-0000-4000-8004-300000000001', 'A stream that has sent its first token must never be retried or re-routed to another pool. After the first token, failures end the stream with an error event.', 'REQUIRED', 2),
('0c000000-0000-4000-8004-000000000001', '0c000000-0000-4000-8004-300000000001', 'Prompt and completion text must never be written to logs, metric labels or traces. Log token counts and request ids only.', 'REQUIRED', 3);

-- Architecture (Cognivo Inference API)
INSERT INTO architecture_components (id, product_id, name, component_type, description, technology, sort_order) VALUES
('0c000000-0000-4000-8004-800000000001', '0c000000-0000-4000-8004-300000000001', 'API Gateway', 'GATEWAY', 'Authenticates API keys, validates parameters, counts prompt tokens, applies rate limits and proxies SSE streams.', 'Rust / Axum', 1),
('0c000000-0000-4000-8004-800000000002', '0c000000-0000-4000-8004-300000000001', 'Model Router', 'SERVICE', 'Maps a model alias to serving pools, tracks pool health and chooses a fallback pool before the first token.', 'Rust', 2),
('0c000000-0000-4000-8004-800000000003', '0c000000-0000-4000-8004-300000000001', 'Serving Worker', 'SERVICE', 'Runs the continuous batching scheduler and streams tokens; calls the C++/CUDA runtime for each forward step.', 'Python 3.12 / FastAPI + C++/CUDA', 3),
('0c000000-0000-4000-8004-800000000004', '0c000000-0000-4000-8004-300000000001', 'KV-Cache Block Pool', 'CACHE', 'Paged attention key/value cache in GPU memory, allocated in 16-token blocks with prefix sharing.', 'C++ / CUDA', 4),
('0c000000-0000-4000-8004-800000000005', '0c000000-0000-4000-8004-300000000001', 'Usage Events', 'QUEUE', 'One event per finished or cancelled request with input and output token counts.', 'Kafka', 5),
('0c000000-0000-4000-8004-800000000006', '0c000000-0000-4000-8004-300000000001', 'Metering Worker', 'WORKER', 'Deduplicates usage events and aggregates them per API key, model and minute.', 'Go 1.23', 6),
('0c000000-0000-4000-8004-800000000007', '0c000000-0000-4000-8004-300000000001', 'Usage Ledger', 'DATABASE', 'Processed request ids, per-minute usage aggregates and price snapshots used to build invoices.', 'PostgreSQL 16', 7);

INSERT INTO architecture_relationships (from_component_id, to_component_id, relationship_type, label) VALUES
('0c000000-0000-4000-8004-800000000001', '0c000000-0000-4000-8004-800000000002', 'CALLS', 'resolve model pool'),
('0c000000-0000-4000-8004-800000000002', '0c000000-0000-4000-8004-800000000003', 'CALLS', 'dispatch request (gRPC)'),
('0c000000-0000-4000-8004-800000000003', '0c000000-0000-4000-8004-800000000004', 'READS_WRITES', 'allocate and free KV blocks'),
('0c000000-0000-4000-8004-800000000001', '0c000000-0000-4000-8004-800000000005', 'PUBLISHES', 'usage event per request'),
('0c000000-0000-4000-8004-800000000006', '0c000000-0000-4000-8004-800000000005', 'CONSUMES', 'usage events'),
('0c000000-0000-4000-8004-800000000006', '0c000000-0000-4000-8004-800000000007', 'READS_WRITES', 'per-minute aggregates');

-- History
INSERT INTO company_history_events (company_id, title, description, event_date, sort_order) VALUES
('0c000000-0000-4000-8004-000000000001', 'Founded in Cape Town', 'Cognivo started as a three-person team serving one 7B open-weight model from four GPUs in a Cape Town colocation rack, billing by the request.', '2021', 1),
('0c000000-0000-4000-8004-000000000001', 'Moved to per-token billing', 'Per-request pricing made long prompts unprofitable and short ones expensive. The switch to separate input and output prices per 1k tokens created the usage-event pipeline the metering team owns today.', '2023', 2),
('0c000000-0000-4000-8004-000000000001', 'Gateway rewritten in Rust', 'The original Python gateway spent 30% of its CPU on tokenisation. Rewriting it in Rust with an embedded tokenizer cut gateway p99 overhead from 45 ms to 6 ms.', '2025', 3);

-- ============================================================
-- Tickets
-- ============================================================

-- COG-201 (BEGINNER)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8004-500000000001', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8004-200000000001', '0c000000-0000-4000-8004-400000000001',
 'COG-201: Add time-to-first-token and inter-token latency metrics to the serving worker',
 'Instrument the streaming endpoint of the serving worker so we can see time-to-first-token (TTFT), inter-token latency and output tokens per second per model.',
 'Our latency SLO promises p95 TTFT under 600 ms on shared pools, but today we only record total request duration. A 2,000-token answer and a 20-token answer look the same on the dashboard, so the team cannot tell whether a slow week came from queueing, prefill or decoding.',
 'Build a small FastAPI service with POST /v1/completions that streams tokens as server-sent events. Stub the model with a FakeModel class: it sleeps 2 ms per prompt token (prefill) before the first token, then yields one token every 25 ms (decode); both values are configurable. Expose metrics in Prometheus text format at GET /metrics, using the prometheus_client library or a small hand-written exporter.',
 E'1. Record a histogram cognivo_ttft_seconds from request arrival to the first token written to the response, labelled by model only.\n2. Record a histogram cognivo_inter_token_seconds for the gap between consecutive tokens.\n3. Record a counter cognivo_output_tokens_total and a histogram of total request duration.\n4. Choose bucket boundaries that resolve the 600 ms SLO (for example 0.05, 0.1, 0.2, 0.4, 0.6, 0.8, 1.2, 2, 5 seconds) and explain them in the README.\n5. Never put the API key, prompt text or request id into a metric label.',
 120, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 10);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000001', 'A test streams a request with a 100-token prompt through the FakeModel and asserts the TTFT observation is within 20% of the configured prefill time.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000001', 'GET /metrics exposes cognivo_ttft_seconds, cognivo_inter_token_seconds and cognivo_output_tokens_total with a model label and no per-request labels.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000001', 'TTFT is measured to the first token written to the client, not the first token produced by the model, and the PR explains the difference.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000001', 'Bucket boundaries include 0.6 seconds so the SLO threshold can be read directly from the histogram.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000001', 'Label cardinality is how metrics systems fall over. One label per model is fine; one label per API key is 40,000 time series.', 'SRE', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000001', 'Start the TTFT clock when the request body has been parsed and say so in the README. Queue time before that is measured by the gateway.', 'Staff Engineer', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000001', 'PULL_REQUEST', 'Open a pull request with the instrumented service and a README describing each metric.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000001', 'TESTS_PASSING', 'Unit tests for the metric observations pass in CI.');

-- COG-204 (BEGINNER)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8004-500000000002', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8004-200000000002', '0c000000-0000-4000-8004-400000000002',
 'COG-204: Reject invalid generation parameters at the gateway before they reach a GPU',
 'Validate completion requests in the Rust gateway and return a structured 400 error, instead of letting a serving worker fail after the request has been scheduled.',
 'About 3% of requests on the shared pools fail inside the serving worker because max_tokens exceeds the model''s context window or temperature is out of range. Each of these still waits in the batch queue and takes a scheduling slot, and the customer gets an opaque 500 after several seconds.',
 'Build an Axum service with POST /v1/completions that accepts JSON with model, prompt, max_tokens, temperature, top_p and stop. Model limits come from a static registry (for example cognivo-8b with an 8,192-token context and cognivo-70b with 32,768). Stub the tokenizer with a function that counts whitespace-separated words times 1.3, rounded up, behind a Tokenizer trait so the real tokenizer can replace it later.',
 E'1. Reject unknown models with 404 and error code model_not_found.\n2. Reject requests where prompt_tokens + max_tokens exceeds the context window, with code context_length_exceeded and both numbers in the message.\n3. Enforce 0 <= temperature <= 2, 0 < top_p <= 1, and at most 4 stop sequences of at most 32 bytes each.\n4. Return every error as JSON { error: { code, message, param } }.\n5. Forward valid requests to an Upstream trait; tests use a mock to prove invalid requests never reach it.',
 150, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 20);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000002', 'Table-driven tests cover each rule, including the exact boundary where prompt_tokens + max_tokens equals the context window (accepted).', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000002', 'Invalid requests never reach the upstream; a test uses a mock that fails if it is called.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000002', 'Every rejection uses the { error: { code, message, param } } body shape.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000002', 'The tokenizer sits behind a trait so the stub can be swapped without changing validation code.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000002', 'Do not truncate the prompt to make it fit. Silent truncation changes the answer, and customers will blame the model.', 'Product Manager', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000002', 'PULL_REQUEST', 'Open a pull request with the validation layer and its tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000002', 'TESTS_PASSING', 'cargo test passes in CI.');

-- COG-207 (BEGINNER)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8004-500000000003', 'c0000000-0000-0000-0000-000000000004', '0c000000-0000-4000-8004-200000000001', '0c000000-0000-4000-8004-400000000001',
 'COG-207: Stop splitting multi-byte characters across server-sent event frames',
 'Fix the token streaming encoder so every SSE data frame contains valid UTF-8 and every stream ends with exactly one terminal event.',
 'Customers building Yoruba, Amharic and emoji-heavy chat apps report replacement characters in the middle of answers. The model emits byte-level tokens, so one character such as an accented Yoruba vowel or an emoji can span two or three tokens, and we currently decode and flush each token on its own.',
 'In a FastAPI service, stub the model with a FakeByteModel that yields raw byte chunks and deliberately splits multi-byte UTF-8 sequences across chunks. The streaming endpoint emits frames of the form data: {"delta": "...", "index": n} followed by a blank line, and finishes with data: [DONE].',
 E'1. Use an incremental UTF-8 decoder so incomplete byte sequences are held until the next chunk completes them.\n2. Never emit an empty delta frame.\n3. At end of stream, flush held bytes; if they are still incomplete, emit one U+FFFD and increment a counter (never log the text).\n4. Emit exactly one terminal frame: data: [DONE] on success, or an event: error frame with a code on failure, never both.\n5. Set Content-Type: text/event-stream and Cache-Control: no-cache.',
 120, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 30);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000003', 'A test feeds a three-byte character split across three chunks and asserts the client receives it intact in a single delta.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000003', 'A test with emoji and Yoruba text round-trips byte for byte when all deltas are concatenated.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000003', 'Every stream in the tests ends with exactly one terminal frame, including the error path.', 'MANUAL', 3);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000003', 'Count tokens from the model, not characters in the deltas. Billing must not change because of how we group bytes into frames.', 'Staff Engineer', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000003', 'PULL_REQUEST', 'Open a pull request with the encoder fix and a regression test for the split-character case.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000003', 'TESTS_PASSING', 'pytest passes in CI.');

-- COG-212 (INTERMEDIATE)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8004-500000000004', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8004-200000000002', '0c000000-0000-4000-8004-400000000002',
 'COG-212: Add per-key tokens-per-minute rate limits with reservation and refund',
 'Replace the requests-per-minute limiter in the gateway with two token buckets per API key: requests per minute and tokens per minute.',
 'One customer running a batch summarisation job at 60 requests per minute with 6,000-token prompts used 70% of the shared 8B pool last Tuesday, while a customer sending 600 short chat requests a minute was throttled. Request counts do not describe GPU cost; tokens do.',
 'Build on an Axum gateway (your COG-204 service or a new one). Implement a RateLimiter trait with an in-memory implementation. The cost of a request is not known until it finishes, so reserve prompt_tokens + max_tokens at admission and refund the unused part when the stream ends. Stub the upstream with a fake that streams a configurable number of tokens.',
 E'1. Each key has rpm and tpm limits loaded from config; buckets refill continuously, not at minute boundaries.\n2. At admission, take 1 from the request bucket and prompt_tokens + max_tokens from the token bucket; if either is short, return 429 with a Retry-After header computed from the refill rate.\n3. When the stream ends (success, error or client disconnect), refund max_tokens minus the output tokens actually produced.\n4. Return x-ratelimit-remaining-requests and x-ratelimit-remaining-tokens headers.\n5. Reject immediately, with a clear message, a request whose reservation alone exceeds the key''s tpm.',
 300, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 40);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000004', 'A test with an injectable clock shows the token bucket refilling at tpm/60 tokens per second.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000004', 'A test shows a request that reserves 1,000 tokens and produces 200 returns 800 tokens to the bucket, including when the client disconnects.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000004', 'A concurrency test with at least 100 tasks never lets a bucket go negative.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000004', 'Retry-After is a whole number of seconds and correct to within one second in tests.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000004', 'Use a monotonic clock. A wall-clock jump during NTP correction once refilled every bucket on a gateway node at once.', 'SRE', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000004', 'Keep the store behind the trait. We will move to a shared store for cross-node limits later, and the refund path is what usually breaks in that move.', 'Staff Engineer', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000004', 'PULL_REQUEST', 'Open a pull request with the limiter, the refund path and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000004', 'TESTS_PASSING', 'cargo test passes in CI, including the concurrency test.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000004', 'DOCUMENTATION', 'README explains why reservations use max_tokens and what that means for customers who always send the maximum.');

-- COG-215 (INTERMEDIATE)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8004-500000000005', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8004-200000000001', '0c000000-0000-4000-8004-400000000001',
 'COG-215: Batch concurrent requests inside a bounded batching window',
 'Add a request batcher to the serving worker that groups concurrent requests into one forward pass, bounded by batch size and a maximum wait time.',
 'On the 8B pool each request currently runs alone, so a GPU that could decode 16 sequences at once runs one at a time. Throughput is a quarter of what the hardware allows, and queueing in busy hours pushes p95 TTFT to 910 ms.',
 'Use asyncio in a FastAPI service. Stub the GPU with FakeBatchModel.step(batch), which sleeps 20 ms + 2 ms per sequence and returns one token per sequence. Requests enter an asyncio.Queue and a single batcher task forms batches. In this ticket a batch is decoded to completion together; iteration-level scheduling comes later in COG-235.',
 E'1. Dispatch a batch when it reaches max_batch_size (default 16) or when the oldest waiting request has waited max_wait_ms (default 8 ms), whichever comes first.\n2. Each request still receives its own token stream; tokens are routed back by sequence id.\n3. Drop a request from the batch if its client has gone away before dispatch.\n4. Expose batch size and queue wait as histograms.\n5. Include a load script that sends 40 requests per second for 30 seconds and prints p50/p95 TTFT and total tokens per second for max_wait_ms of 0, 8 and 25.',
 300, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 50);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000005', 'A test with 16 simultaneous requests shows a single model step call with batch size 16.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000005', 'A test with a single request shows it dispatched after max_wait_ms, not held indefinitely.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000005', 'No request receives another request''s tokens in a mixed-batch test.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000005', 'The PR includes the load script output and a recommended max_wait_ms, stating the TTFT versus throughput trade-off.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000005', 'The window adds latency to every request in a quiet period. Measure p50 at low load as well as throughput at high load before you pick a default.', 'Staff Engineer', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000005', 'PULL_REQUEST', 'Open a pull request with the batcher, tests and load script results.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000005', 'TESTS_PASSING', 'pytest passes in CI.');

-- COG-219 (INTERMEDIATE)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8004-500000000006', 'c0000000-0000-0000-0000-000000000004', '0c000000-0000-4000-8004-200000000001', '0c000000-0000-4000-8004-400000000001',
 'COG-219: Cancel generation and free its batch slot when a client disconnects mid-stream',
 'When a client closes the connection during a streamed completion, stop generating for that sequence, release its resources and bill only the tokens that were delivered.',
 'Chat apps cancel streams constantly: users press stop, switch screens or lose mobile signal. Today the serving worker keeps decoding to max_tokens for a client that is gone. Sampling shows 18% of decode steps on the shared pool are for disconnected clients, and those tokens are billed to customers who never received them.',
 'Extend your batching service from COG-215 or build a minimal streaming worker with a FakeModel that yields tokens. Starlette exposes request.is_disconnected(), and a cancelled StreamingResponse raises asyncio.CancelledError inside the generator. Model resources with a FakeKVPool: each active sequence holds one batch slot and ceil(tokens / 16) KV blocks.',
 E'1. Detect a disconnect within one decode step (at most 50 ms with the default fake).\n2. Remove the sequence from the running batch without disturbing the other sequences.\n3. Release its batch slot and KV blocks exactly once, even when disconnect and normal completion race.\n4. Emit a usage event with status cancelled and the number of output tokens actually streamed to the client.\n5. Count cancellations with a metric labelled by reason (client_disconnect, timeout).',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 60);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000006', 'A test disconnects after 10 tokens and asserts generation stops within one step and the KV pool returns to its starting free count.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000006', 'A test racing disconnect against the final token never double-frees blocks, checked through the pool''s free count.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000006', 'The usage event for a cancelled stream reports streamed tokens, not max_tokens.', 'MANUAL', 3);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000006', 'Tokens generated but never flushed to a dead socket were not delivered. Decide whether we bill them, write the decision down and test it.', 'Product Manager', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000006', 'The release belongs in a try/finally around the generator. Do not rely on garbage collection to free GPU resources.', 'Senior Engineer', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000006', 'PULL_REQUEST', 'Open a pull request with cancellation handling and the race test.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000006', 'TESTS_PASSING', 'pytest passes in CI.');

-- COG-223 (INTERMEDIATE)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8004-500000000007', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8004-200000000003', '0c000000-0000-4000-8004-400000000003',
 'COG-223: Build an idempotent usage-event aggregator for per-minute billing',
 'Write the Go metering worker that consumes usage events, deduplicates them by request_id and maintains per-key, per-model, per-minute usage and cost aggregates.',
 'Invoices are built from per-minute usage aggregates. Usage events are delivered at least once, and redelivery after worker restarts or consumer rebalances is normal. Any double count is an overcharge, and one overcharge dispute costs more support time than a month of that customer''s usage.',
 'Build a Go 1.23 service. Put the consumer behind an interface EventSource { Next(ctx) (UsageEvent, Offset, error); Commit(Offset) error } and ship an in-memory implementation that can replay from any offset. Events carry request_id, api_key_id, model, input_tokens, output_tokens, status and finished_at. Use PostgreSQL (via docker-compose) or SQLite. Prices are per 1k tokens per model, separate for input and output, in a price table with an effective_from time.',
 E'1. Store each processed request_id once, enforced by a unique constraint, not an application check.\n2. In one database transaction, insert the request_id and add its tokens and cost to the aggregate row for (api_key_id, model, minute).\n3. Compute cost in integer micro-units using the price effective at finished_at; never use floats for money.\n4. Commit the consumer offset only after the database transaction commits.\n5. Provide a rebuild command that recomputes aggregates for a time range from the processed events.',
 300, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 70);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000007', 'A test replays the same 1,000 events three times and the aggregates equal a single pass.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000007', 'A test stops the worker between the database commit and the offset commit and shows no double count after restart.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000007', 'A unit test computes the exact micro-unit cost of 1,500 input and 500 output tokens at stated prices.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000007', 'A price change at 12:00 applies to events finished at or after 12:00 and not before.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000007', 'At-least-once delivery plus an idempotent write gives you effectively-once. You do not need distributed transactions.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000007', 'Finance reconciles invoices against gateway token counts every week. Keep request_id on every processed row so a disputed request can be traced.', 'Product Manager', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000007', 'PULL_REQUEST', 'Open a pull request with the worker, schema migration and replay tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000007', 'TESTS_PASSING', 'go test ./... passes in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000007', 'ARCHITECTURE_REVIEW', 'Explain in the PR why the offset commit comes after the database commit and what happens when it fails.');

-- COG-226 (INTERMEDIATE)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8004-500000000008', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8004-200000000002', '0c000000-0000-4000-8004-400000000002',
 'COG-226: Route model aliases to healthy pools with fallback only before the first token',
 'Add health-aware routing to the gateway so a model alias maps to weighted serving pools, and failing pools are skipped until they recover.',
 'The cognivo-70b alias is served from two pools in different data centres. When one pool''s workers restart, about half of requests fail for several minutes even though the other pool has spare capacity. Customers on the latency SLO see these as hard errors.',
 'Implement a ModelRouter in Rust with a static config: alias -> list of pools with weights, model revision and tokenizer id. Each pool is a stub upstream that tests can make fail, time out or succeed. Track health with a per-pool circuit breaker (closed, open, half-open). Pools are interchangeable only if they serve the same model revision and tokenizer.',
 E'1. Pick a pool by weight among pools whose breaker is closed or half-open.\n2. Open a breaker after 5 consecutive failures or a 50% error rate over the last 20 requests; move to half-open after 10 seconds and allow one probe request.\n3. On a connection error or 503 before any token has been sent, retry once on the next eligible pool.\n4. Once the first token has been forwarded to the client, never retry; end the stream with an error event.\n5. Refuse to fall back to a pool whose model revision or tokenizer differs, and log the refusal.',
 330, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 80);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000008', 'A test with pool_a failing shows traffic moving to pool_b after the breaker opens, and returning after a successful half-open probe.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000008', 'A test where the upstream fails after 3 tokens shows no retry and a single error event to the client.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000008', 'A test with mismatched tokenizers proves fallback is refused.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000008', 'Breaker state transitions are exposed as a metric per pool.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000008', 'A retry after the first token makes the client receive two different beginnings of the same answer. That is worse than an error.', 'Staff Engineer', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000008', 'PULL_REQUEST', 'Open a pull request with the router, breaker and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000008', 'TESTS_PASSING', 'cargo test passes in CI.');

-- COG-231 (ADVANCED)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8004-500000000009', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8004-200000000001', '0c000000-0000-4000-8004-400000000001',
 'COG-231: Build a paged KV-cache block allocator with prefix sharing and LRU eviction',
 'Implement the block manager that allocates the attention key/value cache in fixed-size blocks, shares blocks between sequences with identical prefixes and evicts unused prefix blocks in least-recently-used order.',
 'Much of our traffic repeats long system prompts: one coding-assistant customer sends the same 1,800-token prefix on every request. Today each request recomputes and stores its own copy, so prefill dominates TTFT and the KV-cache fills with duplicates long before the GPU is busy.',
 'Model GPU memory as a pool of N blocks (for example 2,048), each holding 16 tokens. You do not need real tensors: a block is an id with a reference count, a hash and a last-used time. Implement it in Python with a clear interface: allocate(seq_id, token_ids) returns a block table and the number of cached prompt tokens, append_token(seq_id, token) and free(seq_id). The C++ runtime reads the block table; your code owns the bookkeeping.',
 E'1. A full block''s identity is the hash of its parent block''s hash plus its 16 token ids, so equal prefixes produce equal block chains.\n2. On allocate, reuse existing full blocks that match the prefix and increment their reference counts; report how many prompt tokens were cache hits so prefill can skip them.\n3. Partially filled last blocks are never shared; when one fills up it gets its hash and becomes shareable.\n4. On free, decrement reference counts; blocks at zero stay cached and become eviction candidates.\n5. When free blocks run out, evict zero-reference blocks in LRU order; if none exist, raise OutOfBlocks for the scheduler to handle.\n6. Expose used blocks, cached-but-unused blocks and the prefix hit rate.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 90);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000009', 'A test with two sequences sharing a 64-token prefix shows 4 shared blocks with reference count 2 and a cache-hit count of 64 for the second sequence.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000009', 'A randomised test of allocate, append and free operations never leaks blocks and never evicts a block with a non-zero reference count.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000009', 'A deterministic test with an injected clock shows eviction in least-recently-used order.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000009', 'OutOfBlocks is raised only when every block has a non-zero reference count.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000009', 'In this design prefix blocks are shared across API keys. Keep block hashing in one function: a security review may require per-tenant namespaces, and that should be a one-line change.', 'Security Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000009', 'Most bugs here are in reference counting at the moment a sequence''s partial block fills up and becomes shareable. Test that path first.', 'Principal Engineer', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000009', 'PULL_REQUEST', 'Open a pull request with the allocator and its tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000009', 'TESTS_PASSING', 'pytest passes in CI, including the randomised test.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000009', 'ARCHITECTURE_REVIEW', 'Describe the block identity scheme and the bookkeeping memory per block in the PR.');

-- COG-235 (ADVANCED)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8004-500000000010', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8004-200000000001', '0c000000-0000-4000-8004-400000000001',
 'COG-235: Replace window batching with an iteration-level scheduler that admits by free KV blocks',
 'Build a continuous batching scheduler that adds and removes sequences between decode steps, admits new work only when the KV-cache can hold it, and preempts in a bounded way when it cannot.',
 'With window batching, a batch runs until its longest sequence finishes, so one 2,000-token answer holds 15 finished short answers hostage while new requests wait. Concurrency is also a fixed max_num_seqs value chosen by hand per model, which is either too low (idle GPU) or too high (memory pressure) depending on that day''s prompt lengths.',
 'Reuse the block allocator from COG-231, or a simplified pool with the same interface. Stub the model with FakeModel.step(running), which sleeps 20 ms + 2 ms per running sequence and yields one token per sequence; prefill of a newly admitted sequence costs 0.5 ms per uncached prompt token. The scheduler loop is: choose sequences, step, stream tokens, retire finished sequences, repeat.',
 E'1. Between steps, retire finished sequences and admit waiting ones in FIFO order while the allocator can reserve blocks for their prompt and still keep a watermark of free blocks (default 5%).\n2. When a running sequence cannot get a block for its next token, preempt the most recently admitted sequence: free its blocks and requeue it at the front of the queue for recompute.\n3. Cap preemptions per sequence at 3; after that it fails with a clear error event instead of looping.\n4. Expose running sequences, waiting queue depth, preemptions per minute and KV-cache utilisation.\n5. Provide a benchmark comparing this scheduler with COG-215 window batching on a mixed workload (80% short, 20% long answers), reporting p95 TTFT and tokens per second.',
 480, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 100);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000010', 'A test shows a new request admitted and streaming while a long sequence is still decoding.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000010', 'A test that exhausts KV blocks shows the newest sequence preempted, requeued and eventually completed with correct output.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000010', 'A sequence preempted three times fails with an error event; no sequence loops forever.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000010', 'The PR includes benchmark numbers and explains the watermark choice.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000010', 'Preempt the newest sequence, not the oldest. The oldest has the most work invested and is closest to finishing.', 'Principal Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000010', 'Preemptions per minute is the number that tells on-call a pool is oversubscribed. Make it cheap to scrape and easy to find.', 'SRE', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000010', 'PULL_REQUEST', 'Open a pull request with the scheduler, tests and benchmark.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000010', 'TESTS_PASSING', 'pytest passes in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000010', 'ARCHITECTURE_REVIEW', 'Explain the admission rule and preemption policy, and what metrics would show them misbehaving in production.');

-- COG-238 (ADVANCED)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8004-500000000011', 'c0000000-0000-0000-0000-000000000003', '0c000000-0000-4000-8004-200000000003', '0c000000-0000-4000-8004-400000000003',
 'COG-238: Place model replicas on GPU nodes by memory with rack spreading and safe drains',
 'Write the placement scheduler in the control plane that decides which GPU nodes run each model replica, respects GPU memory, spreads replicas across racks and supports draining a node.',
 'Replicas are placed by hand today. Twice this quarter all replicas of a dedicated customer deployment sat on one node, and a single driver upgrade took that deployment offline. Meanwhile 23% of GPU memory across the fleet is stranded in fragments too small for any replica.',
 'Build a Go package with a pure function Place(nodes []Node, deployments []Deployment, current []Assignment) (Plan, error) and a small HTTP API around it. A Node has GPUs (each with memory in GB), a rack and labels. A Deployment needs replicas, gpus_per_replica, weights_gb and kv_reserve_gb per GPU. No Kubernetes is needed: nodes come from a JSON fixture.',
 E'1. A replica fits on a node only if it gets gpus_per_replica GPUs on that node, each with free memory of at least weights_gb / gpus_per_replica + kv_reserve_gb.\n2. Spread a deployment''s replicas across racks, and never put two on the same node if another node fits.\n3. Prefer best fit (least leftover memory) to reduce fragmentation, and report fragmentation before and after.\n4. Plans are minimal: keep existing valid assignments and move only what must move.\n5. Drain(node) produces a step-by-step plan that never leaves a deployment below replicas - 1.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 110);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000011', 'Fixture tests cover fit, rack spreading and best-fit choices against expected plans.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000011', 'Running Place twice on the same input produces the same plan.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000011', 'A drain test shows no deployment below replicas - 1 at any step.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000011', 'When a deployment cannot be placed, the error names the deployment and the scarcest resource.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000011', 'Determinism matters more than optimality here. Operators need to read a plan, diff it and trust it.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000011', 'kv_reserve_gb is not optional headroom. Without it a replica fits on paper and then cannot batch more than a couple of sequences.', 'Principal Engineer', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000011', 'PULL_REQUEST', 'Open a pull request with the placement package, API and fixtures.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000011', 'TESTS_PASSING', 'go test ./... passes in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000011', 'ARCHITECTURE_REVIEW', 'Explain the placement heuristic, its known worst cases and why it is good enough for now.');

-- COG-242 (ADVANCED)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8004-500000000012', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8004-200000000003', '0c000000-0000-4000-8004-400000000003',
 'COG-242: Page on time-to-first-token SLO burn rate instead of static latency thresholds',
 'Build an SLO evaluator in Go that computes error-budget burn rates for the TTFT SLO from request events and decides when to page and when to open a ticket.',
 'Our SLO is that 95% of streamed requests per model pool get their first token within 600 ms, measured over 28 days. The current alert fires whenever p95 crosses 600 ms for 5 minutes. Last month it paged on-call 41 times for blips that cost almost no budget, and missed a slow 9-hour degradation that used 30% of it.',
 'Consume request events (pool, ttft_ms, finished_at, first_token_sent) from an in-memory source or a JSONL file. Keep per-pool good and bad counts in 1-minute buckets in a ring buffer so long windows are cheap. Output alerts as structured log lines and on GET /alerts; no paging integration is needed.',
 E'1. A request is bad if ttft_ms > 600 or it ended without a first token; the error budget is 5% of requests.\n2. Compute burn rate = bad fraction / 0.05 over 5m, 30m, 1h and 6h windows.\n3. Page when burn rate exceeds 14.4 over both 1h and 5m, or 6 over both 6h and 30m; open a ticket when it exceeds 1 over 6h.\n4. A window with fewer than 100 requests for a pool does not trigger alerts.\n5. Alerts resolve when the short window drops below its threshold, and the evaluator rebuilds its state after a restart by replaying the last 6 hours of events.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 120);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000012', 'Replaying a synthetic 10-minute total outage pages within 5 minutes.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000012', 'Replaying a slow degradation at 2x burn opens a ticket and does not page.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000012', 'A two-minute spike that uses under 1% of the monthly budget does not page.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000012', 'Memory use is constant in the number of events: the evaluator stores bucketed counts, not raw events.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000012', 'The short window is what makes an alert resolve soon after a fix. Without it, a page stays red for an hour after recovery.', 'SRE', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000012', 'PULL_REQUEST', 'Open a pull request with the evaluator and replay tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000012', 'TESTS_PASSING', 'go test ./... passes in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8004-500000000012', 'DOCUMENTATION', 'README explains each threshold in terms of how much budget is spent before the alert fires.');

-- ============================================================
-- Production incidents
-- ============================================================

INSERT INTO incident_scenarios (id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives) VALUES
('0c000000-0000-4000-8004-600000000001', '0c000000-0000-4000-8004-000000000001', '0c000000-0000-4000-8004-300000000001',
 'INCIDENT COG-INC-117: p95 time-to-first-token on the 70B pool jumps from 450 ms to 11 s',
 'PERFORMANCE_DEGRADATION', 'SEV_2',
 'From 14:20 SAST, p95 time-to-first-token on the cognivo-70b shared pool rose from about 450 ms to 11.2 s and output tokens per second per GPU fell by more than half. GPU utilisation dashboards show the GPUs 97% busy. A growing share of streams end with a timeout error after 30 s without a single token.',
 'About 38% of cognivo-70b requests breach the 600 ms TTFT SLO and 6% time out completely. Two enterprise customers on the latency SLO have opened priority tickets. The 8B pool is unaffected.',
 'Serving release v3.14.0 raised max_num_seqs on the 70B pool from 64 to 256 to use apparent GPU headroom, without increasing the KV-cache block budget. The scheduler admits up to 256 sequences, the KV-cache fills to 100%, and running sequences can no longer get blocks for their next token. The scheduler preempts them in RECOMPUTE mode and re-runs their prefill when they are readmitted, over and over. The GPUs stay busy recomputing prefill that is thrown away, so useful throughput collapses and new requests queue. Arrival rate did not change, and the gateway tokenizer deploy was a no-op.',
 'Roll back the 70B pool config to max_num_seqs=64 (or roll back serving v3.14.0) and confirm preemptions per minute fall to near zero and KV-cache utilisation drops below about 90%. While the pool drains its backlog, shed or queue excess traffic at the gateway. The permanent fix is admission control based on free KV blocks with a cap on preemptions per sequence (COG-235).',
 '0c000000-0000-4000-8004-500000000010',
 'Reading GPU utilisation critically (busy is not the same as productive), connecting KV-cache pressure to preemption and recompute, correlating a configuration change with a latency regression, and ruling out a coincident deploy.');

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8004-600000000001', 'METRICS', 'cognivo-70b pool, 13:50-15:00 SAST',
 E'time   p95_ttft_ms  running_seqs  waiting  kv_cache_util  preemptions/min  gpu_util  out_tok/s/gpu\n13:50          452            58        3          71.0%                0       88%          1,940\n14:10          441            61        2          74.2%                0       89%          1,985\n14:20          618           143        4          96.1%               35       95%          1,710\n14:25        2,930           231       41          99.7%              820       97%          1,120\n14:40        9,870           255      188          99.9%            1,640       97%            790\n15:00       11,240           256      214          99.9%            1,855       97%            760\n\nprefill tokens recomputed per minute: 0 at 14:10, 4.1M at 15:00\nGPU memory used: 79.1 / 80 GB on all workers at every sample', 1),
('0c000000-0000-4000-8004-600000000001', 'LOGS', 'serving-worker-70b-07 scheduler log',
 E'2026-10-14 14:24:51.102 WARN  scheduler  seq=7f3a1 preempted mode=RECOMPUTE reason=no_free_kv_blocks free_blocks=0 running=231\n2026-10-14 14:24:51.140 WARN  scheduler  seq=9c022 preempted mode=RECOMPUTE reason=no_free_kv_blocks free_blocks=0 running=230\n2026-10-14 14:24:51.188 INFO  scheduler  seq=7f3a1 readmitted prompt_tokens=3912 cached_tokens=0 preempt_count=4\n2026-10-14 14:24:51.240 WARN  scheduler  seq=7f3a1 preempted mode=RECOMPUTE reason=no_free_kv_blocks free_blocks=0 running=231\n2026-10-14 14:24:52.006 INFO  tokenizer  vocab revision r2026.10 loaded (checksum unchanged)\n2026-10-14 14:25:30.512 ERROR stream     seq=51be0 stream timeout after 30000 ms tokens_sent=0\n\n[preempted mode=RECOMPUTE warnings in the last 30 minutes: 112,400]', 2),
('0c000000-0000-4000-8004-600000000001', 'DEPLOYMENT_HISTORY', 'Recent deployments',
 E'14:12 SAST  serving v3.14.0 -> pool cognivo-70b\n            config: max_num_seqs 64 -> 256 ("raise concurrency to use idle GPU headroom")\n            config: kv_cache_blocks unchanged at 10,240\n14:05 SAST  gateway v2.31.2 -> all regions (tokenizer vocabulary file re-packaged, checksum identical)\n09:40 SAST  control-plane v1.18.0 (placement fixtures gain rack labels)\nyesterday   serving v3.13.4 -> pool cognivo-8b (log format change)', 3),
('0c000000-0000-4000-8004-600000000001', 'QUEUE_INFO', 'Gateway request queue route.cognivo-70b',
 E'                13:50    14:30    15:00\ndepth               3      102      214\noldest_wait      0.2s    18.4s    27.9s\nenqueue/s          21       23       22\ndequeue/s          21       14        9\n\nArrival rate is flat (21-23 requests per second). The drain rate fell.', 4);

INSERT INTO incident_scenarios (id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives) VALUES
('0c000000-0000-4000-8004-600000000002', '0c000000-0000-4000-8004-000000000001', '0c000000-0000-4000-8004-300000000002',
 'INCIDENT COG-INC-121: Customers billed for up to 1.4x the tokens they used',
 'DATA_INCONSISTENCY', 'SEV_2',
 'Three customers report that their usage dashboard shows more output tokens than their own logs. For 2026-10-19, output tokens in the usage ledger exceed gateway-counted tokens by about 38% between 02:00 and 05:10 UTC; outside that window the two match.',
 'Draft invoices for 1,140 API keys include overcharges for that window. The month-end invoice run is due in 9 days, and per-token billing only works if customers trust the numbers.',
 'Ledger migration 0042 replaced the unique index on processed_events(request_id) with a non-unique index to speed up inserts, removing the only guard against double counting. Minutes later, metering-worker v0.22.0 lowered the memory limit from 1Gi to 512Mi, and the workers were OOM-killed repeatedly. Each kill triggered a consumer group rebalance, and partitions resumed from the last committed offset, redelivering events that had already been processed. Without the unique index every redelivered event was inserted again and added to the aggregates again. The overcount stopped when on-call restored the memory limit at 05:08. Higher API traffic from a customer campaign was a coincidence: gateway counts rose too.',
 'Pause invoice generation for affected keys. Keep the memory limit at 1Gi to stop the restart loop. Deduplicate processed_events by request_id, recreate the unique index, rebuild per-minute aggregates for 02:00-05:10 from the deduplicated events, and verify them against gateway counts. Tell affected customers before invoices go out. The permanent fix is an aggregator whose idempotency is enforced by a unique constraint inside the same transaction as the aggregate update (COG-223).',
 '0c000000-0000-4000-8004-500000000007',
 'Treating at-least-once delivery as normal, finding where idempotency was supposed to be enforced, correlating two near-simultaneous changes, and planning a data repair that can be verified against an independent count.');

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8004-600000000002', 'METRICS', 'Ledger vs gateway output tokens, 2026-10-19 UTC',
 E'hour   gateway_output_tokens  ledger_output_tokens  ratio  api_requests\n00:00                  41.2M                 41.2M   1.00         182k\n01:00                  39.8M                 39.8M   1.00         176k\n02:00                  44.1M                 61.0M   1.38         195k\n03:00                  43.5M                 59.9M   1.38         193k\n04:00                  46.0M                 63.2M   1.37         204k\n05:00                  47.3M                 51.1M   1.08         209k\n06:00                  48.9M                 48.9M   1.00         216k\n\nNote: API traffic is up 12% week over week after a customer launch campaign.', 1),
('0c000000-0000-4000-8004-600000000002', 'QUEUE_INFO', 'Consumer group metering-v2 on topic usage-events',
 E'02:03  rebalance: member metering-0 left (container killed, exit code 137)\n02:03  partitions 0-11 reassigned; consumers resume from last committed offsets\n02:19  rebalance: member metering-1 left (exit code 137)\n02:34  rebalance: member metering-0 left (exit code 137)\n...\n05:06  rebalance: member metering-2 left (exit code 137)\n\nrebalances 02:00-05:10: 14\nevents re-read after offset rewinds: 9,812,330\ncurrent lag: 0', 2),
('0c000000-0000-4000-8004-600000000002', 'DATABASE_INFO', 'Usage ledger checks',
 E'> SELECT count(*) - count(DISTINCT request_id) AS duplicates\n  FROM processed_events\n  WHERE finished_at >= ''2026-10-19 02:00'' AND finished_at < ''2026-10-19 05:10'';\n duplicates\n ------------\n  9,811,904\n\n> SELECT indexname, indexdef FROM pg_indexes WHERE tablename = ''processed_events'';\n processed_events_pkey      UNIQUE btree (id)\n processed_events_req_idx   btree (request_id)\n processed_events_key_min   btree (api_key_id, minute)', 3),
('0c000000-0000-4000-8004-600000000002', 'DEPLOYMENT_HISTORY', 'Recent changes',
 E'2026-10-19 01:52 UTC  ledger migration 0042: drop unique processed_events_request_id_key, add non-unique processed_events_req_idx ("insert throughput")\n2026-10-19 01:58 UTC  metering-worker v0.22.0: memory limit 1Gi -> 512Mi ("cost reduction")\n2026-10-19 05:08 UTC  metering-worker memory limit reverted to 1Gi by on-call after OOM alerts\n2026-10-18 16:30 UTC  gateway v2.31.1: usage event schema adds optional cached_tokens field', 4);

-- ============================================================
-- Architecture decision
-- ============================================================

INSERT INTO decision_scenarios (id, company_id, title, category, business_context, engineering_context, problem,
    current_architecture, constraints, available_evidence, decision_options, affected_systems, relevant_competencies, difficulty, industry) VALUES
('0c000000-0000-4000-8004-700000000001', '0c000000-0000-4000-8004-000000000001',
 'Prefix caching across tenants: one shared KV-cache or per-tenant isolation?',
 'TRADE_OFF',
 'Prefix caching cut median TTFT on the 8B pool by 38% in testing, because many customers send long, repeated system prompts. Two banking customers in the enterprise pipeline asked in security review whether their prompts could influence, or be observed by, other tenants. Losing them would cost the largest contract of the year; shipping prefix caching late would cost the latency SLO for everyone.',
 'A KV block''s identity is a hash of its parent block''s hash and its 16 token ids. If the cache is shared across tenants, a request that reuses a cached prefix gets its first token measurably sooner (about 180 ms for a 2,000-token prefix). In principle, someone who can guess another tenant''s prompt prefix could confirm the guess from timing. Blocks hold attention keys and values, not text, and no tenant can read another tenant''s blocks directly.',
 'Decide the sharing boundary for the prefix cache before it ships to the shared pools: shared across all tenants, isolated per tenant, or something in between. State how you would explain the decision to a bank''s security reviewer.',
 'API Gateway -> Model Router -> Serving Worker (continuous batching) -> KV-Cache Block Pool (per GPU, 10,240 blocks of 16 tokens). No prefix caching in production today; every request computes its own prefill.',
 'No tenant may be able to read another tenant''s prompt or completion. The p95 TTFT SLO of 600 ms must hold on shared pools. GPU memory is fixed: no extra hardware this quarter. The decision must be explainable in a one-page security note. Dedicated pools remain available but cost customers 4x the shared price.',
 'Test traffic on the 8B pool: prefix hit rate 61% when shared across tenants, 47% with per-tenant namespaces, 22% if only Cognivo-published prompt templates are shared. Median TTFT: 640 ms without caching, 395 ms shared, 455 ms per tenant. Timing difference for a cached 2,000-token prefix: about 180 ms, distinguishable over 20 repeated requests. 72% of cached prefix tokens come from the 30 largest tenants'' own system prompts.',
 '[{"id":"shared","label":"Share prefix blocks across all tenants","summary":"Highest hit rate and lowest TTFT; accept a timing side channel on guessable prefixes"},{"id":"per_tenant","label":"Namespace block hashes per tenant","summary":"Mix the tenant id into the block hash so only requests from the same tenant can hit its blocks"},{"id":"public_only","label":"Share only published templates, isolate the rest","summary":"Cross-tenant sharing limited to Cognivo-published system prompts; customer prefixes stay per tenant"},{"id":"opt_in","label":"Per tenant by default, shared by opt-in","summary":"Tenants can opt into the shared cache in exchange for a lower price per 1k tokens"}]',
 'Serving Worker, KV-Cache Block Pool, Model Router, API Gateway',
 'SECURITY,TRADE_OFF_REASONING,SYSTEM_DESIGN,COMMUNICATION',
 'SENIOR',
 'ARTIFICIAL_INTELLIGENCE');
