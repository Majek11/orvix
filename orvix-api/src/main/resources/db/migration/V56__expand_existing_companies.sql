-- ============================================================
-- V56: Expand the three original companies (PayFlow, StreamBox, MarketHub)
-- ============================================================
-- Each company gets the structure it was missing (teams, sprints, a second repository), ten new
-- published tickets (sequence 100..190, BEGINNER -> INTERMEDIATE -> ADVANCED), one new incident
-- and one new architecture decision scenario. It also backfills acceptance criteria and completion
-- requirements for PayFlow TASK-241 and TASK-242, which shipped without them (V13).
-- No existing rows are modified.

-- ============================================================
-- PayFlow (FinTech) — KK = 01
-- ============================================================

-- Fix: TASK-241 / TASK-242 had no acceptance criteria or completion requirements.
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'Repeating a charge request with the same Idempotency-Key within 24 hours returns the original status code and response body, and a test with a stubbed banking partner shows the partner was called exactly once.', 'MANUAL', 1),
(gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'Two concurrent requests with the same Idempotency-Key create exactly one transaction row; the second request either returns the first response or a 409 while the first is still in flight. A concurrency test proves it.', 'MANUAL', 2),
(gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'Reusing an Idempotency-Key with a different request body returns 422 and does not create a charge.', 'MANUAL', 3),
(gen_random_uuid(), 'b1000000-0000-0000-0000-000000000002', 'A scheduled reconciliation job selects only transactions in PENDING for more than 15 minutes, backed by a partial index on status = ''PENDING'' added in a migration.', 'MANUAL', 1),
(gen_random_uuid(), 'b1000000-0000-0000-0000-000000000002', 'For each stuck transaction the job queries the stubbed banking partner and moves it to SUCCEEDED or FAILED; an unknown or timed-out status leaves it PENDING with its reconciliation attempt count incremented.', 'MANUAL', 2),
(gen_random_uuid(), 'b1000000-0000-0000-0000-000000000002', 'Two job instances running at the same time never reconcile the same transaction twice (for example SELECT ... FOR UPDATE SKIP LOCKED), and a test demonstrates it.', 'MANUAL', 3);

INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'PULL_REQUEST', 'Open a pull request that adds Idempotency-Key handling to POST /api/v1/charge.'),
(gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'TESTS_PASSING', 'Replay, concurrent-duplicate and mismatched-body tests pass in CI.'),
(gen_random_uuid(), 'b1000000-0000-0000-0000-000000000002', 'PULL_REQUEST', 'Open a pull request with the reconciliation job, the partial index migration and its tests.'),
(gen_random_uuid(), 'b1000000-0000-0000-0000-000000000002', 'TESTS_PASSING', 'Reconciliation tests (success, failure, unknown status, concurrent runners) pass in CI.');

-- Sprints for the Identity and Notification teams (PayFlow already has three teams).
INSERT INTO sprints (id, team_id, title, goal, status, start_date, end_date) VALUES
('0c000000-0000-4000-8001-200000000001', '10000000-0000-0000-0000-000000000002', 'Merchant Access Sprint 6',
 'Ship scoped merchant API keys and per-merchant rate limits on the charge API without breaking existing integrations.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8001-200000000002', '10000000-0000-0000-0000-000000000003', 'Webhook Delivery Sprint 9',
 'Signed, retried and never-lost webhooks: every payment event reaches the merchant or lands in a dead-letter table we can replay.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14);

-- Second repository: the webhook dispatcher owned by the Notification team.
INSERT INTO repositories (id, product_id, name, language, framework) VALUES
('0c000000-0000-4000-8001-400000000001', '40000000-0000-0000-0000-000000000001', 'payflow-webhook-dispatcher', 'Kotlin 2.0', 'Ktor');

-- Tickets TASK-244 .. TASK-253
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8001-500000000001', 'c0000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
 'TASK-244: Log declined charges with a masked card reference',
 'Emit one structured log line and one counter increment for every declined charge, without ever writing card data.',
 'Merchant support cannot answer "why was my customer declined?" today because declines are logged as free text, sometimes with the full card number pasted in by a debug statement. That is both useless and a compliance problem.',
 'The transactions service receives a decline from the banking partner as a code plus message. Build a small Spring Boot service with POST /api/v1/charge backed by a stubbed partner client that can return approve or a configurable decline code. Logging uses SLF4J with a JSON encoder; metrics use Micrometer.',
 E'1. On every decline, log one JSON line with transaction_id, merchant_id, decline_code, partner, amount_minor, currency and card_ref.\n2. card_ref is the last four digits plus the card brand; the PAN, CVV and expiry never appear in logs.\n3. Increment a payments_declined_total counter tagged by decline_code and partner (no merchant_id tag, to keep cardinality bounded).\n4. Add a log-scrubbing filter that masks any 13-19 digit sequence that slips into a message.',
 120, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 100),

('0c000000-0000-4000-8001-500000000002', 'c0000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
 'TASK-245: Reject malformed amounts on the charge endpoint',
 'Validate charge amounts as integer minor units per currency before anything reaches the banking partner.',
 'A merchant sent 1500.50 for an NGN charge expecting naira; we treated it as 1500 kobo and charged 15 naira. Another sent a negative amount that reached the partner and came back as an opaque error. Both cost support time and merchant trust.',
 'POST /api/v1/charge takes amount and currency in the JSON body. PayFlow supports NGN and USD, both with two decimal places, and amounts are always integers in minor units (kobo, cents). The service is Java 21 / Spring Boot 3 with Bean Validation available.',
 E'1. amount must be a JSON integer; reject decimals, strings and nulls with 400 and error code invalid_amount.\n2. amount must be between 100 and the per-currency maximum (NGN 10,000,000.00 = 1,000,000,000 kobo; USD 25,000.00 = 2,500,000 cents).\n3. currency must be NGN or USD (uppercase ISO 4217); anything else returns 400 unsupported_currency.\n4. Error bodies follow the existing shape {"error": {"code", "message", "field"}}.',
 90, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 110),

('0c000000-0000-4000-8001-500000000003', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8001-200000000002', '0c000000-0000-4000-8001-400000000001',
 'TASK-246: Sign outbound webhooks with HMAC-SHA256',
 'Add a timestamped HMAC signature header to every merchant webhook so merchants can reject forged or replayed events.',
 'Merchants fulfil orders when they receive payment.succeeded. Today anyone who learns a merchant''s webhook URL can post a fake success event. Two merchants have asked for signatures before they go live.',
 'The dispatcher (Kotlin / Ktor) takes a payment event and POSTs it to the merchant''s endpoint with a Ktor HttpClient. Each merchant has a webhook secret stored in the merchants table (stub it with an in-memory repository). Use a fake merchant endpoint in tests.',
 E'1. Add header PayFlow-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>" using the merchant secret>.\n2. Sign the exact bytes sent; do not re-serialise the JSON after signing.\n3. Provide a small verify(secret, header, body, now, tolerance=300s) function merchants can copy, and test it against tampered body, wrong secret and old timestamp.\n4. Support two active secrets per merchant during rotation by emitting two v1 values.',
 150, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 120),

('0c000000-0000-4000-8001-500000000004', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8001-200000000001', '50000000-0000-0000-0000-000000000001',
 'TASK-247: Issue scoped merchant API keys',
 'Replace all-powerful merchant API keys with keys that carry explicit scopes and are stored only as hashes.',
 'Merchants give their reporting tools the same key that can create charges and refunds. A leaked analytics key could move money. The Zero-Trust Identity initiative requires least-privilege keys before we onboard larger marketplaces.',
 'Build the key issuance and verification path in the Spring Boot service: POST /api/v1/merchants/{id}/keys creates a key, and a request filter authenticates Authorization: Bearer <key> on the charge and refund endpoints. Use PostgreSQL (or Testcontainers) for the keys table.',
 E'1. Keys look like pf_live_<prefix 8 chars>_<secret 32 chars>; return the full key once at creation and never again.\n2. Store prefix, SHA-256 hash of the secret, scopes, merchant_id, created_at and revoked_at. Look keys up by prefix and compare hashes in constant time.\n3. Scopes: charges:write, refunds:write, transactions:read. POST /charge requires charges:write; a key without it gets 403 insufficient_scope.\n4. DELETE /keys/{prefix} revokes a key; revoked keys get 401 immediately.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 130),

('0c000000-0000-4000-8001-500000000005', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8001-200000000002', '0c000000-0000-4000-8001-400000000001',
 'TASK-248: Retry failed webhooks on a backoff schedule with a dead-letter table',
 'Retry merchant webhooks that fail or time out on a fixed backoff schedule, then park them in a dead-letter table that support can replay.',
 'When a merchant''s endpoint is down during a sale, webhooks are retried immediately three times and then dropped. Merchants then ship nothing for paid orders. Notification delivery must be at-least-once with a bounded, predictable retry window.',
 'The dispatcher consumes payment events and POSTs them to merchants. Model pending deliveries in a webhook_deliveries table (PostgreSQL or an in-memory repository behind an interface) and drive retries from a scheduler loop rather than sleeping inside the consumer.',
 E'1. Per-attempt HTTP timeout of 5 seconds; any non-2xx or timeout is a failure.\n2. Retry schedule: 1m, 5m, 30m, 2h, 6h, 24h (six retries), with up to 10% jitter.\n3. After the last failure, move the delivery to webhook_dead_letters with the last status code and error.\n4. POST /admin/webhooks/{id}/replay re-queues a dead-lettered delivery.\n5. A slow or failing merchant must never block deliveries to other merchants.',
 300, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 140),

('0c000000-0000-4000-8001-500000000006', 'c0000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
 'TASK-249: Support partial refunds without over-refunding',
 'Allow several partial refunds against a captured charge while guaranteeing their total never exceeds the captured amount.',
 'Marketplaces refund single items from multi-item orders. Today only full refunds exist, so support issues manual bank transfers for partial refunds, which are slow and unreconciled.',
 'Add POST /api/v1/charges/{id}/refunds to the transactions service. The banking partner refund call is stubbed. Refund requests also carry an Idempotency-Key, per the company constraint on mutation endpoints.',
 E'1. A refund has amount (minor units) and reason; the charge must be SUCCEEDED.\n2. The sum of non-failed refunds must never exceed the captured amount, even when two refund requests for the same charge arrive concurrently.\n3. Return 422 refund_exceeds_available with the remaining refundable amount when the limit would be passed.\n4. Charge status becomes PARTIALLY_REFUNDED or REFUNDED as appropriate.\n5. The Idempotency-Key replays the original refund response.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 150),

('0c000000-0000-4000-8001-500000000007', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8001-200000000001', '50000000-0000-0000-0000-000000000001',
 'TASK-250: Rate limit the charge API per merchant API key',
 'Apply a token-bucket rate limit per API key on payment endpoints and return a standard 429 with Retry-After.',
 'A merchant''s buggy retry loop sent 3,000 charge requests per second last month and pushed everyone''s latency over the 200ms SLA. One merchant must not be able to degrade the platform for the rest.',
 'Rate limits are enforced in the Spring Boot service before the charge handler runs, keyed by the API key prefix from TASK-247 (stub key lookup if you have not built it). Use Redis so limits hold across several service instances; Testcontainers is fine for tests.',
 E'1. Token bucket per key: default 100 requests/second sustained, burst 200; per-key overrides from configuration.\n2. Implement refill-and-take atomically in Redis (a Lua script), not as separate GET and SET calls.\n3. Rejected requests get 429 with Retry-After (seconds) and X-RateLimit-Remaining headers.\n4. If Redis is unreachable, fail open, log a warning and count it in a metric.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 160),

('0c000000-0000-4000-8001-500000000008', 'c0000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
 'TASK-251: Add a circuit breaker and safe failover between banking partners',
 'Route charges away from a failing banking partner using a circuit breaker, without ever charging a customer twice.',
 'Incident #402 showed that one slow banking partner can exhaust our threads and fail 14% of checkouts while a second partner is healthy. After removing Partner X in 2023 we promised to design for partner failure from day one.',
 'Build a PartnerRouter in the transactions service in front of two stubbed partner clients (Partner A primary, Partner B secondary) that can be scripted to succeed, decline, error or hang. The charge must stay at-most-once: a timeout means the outcome is unknown, not failed.',
 E'1. Per-partner circuit breaker: open after 50% failures over the last 20 calls or 5 consecutive timeouts; half-open after 30s with 3 trial calls.\n2. Fail over to Partner B only when Partner A''s breaker is open or the call failed before the request was sent (connection refused). Never fail over after a timeout.\n3. Timeouts mark the transaction PENDING_UNKNOWN for the reconciliation job (TASK-242) instead of retrying elsewhere.\n4. Respect the constraint of at most 3 retries with exponential backoff per partner.\n5. Expose breaker state per partner as a gauge.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 170),

('0c000000-0000-4000-8001-500000000009', 'c0000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
 'TASK-252: Record charges and refunds in a double-entry ledger',
 'Post every money movement as balanced ledger entries so merchant balances are derived, auditable and provably correct.',
 'Merchant balances are a mutable column updated by several code paths. Finance found balances that disagree with transaction history by small amounts and cannot explain them. Settlement to merchants in NGN and USD must be auditable line by line.',
 'Add a ledger module to the transactions service: accounts (customer_funds_in_transit, merchant_payable, payflow_fees, refunds_clearing, per currency) and immutable journal entries. Charges, fees and refunds post journal entries in the same database transaction as the state change.',
 E'1. A journal entry has two or more lines; debits equal credits per currency, enforced in code and by a database check (a deferred constraint trigger or a check run in the same transaction).\n2. A successful charge posts: debit customer_funds_in_transit, credit merchant_payable (net) and payflow_fees (fee of 1.5%, rounded half-even in minor units).\n3. Refunds post reversing lines; entries are never updated or deleted.\n4. GET /api/v1/merchants/{id}/balance computes the balance from journal lines.\n5. A property-based test generates random charge/refund sequences and asserts the ledger balances to zero.',
 480, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 180),

('0c000000-0000-4000-8001-500000000010', 'c0000000-0000-0000-0000-000000000005', '0c000000-0000-4000-8001-200000000002', '50000000-0000-0000-0000-000000000001',
 'TASK-253: Publish payment events through a transactional outbox',
 'Replace the dual write to PostgreSQL and Kafka with a transactional outbox so a committed payment always produces exactly one event record.',
 'Merchants occasionally never receive payment.succeeded although the charge committed: the service crashed between the database commit and the Kafka send. In the opposite order we have published events for charges that rolled back.',
 'Today the transaction service commits the state change and then calls KafkaTemplate.send. Add an outbox table written in the same database transaction and a relay that publishes rows to Kafka (Testcontainers Kafka, or a producer interface with an in-memory fake). Consumers already deduplicate by event_id.',
 E'1. The state change and the outbox insert commit atomically; a test that throws after the insert shows neither is persisted.\n2. The relay polls with SELECT ... FOR UPDATE SKIP LOCKED in batches of 100, publishes with the transaction_id as the Kafka key, and marks rows published only after the broker acknowledges.\n3. Two relay instances never publish the same row concurrently.\n4. Events for one transaction are published in the order they were written.\n5. Published rows older than 7 days are deleted by a cleanup job.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 190);

INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000001', 'A test triggers a stubbed decline and asserts one JSON log line with transaction_id, merchant_id, decline_code, partner, amount_minor, currency and card_ref.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000001', 'A test logs a message containing a 16-digit card number and asserts the output contains only the masked form.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000001', 'payments_declined_total is incremented with decline_code and partner tags and has no merchant_id tag.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000002', 'Decimal, string, negative and null amounts each return 400 invalid_amount, covered by parameterised tests.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000002', 'Amounts below 100 or above the per-currency maximum are rejected; the boundary values themselves are accepted.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000002', 'Unsupported or lowercase currencies return 400 unsupported_currency.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000002', 'The stubbed banking partner is never called for an invalid request.', 'MANUAL', 4),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000003', 'Every outbound webhook carries a PayFlow-Signature header computed over the exact bytes sent.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000003', 'verify() rejects a tampered body, a wrong secret and a timestamp older than 300 seconds, and accepts a valid signature.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000003', 'With two active secrets the header contains two v1 values and verify() accepts either secret.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000004', 'The plaintext key is returned once at creation; the database row holds only prefix, hash and metadata.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000004', 'A key with only transactions:read receives 403 insufficient_scope on POST /api/v1/charge.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000004', 'A revoked key receives 401 on its next request, shown by a test.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000004', 'Hash comparison uses a constant-time function (MessageDigest.isEqual or equivalent).', 'MANUAL', 4),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000005', 'A test with a fake clock shows a failing delivery attempted at 1m, 5m, 30m, 2h, 6h and 24h (within jitter) and then dead-lettered.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000005', 'A merchant endpoint that hangs is cut off at 5 seconds and does not delay deliveries to a second merchant in the same test.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000005', 'Replaying a dead-lettered delivery re-queues it and a subsequent 200 marks it delivered.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000006', 'Two partial refunds that together equal the captured amount succeed and leave the charge REFUNDED.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000006', 'A concurrency test fires two refunds whose sum exceeds the captured amount; exactly one succeeds and the other gets 422 refund_exceeds_available.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000006', 'Repeating a refund with the same Idempotency-Key returns the original response and does not call the partner again.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000007', 'The 201st request inside one second from a key with default limits receives 429 with Retry-After and X-RateLimit-Remaining.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000007', 'Refill and take happen in one Redis Lua script; there is no read-then-write from Java.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000007', 'Limits for one key do not affect another key, and a configured override is honoured.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000007', 'With Redis stopped, requests are allowed and a rate_limiter_fail_open_total metric increments.', 'MANUAL', 4),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000008', 'Scripted failures open Partner A''s breaker, after which charges route to Partner B; after 30s three trial calls decide whether it closes.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000008', 'A test where Partner A times out asserts the charge is PENDING_UNKNOWN and Partner B was never called.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000008', 'A connection-refused failure on Partner A fails over to Partner B and produces exactly one successful charge.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000008', 'Breaker state per partner is exported as a gauge and visible in a test.', 'MANUAL', 4),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000009', 'An unbalanced journal entry is rejected and the surrounding transaction rolls back.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000009', 'A charge of NGN 10,000.00 posts a 15,000 kobo fee and a net merchant_payable credit, and the entry balances.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000009', 'The merchant balance endpoint is computed from journal lines and matches the expected value after charges and refunds.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000009', 'A property-based test over random charge/refund sequences shows the sum of all lines per currency is zero.', 'MANUAL', 4),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000010', 'A test that fails after the outbox insert shows neither the state change nor the outbox row is committed.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000010', 'With the broker unavailable, outbox rows stay unpublished and are sent once it recovers.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000010', 'Two relay instances processing the same table publish each row exactly once in a test.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000010', 'Events for a single transaction_id arrive in write order and use transaction_id as the Kafka key.', 'MANUAL', 4);

INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000001', 'Do not add merchant_id as a metric tag. We have 40,000 merchants and our metrics backend charges per series. Merchant-level questions go to the logs.', 'SRE', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000001', 'The scrubbing filter is a safety net, not the design. Build card_ref from structured fields; never format the card object into a string.', 'Security Engineer', 2),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000002', 'Jackson will happily coerce 1500.50 into an int unless you disable float-to-int coercion. Check what your mapper does before writing the validator.', 'Senior Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000003', 'Most merchant SDKs re-parse the JSON before verifying, which breaks the signature. Document clearly that they must verify against the raw request body.', 'Developer Relations Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000004', 'Keep the prefix in the key so support can identify a key from a log line without ever seeing the secret.', 'Security Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000004', 'Existing keys must keep working during migration. Treat legacy keys as having all three scopes and flag them for rotation.', 'Product Manager', 2),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000005', 'Do not hold a consumer thread for a retry delay. Persist next_attempt_at and let a scheduler pick it up; otherwise one bad merchant stalls the partition.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000006', 'Lock the charge row (SELECT ... FOR UPDATE) while summing existing refunds. Summing without the lock is exactly the race we are trying to remove.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000007', 'Limits will be tuned per merchant by support, so make overrides configuration, not code.', 'Product Manager', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000008', 'A timeout is not a failure. The partner may have charged the card. Failing over after a timeout is how we double-charged 4,200 customers in 2022.', 'Principal Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000008', 'Keep breaker thresholds in configuration; we will tune them per partner after watching a week of traffic.', 'SRE', 2),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000009', 'Never store money as floating point anywhere in this module, including the fee calculation. BigDecimal in, long minor units out.', 'Finance Engineering Lead', 1),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000010', 'The outbox gives at-least-once publishing, not exactly-once. That is fine because consumers dedupe by event_id; say so in the PR.', 'Staff Engineer', 1);

INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000001', 'PULL_REQUEST', 'Open a pull request adding structured decline logging, masking and the decline counter.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000001', 'TESTS_PASSING', 'Logging and masking tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000002', 'PULL_REQUEST', 'Open a pull request with amount and currency validation.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000002', 'TESTS_PASSING', 'Validation tests, including boundary values, pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000003', 'PULL_REQUEST', 'Open a pull request adding webhook signing and the verify function.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000003', 'DOCUMENTATION', 'Add a short merchant-facing note in the README explaining how to verify the signature.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000004', 'PULL_REQUEST', 'Open a pull request with key issuance, verification, scopes and revocation.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000004', 'TESTS_PASSING', 'Authentication and scope tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000005', 'PULL_REQUEST', 'Open a pull request with the retry scheduler, dead-letter table and replay endpoint.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000005', 'TESTS_PASSING', 'Retry schedule and isolation tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000006', 'PULL_REQUEST', 'Open a pull request adding partial refunds.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000006', 'TESTS_PASSING', 'Refund limit, concurrency and idempotency tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000007', 'PULL_REQUEST', 'Open a pull request with the Redis token-bucket limiter.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000007', 'TESTS_PASSING', 'Limiter tests, including the Redis-down case, pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000008', 'PULL_REQUEST', 'Open a pull request with the partner router and circuit breakers.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000008', 'ARCHITECTURE_REVIEW', 'In the PR description, explain which failures allow failover and why a timeout never does.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000008', 'TESTS_PASSING', 'Breaker, failover and timeout tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000009', 'PULL_REQUEST', 'Open a pull request with the ledger module and balance endpoint.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000009', 'ARCHITECTURE_REVIEW', 'Describe the account chart and the posting rules for charges, fees and refunds in the PR.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000009', 'TESTS_PASSING', 'Ledger unit and property-based tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000010', 'PULL_REQUEST', 'Open a pull request replacing the dual write with an outbox and relay.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000010', 'ARCHITECTURE_REVIEW', 'Explain the delivery guarantee, ordering and cleanup policy in the PR description.'),
(gen_random_uuid(), '0c000000-0000-4000-8001-500000000010', 'TESTS_PASSING', 'Atomicity, broker-outage and concurrent-relay tests pass in CI.');

-- PayFlow incident: webhook consumer rebalance storm
INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication
) VALUES (
    '0c000000-0000-4000-8001-600000000001',
    '00000000-0000-0000-0000-000000000001',
    '40000000-0000-0000-0000-000000000001',
    'INCIDENT #517: Merchant webhooks delayed by up to 47 minutes',
    'QUEUE_BACKLOG',
    'SEV_2',
    'Consumer lag on the payment-events topic has grown from near zero to 412,000 messages in 40 minutes. Merchants report payment.succeeded webhooks arriving 30-47 minutes late, and some report receiving the same webhook several times.',
    'Merchants are holding paid orders unfulfilled while they wait for webhooks. Support has 230 open tickets. Charges themselves are succeeding normally.',
    'Release v3.8.0 of the webhook dispatcher raised the per-delivery HTTP timeout from 5s to 30s. One large merchant''s endpoint started hanging, so a poll batch of 500 records that contained its events took longer than max.poll.interval.ms (300s). The consumer was evicted from the group, the partitions were rebalanced, uncommitted offsets were reprocessed (duplicate webhooks), and the same batch stalled the next consumer, causing a rebalance loop and growing lag.',
    'Roll back the dispatcher to v3.7.4 (5s timeout) or lower max.poll.records so a batch always fits inside max.poll.interval.ms; temporarily route the hanging merchant''s deliveries to the retry path so they stop blocking the partition.',
    '0c000000-0000-4000-8001-500000000005',
    'Reading consumer-group lag and rebalance signals, relating poll interval to per-record processing time, isolating one slow downstream from shared consumers, telling a capacity problem from a stalled consumer.',
    'PUBLISHED'
);

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8001-600000000001', 'QUEUE_INFO', 'Consumer group webhook-dispatcher on payment-events',
E'GROUP                TOPIC           PARTITION  CURRENT-OFFSET  LOG-END-OFFSET  LAG     CONSUMER\nwebhook-dispatcher   payment-events  0          8,812,004       8,880,311       68,307  -\nwebhook-dispatcher   payment-events  1          8,790,551       8,859,020       68,469  dispatcher-2\nwebhook-dispatcher   payment-events  2          8,801,733       8,870,102       68,369  -\nwebhook-dispatcher   payment-events  3          8,795,118       8,864,377       69,259  dispatcher-4\nwebhook-dispatcher   payment-events  4          8,806,420       8,874,890       68,470  -\nwebhook-dispatcher   payment-events  5          8,799,982       8,869,013       69,031  dispatcher-1\n\nGroup state: PreparingRebalance\nRebalances in last 40 min: 37 (baseline: 0-1 per day)\nmax.poll.records=500  max.poll.interval.ms=300000', 1),
('0c000000-0000-4000-8001-600000000001', 'LOGS', 'webhook-dispatcher logs (dispatcher-3)',
E'14:21:07.410 WARN  DeliveryWorker   - POST https://hooks.m-88213.example/payflow timed out after 30000ms (event evt_9f1c, attempt 1)\n14:21:37.502 WARN  DeliveryWorker   - POST https://hooks.m-88213.example/payflow timed out after 30000ms (event evt_9f22, attempt 1)\n14:22:07.611 WARN  DeliveryWorker   - POST https://hooks.m-88213.example/payflow timed out after 30000ms (event evt_9f3a, attempt 1)\n14:25:02.004 WARN  ConsumerCoordinator - consumer poll timeout has expired. This means the time between subsequent calls to poll() was longer than the configured max.poll.interval.ms. Leaving group.\n14:25:02.118 INFO  ConsumerCoordinator - Revoking previously assigned partitions [payment-events-0, payment-events-4]\n14:25:09.770 INFO  ConsumerCoordinator - Rejoining group webhook-dispatcher\n14:25:10.201 WARN  DeliveryWorker   - duplicate delivery evt_9e77 (already delivered at 14:19:55, offset not committed)\n14:25:44.909 ERROR PostgresPool     - slow query 1,240ms: UPDATE webhook_deliveries SET status=... (1 occurrence)', 2),
('0c000000-0000-4000-8001-600000000001', 'DEPLOYMENT_HISTORY', 'Recent changes',
E'13:58  webhook-dispatcher v3.8.0  "Raise merchant HTTP timeout to 30s to reduce false failures for slow merchants" (commit 4be1d7a)\n12:30  transactions-service v5.12.2  "Bump Micrometer to 1.13.4"\n09:15  postgres-main  minor version upgrade 15.6 -> 15.7 (rolling, completed 09:41)\nYesterday 17:02  webhook-dispatcher v3.7.4  "Add delivery attempt metrics"', 3),
('0c000000-0000-4000-8001-600000000001', 'METRICS', 'Dispatcher and merchant endpoint metrics (last 60 min)',
E'Payment events produced:            ~10,300/min (normal for this hour)\nDispatcher CPU:                     11-18% across 6 pods\nDispatcher heap:                    41% used\nDelivery latency p50 / p99:         180ms / 30,000ms (was 190ms / 4,100ms before 13:58)\nMerchant endpoints with >10s responses: 1 of 9,412 (merchant m-88213, 6.1% of event volume)\nmerchant m-88213 share of partition traffic: spread across all 6 partitions\nWebhooks delivered/min:             2,100 (normal 10,200)\nDuplicate deliveries (event_id seen twice): 18,440 since 14:00', 4);

-- PayFlow decision: merchant API authentication model
INSERT INTO decision_scenarios (
    id, company_id, title, category, business_context, engineering_context, problem,
    current_architecture, constraints, available_evidence, decision_options,
    affected_systems, relevant_competencies, difficulty, industry, publication
) VALUES (
    '0c000000-0000-4000-8001-700000000001',
    '00000000-0000-0000-0000-000000000001',
    'Merchant API authentication: static secret keys, signed requests or OAuth client credentials',
    'SECURITY',
    'PayFlow is onboarding three large marketplaces that will each create sub-merchant integrations, and their security reviews ask how API credentials are protected in transit, at rest and after a leak. The Zero-Trust Identity initiative has a quarter to settle the merchant authentication model before those integrations go live.',
    'Merchants authenticate with a long-lived bearer secret key sent on every request. Scoped keys (TASK-247) reduce what a leaked key can do but not the chance that it leaks; keys have already been found in a public code repository twice this year. The API gateway validates keys by calling the Identity service, which adds 6ms p50 per request.',
    'Choose the authentication model for the merchant payments API for the next three years, balancing leak resistance, merchant integration effort and latency on the charge path.',
    'Merchant server -> API Gateway (bearer key) -> Identity service (key lookup, cached 60s) -> Payment Service',
    'Existing merchants must keep working for at least 12 months with no forced change. Added authentication latency on the charge path must stay under 10ms p99. Most merchants are small teams using PHP, Node.js and Python with no dedicated security staff. Card data handling and PCI-DSS scope must not grow.',
    'Keys found leaked in the last 12 months: 7 (2 in public repositories). Merchants using an official SDK: 38%. Merchants calling the raw HTTP API: 62%. Identity service key-check p50 / p99: 6ms / 14ms. Support tickets about signature errors at a comparable provider-integration pilot: 1 per 9 integrations. Marketplace security questionnaires asking for short-lived credentials: 3 of 3.',
    '[{"id":"scoped_keys","label":"Keep static keys, add scopes and rotation","summary":"Least-privilege keys, mandatory rotation reminders, leaked-key scanning"},{"id":"hmac","label":"HMAC-signed requests","summary":"Key never sent on the wire; each request signed with timestamp and body hash"},{"id":"oauth_cc","label":"OAuth 2.0 client credentials","summary":"Exchange a client secret for 15-minute access tokens validated at the gateway"},{"id":"hybrid","label":"Tiered: static keys for small merchants, OAuth for platforms","summary":"Short-lived tokens required only for marketplace and platform accounts"}]',
    'API Gateway, Identity Service, Payment Service, Merchant SDKs, Developer documentation',
    'SECURITY,TRADE_OFF_REASONING,SYSTEM_DESIGN,COMMUNICATION',
    'INTERMEDIATE',
    'FINTECH',
    'PUBLISHED'
);

-- ============================================================
-- StreamBox (Media) — KK = 02
-- ============================================================

INSERT INTO teams (id, company_id, name, description, responsibilities, current_initiative) VALUES
('0c000000-0000-4000-8002-100000000001', '00000000-0000-0000-0000-000000000002', 'Playback Edge Team',
 'Owns the manifest service that turns a viewer''s play request into HLS and DASH playlists pointing at the right edge nodes.',
 'Master and media playlist generation, signed segment URLs, bitrate ladder selection per device, origin shielding for manifests, time-to-first-frame.',
 'Sub-second Stream Start');

INSERT INTO sprints (id, team_id, title, goal, status, start_date, end_date) VALUES
('0c000000-0000-4000-8002-200000000001', '10000000-0000-0000-0000-000000000004', 'Edge Health Sprint 43',
 'Make routing decisions observable and resilient to stale or flapping node health before the weekend football window.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8002-200000000002', '0c000000-0000-4000-8002-100000000001', 'Playback Start Sprint 7',
 'Cut p95 time-to-first-frame on Android TV from 1.6s to under 1s and lock down segment URLs with signed tokens.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14);

INSERT INTO repositories (id, product_id, name, language, framework) VALUES
('0c000000-0000-4000-8002-400000000001', '40000000-0000-0000-0000-000000000002', 'streambox-manifest-service', 'Rust 1.80', 'Axum');

INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8002-500000000001', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8002-200000000001', '50000000-0000-0000-0000-000000000002',
 'STB-301: Export a routing decision latency histogram',
 'Measure how long every routing decision takes, broken down by region and by whether a fallback was used.',
 'The 50ms routing budget is an enterprise SLA term, yet today we only know average latency per pod. When a partner complains we cannot show whether fallback routing is what pushed them over budget.',
 'The edge router is a Go service using Gin. Build a minimal router with GET /route?content_id=&region= that picks a node from an in-memory registry (stubbed), and instrument it with the Prometheus Go client.',
 E'1. Add histogram streambox_route_decision_seconds with labels region and outcome (local, fallback, no_capacity).\n2. Buckets must resolve the 50ms budget: 1, 2.5, 5, 10, 20, 35, 50, 75, 100, 250 ms.\n3. Expose /metrics on a separate admin port, not the public port.\n4. Never label by content_id or viewer id.',
 90, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 100),

('0c000000-0000-4000-8002-500000000002', 'c0000000-0000-0000-0000-000000000004', '0c000000-0000-4000-8002-200000000001', '50000000-0000-0000-0000-000000000002',
 'STB-302: Map viewer country hints to routing regions safely',
 'Turn the X-Viewer-Country header into a routing region with a validated mapping table and a sensible default.',
 'Viewers in Kenya were routed to EU-West instead of the Africa-East pool for two days because a lowercase country code fell through to the default. They saw higher start latency during a live derby.',
 'The router receives X-Viewer-Country (ISO 3166-1 alpha-2) from the load balancer. Regions live in a YAML file loaded at startup: af-east, af-west, eu-west, us-east, us-west. Build the mapping as a pure Go package with table-driven tests.',
 E'1. Normalise the header (trim, uppercase) and validate it is two letters A-Z.\n2. Look up the region in the YAML mapping; unknown or missing countries go to the configured default region and increment a counter labelled reason (missing, invalid, unmapped).\n3. Fail startup if the YAML references a region that does not exist or maps one country twice.\n4. Lookups allocate nothing on the hot path (benchmark included).',
 90, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 110),

('0c000000-0000-4000-8002-500000000003', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8002-200000000002', '0c000000-0000-4000-8002-400000000001',
 'STB-303: Rewrite HLS media playlist segment URLs to the assigned edge',
 'Rewrite relative segment URIs in an HLS media playlist so they point at the edge host chosen for the viewer.',
 'Players currently resolve segments against the origin hostname and are redirected to an edge, which costs one extra round trip per segment fetch on slow mobile networks.',
 'The manifest service (Rust / Axum) fetches a media playlist from origin (stub it with fixture .m3u8 files) and receives the assigned edge host from the router. Parse the playlist line by line; do not use regex replacement over the whole file.',
 E'1. GET /hls/{content_id}/{rendition}.m3u8?edge=<host> returns the playlist with every segment URI rewritten to https://<edge>/<path>.\n2. Tags (#EXTINF, #EXT-X-KEY URI attributes, #EXT-X-MAP URI) are preserved; URI attributes are rewritten too.\n3. Absolute URIs that already point at another host are left untouched.\n4. Reject an edge host that is not in the configured allow-list with 400.',
 150, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 120),

('0c000000-0000-4000-8002-500000000004', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8002-200000000002', '0c000000-0000-4000-8002-400000000001',
 'STB-304: Sign segment URLs with expiring tokens and clock-skew tolerance',
 'Append an HMAC token to every segment URL so edges serve only sessions that StreamBox authorised, and tolerate small clock differences between machines.',
 'Premium live sport segments are being hot-linked by unlicensed restream sites. Rights holders require signed URLs before the next season. Incident review also showed edges disagree on time by tens of seconds when NTP degrades.',
 'Extend the manifest service: every rewritten segment URL gets ?st=<token>. The token is base64url of exp, nbf, session_id, path prefix and an HMAC-SHA256 over them. Write a validate() function in a shared crate that edges will use, and test both sides.',
 E'1. Tokens are valid from nbf = now - 30s until exp = now + 120s, scoped to the content path prefix so one token works for all segments of a rendition.\n2. validate(token, path, now, leeway) accepts tokens within a configurable leeway (default 30s) on both nbf and exp.\n3. Support key rotation with a key id in the token and two active keys.\n4. Comparison of MACs is constant time.\n5. Rejections return a reason enum (expired, not_yet_valid, bad_signature, wrong_path, unknown_key) for metrics.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 130),

('0c000000-0000-4000-8002-500000000005', 'c0000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000004', '50000000-0000-0000-0000-000000000002',
 'STB-305: Choose edge nodes with rendezvous hashing per content id',
 'Pick nodes within a region by rendezvous hashing on content id so the same title lands on the same nodes and cache hit ratio stays high.',
 'Random node selection spreads every title across every node in a region, so each node keeps a cold copy of everything and origin egress costs rise. Pinning titles to a few nodes keeps their caches warm.',
 'The router currently picks a random healthy node. Implement weighted rendezvous (highest random weight) hashing over the healthy nodes of a region, with node weights proportional to capacity in Gbps. Node list comes from the stubbed registry.',
 E'1. select(content_id, nodes, k) returns the top-k nodes by weighted score; k defaults to 2 for redundancy.\n2. Removing one node of N only moves the content that was on that node (test: under 1/N + 2% of 100,000 synthetic ids move).\n3. A node with twice the weight receives roughly twice the content (within 5%).\n4. Selection for 200 nodes runs in under 20 microseconds (benchmark).',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 140),

('0c000000-0000-4000-8002-500000000006', 'c0000000-0000-0000-0000-000000000004', '0c000000-0000-4000-8002-200000000001', '50000000-0000-0000-0000-000000000002',
 'STB-306: Refuse stale node health data in the routing path',
 'Make the router ignore node health entries older than 5 seconds and mark a region degraded when too few fresh entries remain.',
 'The 2023 EU-West outage happened because routers kept trusting 90-minute-old health data. The constraint that health data must never be more than 5 seconds stale is written down but not enforced in code.',
 'Health entries arrive from the registry with node_id, healthy, load and observed_at. The router caches them. Add a freshness check to the selection path and a region status that the fallback logic can read. Use an injectable clock.',
 E'1. Entries with observed_at older than 5s are treated as unknown, never as healthy.\n2. A region with fewer than 30% of its nodes fresh and healthy is DEGRADED; with none it is DOWN, which triggers the existing fallback.\n3. Export gauges for fresh, stale and healthy node counts per region.\n4. Entries with observed_at in the future by more than 2s are rejected and counted.',
 180, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 150),

('0c000000-0000-4000-8002-500000000007', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8002-200000000002', '0c000000-0000-4000-8002-400000000001',
 'STB-307: Trim the HLS bitrate ladder by device class',
 'Return a master playlist that only lists renditions the requesting device can actually play.',
 'Low-end Android phones start on a 1080p rendition, stall, then step down, adding about 900ms to time-to-first-frame. Smart TVs get a ladder capped at 720p because of an old blanket rule.',
 'The master playlist lists renditions with BANDWIDTH, RESOLUTION and CODECS. Device class comes from a header set by the player SDK (phone_low, phone_high, tv_hd, tv_uhd, web). Implement trimming and start-rendition ordering in the Rust manifest service with fixture playlists.',
 E'1. Per device class, configure max resolution, max bandwidth and allowed codecs (for example tv_uhd allows hevc up to 2160p; phone_low caps at 540p, avc only).\n2. The first variant in the output is the start rendition: the highest one below a per-class start bandwidth.\n3. If trimming would remove every variant, return the single lowest variant instead of an empty playlist.\n4. Unknown device class falls back to web and is counted.',
 210, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 160),

('0c000000-0000-4000-8002-500000000008', 'c0000000-0000-0000-0000-000000000003', '0c000000-0000-4000-8002-200000000001', '50000000-0000-0000-0000-000000000002',
 'STB-308: Add circuit breakers to per-node health probes',
 'Wrap node health probes in per-node circuit breakers so flapping nodes stop receiving traffic and stop flooding the registry with probes.',
 'A batch of nodes with a failing NIC flapped between healthy and unhealthy every few seconds last month. Viewers routed to them during healthy windows hit 2-3 second stalls, and the probe storm doubled registry CPU.',
 'The registry probes each node every second over HTTP (stub nodes with a test server that can be scripted to fail). Implement a breaker per node in Go: closed, open, half-open, with routing reading breaker state alongside health.',
 E'1. Open a node''s breaker after 3 failures in a 10s window or after 4 state flips in 60s (flap detection).\n2. While open, probe the node every 10s instead of every 1s and exclude it from routing.\n3. Half-open after 30s: require 5 consecutive successful probes before closing; double the open period on each re-open, capped at 5 minutes.\n4. All timing uses an injectable clock; tests cover flapping, recovery and the cap.',
 360, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 170),

('0c000000-0000-4000-8002-500000000009', 'c0000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000004', '50000000-0000-0000-0000-000000000002',
 'STB-309: Shed load by priority during live event surges',
 'Admit new stream starts against regional capacity, protecting enterprise partners and in-progress sessions when a live event exceeds capacity.',
 'At kick-off of a cup final, new stream starts in af-east hit 3.1x normal and every viewer, including enterprise broadcast partners with financial SLA penalties, saw buffering. We would rather refuse a few new free-tier starts quickly than degrade everyone.',
 'The router knows per-region capacity (Gbps) and current load from the registry. Requests carry a tier: enterprise, premium or free. Build admission control in front of node selection. Existing sessions renewing their route must keep priority over new starts.',
 E'1. Below 85% regional utilisation admit everything. Between 85% and 95% refuse new free starts. Above 95% refuse new premium starts as well. Enterprise and session renewals are always admitted while capacity remains.\n2. Refused free starts may be offered a fallback region if it is under 70% utilised and within the 50ms routing budget; otherwise return 503 with Retry-After of 5-15s (jittered).\n3. Utilisation is smoothed (EWMA) so one noisy sample does not flip admission.\n4. Export admitted and shed counters by tier and region.\n5. Decision overhead stays under 1ms p99 (benchmark).',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 180),

('0c000000-0000-4000-8002-500000000010', 'c0000000-0000-0000-0000-000000000005', '0c000000-0000-4000-8002-200000000002', '0c000000-0000-4000-8002-400000000001',
 'STB-310: Coalesce concurrent origin playlist fetches',
 'Collapse simultaneous requests for the same live playlist into one origin fetch so a live event start does not stampede the origin.',
 'When a live match starts, hundreds of thousands of players request the same live media playlist within seconds. Each cache miss in the manifest service becomes its own origin request, and the origin shield returned 503s for 40 seconds at the last derby kick-off.',
 'The manifest service caches origin playlists in memory with a short TTL (live playlists: half the target segment duration). Implement single-flight fetching per cache key using Tokio primitives. Stub the origin with a test server that counts requests and can be slowed down.',
 E'1. N concurrent misses for the same key cause exactly one origin request; all waiters get the same result.\n2. If the origin fetch fails, all waiters get the error, nothing is cached, and the next request tries again.\n3. Serve a stale playlist for up to one extra target duration when the origin errors (stale-if-error), and mark the response with a header.\n4. A slow fetch for one key never blocks requests for other keys.\n5. A waiter that is cancelled (client disconnect) does not cancel the shared fetch for others.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 190);

INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000001', 'streambox_route_decision_seconds appears on /metrics with region and outcome labels and the specified buckets.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000001', 'A test drives local, fallback and no_capacity decisions and asserts each outcome is observed.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000001', '/metrics is served only on the admin port; the public port returns 404 for it.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000002', 'Table-driven tests cover valid, lowercase, padded, missing, three-letter and unmapped country codes.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000002', 'Startup fails with a clear error for an unknown region or a duplicated country in the YAML.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000002', 'A Go benchmark shows zero allocations per lookup.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000003', 'Fixture playlists with relative segments, #EXT-X-KEY and #EXT-X-MAP URIs are rewritten correctly, compared against golden files.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000003', 'Absolute URIs on another host are unchanged.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000003', 'An edge host outside the allow-list returns 400.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000004', 'A token issued at T validates at T+119s and fails as expired at T+151s with the default 30s leeway.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000004', 'A validator whose clock is 25s behind the signer still accepts a fresh token.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000004', 'Tokens signed with either active key validate; a token for another path prefix fails with wrong_path.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000004', 'MAC comparison uses a constant-time function.', 'MANUAL', 4),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000005', 'A test with 100,000 synthetic content ids shows removing one node moves no more than 1/N + 2% of them, and only ids that were on that node.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000005', 'A double-weight node receives about twice the share of content (within 5%).', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000005', 'Benchmark shows selection over 200 nodes under 20 microseconds.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000006', 'With a fake clock, an entry 5.1s old is never selected even if marked healthy.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000006', 'Region status moves HEALTHY -> DEGRADED -> DOWN as fresh healthy nodes drop below 30% and then to zero, and DOWN triggers fallback.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000006', 'Entries timestamped more than 2s in the future are rejected and counted.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000007', 'Golden-file tests show the trimmed master playlist for each device class.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000007', 'The first variant is the correct start rendition for each class.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000007', 'A configuration that would trim everything returns the single lowest variant.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000008', 'A scripted flapping node opens its breaker and is excluded from routing within one evaluation cycle.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000008', 'While open, probes run every 10s, verified by the stub node''s request count.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000008', 'Recovery needs 5 consecutive successes; repeated re-opens double the open period and stop at 5 minutes.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000009', 'Tests at 80%, 90% and 97% utilisation show the specified admit/refuse result for each tier and for session renewals.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000009', 'A refused free start is redirected to a fallback region only when it is under 70% utilised; otherwise it gets 503 with a jittered Retry-After.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000009', 'A single utilisation spike does not change admission because of EWMA smoothing.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000009', 'Shed counters by tier and region are exported, and a benchmark shows under 1ms p99 decision time.', 'MANUAL', 4),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000010', '1,000 concurrent requests for one cold key produce exactly one origin request, asserted with the stub''s counter.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000010', 'After an origin error, all waiters receive the error and the next request makes a new origin call.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000010', 'With the origin failing, a stale playlist is served within the stale-if-error window with the marker header.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000010', 'Dropping one waiter does not cancel the shared fetch; a slow key does not delay another key.', 'MANUAL', 4);

INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000001', 'If a bucket boundary is not at 50ms we cannot answer the SLA question from the histogram. Keep that boundary even if you change the others.', 'SRE', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000002', 'Build the lookup as a fixed 26x26 array indexed by letters rather than a map; it is fast and allocation-free.', 'Senior Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000003', 'Real playlists have CRLF line endings more often than you would think. Add a fixture with them.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000004', 'Tokens are per rendition prefix, not per segment, so the manifest service signs once per playlist response, not thousands of times.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000004', 'Rights holders will audit the token format. Document it in the README with an example.', 'Product Manager', 2),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000005', 'Selection must be deterministic across all router pods with no coordination; that is the point of rendezvous hashing over a shared counter.', 'Principal Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000006', 'Unknown is not unhealthy. A region where every entry is stale should fall back, but it should not page as a node outage.', 'SRE', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000007', 'Device class comes from our SDK, so it can be wrong on sideloaded apps. Never trim so far that playback cannot start.', 'Product Manager', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000008', 'Flap detection matters more than raw failure counts here. The NIC issue never produced 3 failures in a row.', 'SRE', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000009', 'Enterprise SLA penalties are contractual. Refusing a free-tier start costs us nothing contractually; buffering an enterprise feed does.', 'Engineering Manager', 1),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000009', 'Jitter the Retry-After. A fixed value turns every refused viewer into a synchronised retry wave.', 'Staff Engineer', 2),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000010', 'Look at how futures::future::Shared or a tokio broadcast channel behaves on cancellation before choosing one.', 'Senior Engineer', 1);

INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000001', 'PULL_REQUEST', 'Open a pull request adding the routing latency histogram and admin metrics port.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000001', 'TESTS_PASSING', 'Metric tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000002', 'PULL_REQUEST', 'Open a pull request with the country-to-region mapper.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000002', 'TESTS_PASSING', 'Table-driven tests and the allocation benchmark pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000003', 'PULL_REQUEST', 'Open a pull request adding playlist rewriting to the manifest service.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000003', 'TESTS_PASSING', 'Golden-file tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000004', 'PULL_REQUEST', 'Open a pull request with token signing and the shared validate() crate.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000004', 'DOCUMENTATION', 'Document the token format, leeway and key rotation in the README.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000004', 'TESTS_PASSING', 'Signing and validation tests, including clock skew, pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000005', 'PULL_REQUEST', 'Open a pull request replacing random selection with weighted rendezvous hashing.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000005', 'TESTS_PASSING', 'Distribution tests and benchmarks pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000006', 'PULL_REQUEST', 'Open a pull request enforcing health freshness and region status.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000006', 'TESTS_PASSING', 'Freshness and region status tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000007', 'PULL_REQUEST', 'Open a pull request adding device-class ladder trimming.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000007', 'TESTS_PASSING', 'Golden-file tests per device class pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000008', 'PULL_REQUEST', 'Open a pull request with per-node probe circuit breakers.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000008', 'TESTS_PASSING', 'Breaker, flap detection and backoff tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000009', 'PULL_REQUEST', 'Open a pull request adding priority admission control.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000009', 'ARCHITECTURE_REVIEW', 'Explain the thresholds, the tier order and the fallback rule in the PR description.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000009', 'TESTS_PASSING', 'Admission tests and benchmark pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000010', 'PULL_REQUEST', 'Open a pull request with single-flight origin fetching and stale-if-error.'),
(gen_random_uuid(), '0c000000-0000-4000-8002-500000000010', 'TESTS_PASSING', 'Concurrency, error and cancellation tests pass in CI.');

-- StreamBox incident: segment token rejection after validator rollout
INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication
) VALUES (
    '0c000000-0000-4000-8002-600000000001',
    '00000000-0000-0000-0000-000000000002',
    '40000000-0000-0000-0000-000000000002',
    'INCIDENT #1034: Live stream starts failing with 403 in af-east',
    'DEPLOYMENT_REGRESSION',
    'SEV_2',
    'From 18:52, 29% of new stream starts in the af-east region fail: players receive the playlist but the first segment request returns HTTP 403. Other regions are normal. Retrying a few times sometimes works.',
    'About 61,000 viewers could not start the evening league match in af-east during the first 25 minutes. Two enterprise broadcast partners in the region have opened SLA tickets.',
    'Edge token validator v2.3.0, rolled out to all CDN nodes at 18:45, added a not-before (nbf) check with zero leeway. The af-east node pool B lost its internal NTP source at 06:10 and its clocks have drifted about 41 seconds behind. Tokens signed by the manifest service carry nbf equal to the signing time, so on pool B nodes they look not-yet-valid and are rejected. Requests that happen to land on pool A nodes succeed, which is why retries sometimes work.',
    'Roll back the edge token validator to v2.2.1, or ship a config change that sets a 60s nbf/exp leeway; restore time sync on af-east pool B (repoint to a healthy NTP source) and temporarily drain pool B until clocks converge.',
    '0c000000-0000-4000-8002-500000000004',
    'Correlating a rollout with a regional failure pattern, reading rejection reasons in edge logs, recognising clock skew between signer and validator, separating mitigation (rollback, drain) from root fixes (leeway, time sync monitoring).',
    'PUBLISHED'
);

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8002-600000000001', 'METRICS', 'Segment 403 rate by region and node pool (18:30-19:20)',
E'region    pool   segment_requests/s   403_rate   p95_ttff\naf-east   A      9,820                0.2%       0.9s\naf-east   B      8,960                61.4%      timeout\naf-west   A      7,410                0.1%       0.8s\neu-west   A      22,300               0.1%       0.7s\nus-east   A      31,050               0.2%       0.8s\n\nManifest service 5xx: 0.03% (normal)\nRouter decision latency p99: 31ms (within budget)\nOrigin shield hit ratio: 96% (normal)', 1),
('0c000000-0000-4000-8002-600000000001', 'LOGS', 'Edge node logs (af-east pool B, node afe-b-017)',
E'18:53:02.114 edge-token rejected path=/live/ev-7731/720p/ reason=not_yet_valid nbf=1793213582 now=1793213541 kid=k7\n18:53:02.131 edge-token rejected path=/live/ev-7731/1080p/ reason=not_yet_valid nbf=1793213582 now=1793213541 kid=k7\n18:53:02.402 edge-token accepted path=/live/ev-7731/540p/ nbf=1793213530 now=1793213541 kid=k7\n18:53:04.880 cache WARN disk /data2 at 81% capacity\n18:53:05.011 edge-token rejected path=/live/ev-7731/720p/ reason=not_yet_valid nbf=1793213585 now=1793213544 kid=k7\n\n(node afe-a-004, pool A, same minute)\n18:53:02.090 edge-token accepted path=/live/ev-7731/720p/ nbf=1793213582 now=1793213582 kid=k7', 2),
('0c000000-0000-4000-8002-600000000001', 'DEPLOYMENT_HISTORY', 'Recent changes',
E'18:45  edge-token-validator v2.3.0 to all CDN nodes  "Enforce nbf claim; tighten validation (leeway 0s)"\n17:20  streambox-cdn-router v4.18.0  "Weighted rendezvous hashing behind flag route.rendezvous=false"\n15:05  streambox-manifest-service v1.9.2  "Bump tokio to 1.40"\nYesterday 11:00  edge-token-validator v2.2.1  "Add kid to rejection logs" (exp leeway 30s, no nbf check)', 3),
('0c000000-0000-4000-8002-600000000001', 'PROVIDER_STATUS', 'Infrastructure status board',
E'Internal NTP  ntp-afe-2 (serves af-east pool B)   UNREACHABLE since 06:10  ticket INFRA-5521 (low priority)\nInternal NTP  ntp-afe-1 (serves af-east pool A)   OK, stratum 2\nTransit provider af-east                         OK\nObject storage (origin)                          OK\nchrony offset report af-east pool B (sample of 12 nodes): -38s to -44s', 4);

-- StreamBox decision: live event start protection
INSERT INTO decision_scenarios (
    id, company_id, title, category, business_context, engineering_context, problem,
    current_architecture, constraints, available_evidence, decision_options,
    affected_systems, relevant_competencies, difficulty, industry, publication
) VALUES (
    '0c000000-0000-4000-8002-700000000001',
    '00000000-0000-0000-0000-000000000002',
    'Protecting the origin at live event kick-off: shield tier, pre-warming or coalescing at the edge',
    'TRADE_OFF',
    'StreamBox has won streaming rights for a continental football tournament next season. Kick-off of a big match produces a step change in demand: new stream starts jump from about 2,000 to 45,000 per second within 90 seconds. The last derby caused 40 seconds of origin 503s and buffering for every viewer in two regions.',
    'Edge nodes cache segments and fetch misses directly from the origin. At kick-off thousands of edge nodes miss on the same first segments at the same moment. The manifest service already coalesces playlist fetches (STB-310), but segment misses from the edges are not coalesced. The team has one quarter and two engineers before the tournament.',
    'Decide how to protect the origin and keep start latency under 1 second at live event kick-off, given one quarter, two engineers and a fixed infrastructure budget.',
    'Viewer -> Edge Router -> CDN Node Pool (per region) -> Origin (object storage + packager)',
    'Added infrastructure cost must stay under 12% of current CDN spend. The 50ms routing budget and 99.99% enterprise SLA still apply. Live latency (glass to glass) must not grow by more than 2 seconds. Whatever is built must be tested in a load rehearsal at least 4 weeks before the tournament.',
    'Origin capacity: 18 Gbps sustained, 25 Gbps burst. Kick-off segment-miss traffic last derby: 63 Gbps for 40s. Edge nodes: 2,300 across 5 regions. Estimated shield tier cost: 9% of CDN spend (two shield sites per region). Pre-warm push for the first 3 segments of each rendition: 1.4 TB per match. Edge-level request collapsing reduces misses to one per node, i.e. at most 2,300 concurrent origin fetches per segment.',
    '[{"id":"shield","label":"Regional origin shield tier","summary":"Add mid-tier caches per region so edges miss to the shield, not the origin"},{"id":"prewarm","label":"Pre-warm edges before kick-off","summary":"Push the first segments of each rendition to edges as they are packaged"},{"id":"collapse","label":"Request collapsing on edge nodes","summary":"One origin fetch per segment per node, other requests wait on it"},{"id":"scale_origin","label":"Scale origin for event days","summary":"Provision origin and packager capacity for peak, scale down after"}]',
    'CDN Node Pool, Origin Servers, Edge Router, Manifest Service, Prometheus',
    'SYSTEM_DESIGN,TRADE_OFF_REASONING,RELIABILITY,TECHNICAL_JUDGMENT',
    'SENIOR',
    'MEDIA',
    'PUBLISHED'
);

-- ============================================================
-- MarketHub (E-commerce) — KK = 03
-- ============================================================

INSERT INTO teams (id, company_id, name, description, responsibilities, current_initiative) VALUES
('0c000000-0000-4000-8003-100000000001', '00000000-0000-0000-0000-000000000003', 'Fulfilment and Payouts Team',
 'Turns confirmed orders into per-seller fulfilment work and pays sellers what they are owed, on time and to the kobo or pesewa.',
 'Order event consumers, per-seller order splitting, shipment status updates, seller commission and payout calculation, RabbitMQ reliability.',
 'Seller Payouts You Can Audit');

INSERT INTO sprints (id, team_id, title, goal, status, start_date, end_date) VALUES
('0c000000-0000-4000-8003-200000000001', '10000000-0000-0000-0000-000000000005', 'Checkout Reliability Sprint 91',
 'No duplicate orders, no stale carts and a flash sale that degrades gracefully instead of failing at 10,000 concurrent buyers.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8003-200000000002', '0c000000-0000-4000-8003-100000000001', 'Fulfilment Sprint 12',
 'Every confirmed order reaches each of its sellers exactly once, and weekly payouts reconcile with order history.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14);

INSERT INTO repositories (id, product_id, name, language, framework) VALUES
('0c000000-0000-4000-8003-400000000001', '40000000-0000-0000-0000-000000000003', 'markethub-fulfilment-worker', 'Python 3.12', 'FastAPI + aio-pika');

INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8003-500000000001', 'c0000000-0000-0000-0000-000000000004', '0c000000-0000-4000-8003-200000000001', '50000000-0000-0000-0000-000000000003',
 'MKH-501: Reject checkout from carts idle for more than 30 minutes',
 'Enforce the 30-minute cart inactivity rule at checkout so a stale cart can never become an order.',
 'Buyers who leave a tab open overnight can still submit checkout with yesterday''s prices, including flash-sale prices that have ended. Sellers then fulfil at a loss or cancel, and both outcomes hurt marketplace trust.',
 'The checkout API (TypeScript / NestJS) reads carts from Redis. Each cart has last_activity_at, updated whenever an item is added, removed or changed. Build a minimal cart and checkout module with Redis (or an in-memory adapter behind an interface) and an injectable clock.',
 E'1. POST /checkout returns 409 with code cart_expired when now - last_activity_at > 30 minutes.\n2. Cart mutations refresh last_activity_at; GET /cart does not.\n3. Set a Redis TTL of 24 hours on cart keys so abandoned carts are eventually deleted.\n4. The error response tells the client to reload the cart, and the cart contents are kept.',
 90, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 100),

('0c000000-0000-4000-8003-500000000002', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8003-200000000001', '50000000-0000-0000-0000-000000000003',
 'MKH-502: Enforce per-buyer quantity limits on flash-sale items',
 'Validate a seller-configured maximum quantity per buyer when items are added to the cart and again at checkout.',
 'In the last limited-edition drop, resellers bought 40 units each and the item sold out in 90 seconds. Sellers want to cap flash-sale items at a few units per buyer.',
 'Listings have an optional max_per_buyer field. Enforce it in the NestJS cart module for add and update operations, and re-check at checkout including units the buyer already purchased in the same sale (stub an orders repository).',
 E'1. Adding or updating a line above max_per_buyer returns 422 quantity_limit_exceeded with the allowed remaining quantity.\n2. At checkout, cart quantity + quantity already bought in the same sale must not exceed the limit.\n3. Quantities must be positive integers; 0 removes the line.\n4. Validation uses a NestJS pipe or DTO with class-validator, not ad-hoc checks in the controller.',
 120, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 110),

('0c000000-0000-4000-8003-500000000003', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8003-200000000002', '0c000000-0000-4000-8003-400000000001',
 'MKH-503: Split confirmed orders into per-seller fulfilment records',
 'Consume order.confirmed events from RabbitMQ and create one fulfilment record per seller in the order.',
 'A single MarketHub order often contains items from several independent sellers. Today one seller''s dashboard sometimes shows another seller''s items, and some sellers never see their part of a multi-seller order.',
 'The fulfilment worker is Python 3.12 with aio-pika for RabbitMQ and PostgreSQL via asyncpg or SQLAlchemy. The event carries order_id, buyer address and line items each with seller_id, sku, quantity and unit_price_minor. Run RabbitMQ and PostgreSQL in docker compose or use test doubles.',
 E'1. For each order.confirmed, create one fulfilments row per distinct seller_id with its lines, in a single database transaction.\n2. Acknowledge the message only after the transaction commits; on error, nack without requeue so it goes to the configured dead-letter exchange.\n3. A unique constraint on (order_id, seller_id) makes reprocessing the same event harmless.\n4. Prefetch is set to 20, not unlimited.',
 180, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 120),

('0c000000-0000-4000-8003-500000000004', 'c0000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000005', '50000000-0000-0000-0000-000000000003',
 'MKH-504: Hold inventory reservations with a 15-minute TTL',
 'Reserve stock when a buyer starts checkout and release it automatically if the order is not completed within 15 minutes.',
 'With atomic decrements in place we no longer oversell, but buyers who start checkout and abandon it hold nothing, so the item can sell out under them during payment. Conversely, holding stock forever would block real buyers.',
 'Add reservations to the inventory module in the checkout API (NestJS). Reservations live in PostgreSQL with expires_at; available stock = on_hand - active reservations. Respect the company constraint that check and decrement are atomic.',
 E'1. POST /checkout/reservations reserves all cart lines atomically or none; insufficient stock returns 409 with the failing SKUs.\n2. Reservations expire 15 minutes after creation; expired reservations no longer count against availability even before cleanup runs.\n3. Completing an order converts reservations into a stock decrement in the same transaction.\n4. A cleanup job deletes expired reservations in batches of 500.\n5. Creating a reservation for a cart that already has one returns the existing reservation.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 130),

('0c000000-0000-4000-8003-500000000005', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8003-200000000001', '50000000-0000-0000-0000-000000000003',
 'MKH-505: Make order submission idempotent',
 'Accept an Idempotency-Key on POST /checkout/orders so retried submissions return the original order instead of creating a duplicate.',
 'Mobile buyers on weak networks tap "Place order" again when the spinner hangs. Support refunded 1,300 duplicate orders last quarter. The rule that checkout endpoints must be idempotent is written down but not implemented for order submission.',
 'Implement an idempotency interceptor in the NestJS checkout API backed by PostgreSQL (a table keyed by buyer_id and key). The order handler itself is stubbed to create an order row and call a fake payment client.',
 E'1. Same buyer, same key, same body within 24 hours returns the original status and body; the payment client is called once.\n2. Same key with a different body returns 422 idempotency_key_reused.\n3. A request arriving while the first is still processing returns 409 request_in_progress, not a second order.\n4. Keys are scoped per buyer: two buyers can use the same key independently.\n5. If the first attempt failed with a 5xx, a retry with the same key is allowed to run again.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 140),

('0c000000-0000-4000-8003-500000000006', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8003-200000000002', '0c000000-0000-4000-8003-400000000001',
 'MKH-506: Calculate weekly seller payouts with commission and refunds',
 'Compute each seller''s weekly payout from delivered orders, commission tiers and refunds, using exact decimal arithmetic.',
 'Sellers are paid weekly. The current spreadsheet process takes finance two days, and three sellers disputed payouts last month that nobody could reproduce. Payouts must be computed by code and explained line by line.',
 'Add a payouts module and a FastAPI endpoint to the fulfilment worker. Inputs come from fulfilment records (delivered lines) and a refunds table; stub both with fixtures. Amounts are integer minor units in GHS or NGN; a seller is paid in one currency.',
 E'1. Payout period is Monday 00:00 to Sunday 23:59:59 Africa/Accra time; a line belongs to the week in which it was delivered.\n2. Commission: 8% on the first 5,000.00 of weekly sales, 6% above it; round half-even per seller per week, not per line.\n3. Refunds issued in the week are subtracted, including refunds for lines delivered in earlier weeks; a negative balance carries forward instead of paying out.\n4. GET /sellers/{id}/payouts/{week} returns totals plus the contributing lines.\n5. Running the calculation twice for a closed week produces identical results.',
 300, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 150),

('0c000000-0000-4000-8003-500000000007', 'c0000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000005', '50000000-0000-0000-0000-000000000003',
 'MKH-507: Invalidate cached product availability on stock changes',
 'Keep the cached "in stock" badge on product pages consistent with inventory by invalidating on writes instead of waiting for a 5-minute TTL.',
 'Product pages show "In stock" for up to five minutes after an item sells out, because availability is cached with a fixed TTL. Buyers add the item, reach checkout and get a 409, which is the most common complaint about flash sales.',
 'GET /products/{id}/availability in the NestJS API is cached in Redis for 300s. Stock changes happen in the inventory module (decrements, reservations, restocks). Add write-path invalidation and guard against a stale value being written back after an invalidation.',
 E'1. Every stock-changing operation deletes the availability key after its database transaction commits.\n2. Prevent the race where a reader loads an old value from the database, an invalidation happens, and the reader then writes the stale value: use a version number or a short tombstone.\n3. Keep a TTL (60s) as a safety net.\n4. Under 500 concurrent readers and one sell-out, no reader sees "in stock" more than 1 second after the sell-out commits (test with a fake clock or timestamps).',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 160),

('0c000000-0000-4000-8003-500000000008', 'c0000000-0000-0000-0000-000000000003', '0c000000-0000-4000-8003-200000000001', '50000000-0000-0000-0000-000000000003',
 'MKH-508: Build a flash-sale waiting room with admission tokens',
 'Queue buyers fairly before a flash sale opens and admit them to checkout at a controlled rate using short-lived admission tokens.',
 'At flash-sale start 60,000 buyers hit checkout within 10 seconds, the API saturates, and the buyers who succeed are the ones whose retries happen to land. Sellers and buyers both call it a lottery.',
 'Add a waiting-room module to the NestJS API backed by Redis (sorted set for queue position). Checkout endpoints for a sale require a valid admission token. Admission rate is configured per sale.',
 E'1. POST /sales/{id}/queue returns a queue ticket and position; joining twice returns the same ticket.\n2. An admission loop admits N buyers per second in arrival order and issues signed admission tokens valid for 10 minutes.\n3. Checkout for that sale without a valid token returns 403 admission_required.\n4. GET /sales/{id}/queue/{ticket} returns position and estimated wait; clients poll it no more than every 5 seconds (enforced with 429).\n5. When stock reaches zero, remaining queued buyers are told the sale has ended.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 170),

('0c000000-0000-4000-8003-500000000009', 'c0000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000005', '50000000-0000-0000-0000-000000000003',
 'MKH-509: Orchestrate checkout as a saga with compensation',
 'Make reserve, charge and confirm a recoverable sequence so a failure at any step leaves no buyer charged without an order and no stock held forever.',
 'In the last database incident, buyers were charged but no order was saved. Finance found 412 orphaned charges by hand two days later. Each step of checkout needs a defined compensation and a way to resume after a crash.',
 'Model checkout in the NestJS API as a persisted state machine: STARTED -> RESERVED -> CHARGED -> CONFIRMED, with failure states. Stub the payment gateway so it can succeed, decline, error or time out, and expose getPaymentStatus(reference) for unknown outcomes.',
 E'1. Persist the saga state and the payment reference before calling the gateway.\n2. Decline or error before charge: release the reservation and end FAILED.\n3. Charge succeeded but order persistence fails: retry persistence up to 3 times, then refund through the gateway and end COMPENSATED.\n4. Gateway timeout: state CHARGE_UNKNOWN; a recovery worker queries getPaymentStatus and continues forward or compensates.\n5. A recovery worker picks up sagas stuck in a non-terminal state for more than 2 minutes after a crash.',
 480, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 180),

('0c000000-0000-4000-8003-500000000010', 'c0000000-0000-0000-0000-000000000003', '0c000000-0000-4000-8003-200000000002', '0c000000-0000-4000-8003-400000000001',
 'MKH-510: Add tiered retry queues and poison message handling',
 'Retry failed fulfilment messages through delayed RabbitMQ queues and quarantine poison messages instead of blocking or dropping them.',
 'One malformed order event with a null seller_id was redelivered 1.8 million times in a day, starving every other message on the queue. Meanwhile transient database errors send good messages straight to the dead-letter queue where nobody looks.',
 'In the fulfilment worker, build a retry topology with RabbitMQ: per-delay retry queues using message TTL and dead-letter exchanges that route back to the main queue. Classify errors as transient or permanent. Run RabbitMQ in docker compose for integration tests.',
 E'1. Transient errors (database unavailable, timeouts) go to retry queues with delays 10s, 60s and 10m, tracked by an x-retry-count header.\n2. Permanent errors (validation, unknown schema version) go directly to a parking queue with the error attached as headers.\n3. After the third retry, a message goes to the parking queue.\n4. A CLI command replays parked messages back to the main queue, optionally filtered by error type.\n5. Processing is deduplicated by message_id so a replay after partial success does not create duplicate fulfilments.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 190);

INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000001', 'With a fake clock, checkout at 30m01s of inactivity returns 409 cart_expired; at 29m59s it proceeds.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000001', 'Adding an item refreshes last_activity_at; reading the cart does not.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000001', 'Cart keys are written with a 24-hour TTL and contents survive an expired-checkout response.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000002', 'Adding a quantity above max_per_buyer returns 422 with the remaining allowed quantity.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000002', 'A buyer who already bought 2 of a 3-per-buyer item cannot check out 2 more.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000002', 'Negative, fractional and non-numeric quantities are rejected by the DTO validation; 0 removes the line.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000003', 'An order with lines from three sellers creates exactly three fulfilment rows with the right lines.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000003', 'Delivering the same event twice leaves three rows, not six, and the second delivery is acknowledged.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000003', 'A database failure causes a nack without requeue, and the message reaches the dead-letter queue.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000004', 'Two concurrent reservations for the last unit: exactly one succeeds and the other returns 409 listing the SKU.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000004', 'A reservation older than 15 minutes no longer reduces availability, before and after cleanup.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000004', 'Completing an order removes the reservation and decrements on_hand in one transaction.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000004', 'A multi-line reservation where one line lacks stock reserves nothing.', 'MANUAL', 4),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000005', 'A replayed submission with the same key returns the original response and the fake payment client records one call.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000005', 'Concurrent submissions with the same key create one order; the other gets 409 request_in_progress.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000005', 'A different body with a used key returns 422; the same key from another buyer is independent.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000006', 'A fixture week with sales of 7,500.00 yields commission of 400.00 + 150.00 = 550.00.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000006', 'A refund for a line delivered in a previous week is deducted in the week it was issued, and a negative balance carries forward.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000006', 'A delivery at Sunday 23:59 Accra time lands in that week and one at Monday 00:00 in the next.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000006', 'No float is used in money calculations (Decimal or integer minor units only), visible in the code and tests.', 'MANUAL', 4),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000007', 'Each stock-changing operation deletes the cache key after commit, verified by tests.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000007', 'A test reproduces the stale write-back race and shows the version or tombstone prevents it.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000007', 'Under 500 concurrent readers no read shows in stock more than 1 second after sell-out.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000008', 'Joining the queue twice returns the same ticket and position.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000008', 'With an admission rate of 50/s, a test shows buyers admitted in arrival order at that rate.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000008', 'Checkout without a token, with an expired token or with a token for another sale returns 403 admission_required.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000008', 'Polling faster than every 5 seconds returns 429; at sell-out queued buyers see the sale ended.', 'MANUAL', 4),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000009', 'A decline releases the reservation and ends FAILED with no charge recorded.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000009', 'A charge followed by three order-persistence failures triggers a refund and ends COMPENSATED.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000009', 'A gateway timeout ends in CHARGE_UNKNOWN, and the recovery worker resolves it to CONFIRMED or COMPENSATED using getPaymentStatus.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000009', 'Killing the process between charge and confirm, then starting the recovery worker, completes the saga without a second charge.', 'MANUAL', 4),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000010', 'A transient failure is retried after 10s, 60s and 10m and then parked, shown by an integration test against RabbitMQ.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000010', 'A message with a null seller_id is parked on first failure with the error in its headers and does not block other messages.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000010', 'The replay command moves parked messages back and duplicate message_ids do not create duplicate fulfilments.', 'MANUAL', 3);

INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000001', 'Return 409, not 500 or 410. The mobile app already handles 409 by reloading the cart.', 'Mobile Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000002', 'The add-to-cart check is for user experience; the checkout check is the one that protects the seller. Do not skip the second.', 'Senior Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000003', 'Unbounded prefetch is how one slow worker ended up holding 40,000 unacked messages last year. Keep it small.', 'SRE', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000004', 'Compute availability from active reservations with expires_at > now() rather than relying on the cleanup job; the job is housekeeping, not correctness.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000005', 'Insert the idempotency row with status in_progress before running the handler, inside a unique constraint. That is what makes the concurrent case safe.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000006', 'Finance will compare your output against their spreadsheet for three past weeks. Keep the per-line breakdown; it is how disputes get closed.', 'Finance Operations Lead', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000006', 'Commission tiers are per seller per week. Rounding per line drifts by several cedis a week for busy sellers.', 'Senior Engineer', 2),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000007', 'Invalidate after commit, not before. Invalidating inside the transaction lets a reader repopulate the cache from the old row.', 'Principal Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000008', 'Sign admission tokens; do not just store them. Checkout pods must validate without a Redis round trip on the hot path.', 'Security Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000008', 'Tell buyers their real position. A fake progress bar generated more support tickets than a long honest wait in user testing.', 'Product Manager', 2),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000009', 'The charge reference must be stored before the gateway call, otherwise after a crash you cannot ask the gateway what happened.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000010', 'Classify errors explicitly. Retrying a validation error is how we got 1.8 million redeliveries of one message.', 'SRE', 1);

INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000001', 'PULL_REQUEST', 'Open a pull request enforcing cart inactivity expiry at checkout.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000001', 'TESTS_PASSING', 'Expiry tests with a fake clock pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000002', 'PULL_REQUEST', 'Open a pull request adding per-buyer quantity limits.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000002', 'TESTS_PASSING', 'Validation tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000003', 'PULL_REQUEST', 'Open a pull request with the order.confirmed consumer and fulfilment split.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000003', 'TESTS_PASSING', 'Consumer tests, including redelivery, pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000004', 'PULL_REQUEST', 'Open a pull request adding TTL reservations and cleanup.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000004', 'TESTS_PASSING', 'Reservation concurrency and expiry tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000005', 'PULL_REQUEST', 'Open a pull request with the idempotency interceptor for order submission.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000005', 'TESTS_PASSING', 'Replay, concurrency and key-reuse tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000006', 'PULL_REQUEST', 'Open a pull request with the payout calculation and endpoint.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000006', 'DOCUMENTATION', 'Document the payout period, commission tiers and rounding rule in the README.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000006', 'TESTS_PASSING', 'Payout fixture tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000007', 'PULL_REQUEST', 'Open a pull request adding write-path cache invalidation.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000007', 'TESTS_PASSING', 'Invalidation and race tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000008', 'PULL_REQUEST', 'Open a pull request with the waiting room and admission tokens.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000008', 'ARCHITECTURE_REVIEW', 'Explain queue fairness, token design and failure behaviour if Redis is lost in the PR description.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000008', 'TESTS_PASSING', 'Queue, admission and token tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000009', 'PULL_REQUEST', 'Open a pull request implementing the checkout saga and recovery worker.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000009', 'ARCHITECTURE_REVIEW', 'Include the state diagram and each step''s compensation in the PR description.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000009', 'TESTS_PASSING', 'Saga failure-path and crash-recovery tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000010', 'PULL_REQUEST', 'Open a pull request with the retry topology, parking queue and replay command.'),
(gen_random_uuid(), '0c000000-0000-4000-8003-500000000010', 'TESTS_PASSING', 'RabbitMQ integration tests pass in CI.');

-- MarketHub incident: blocking index build on orders during a sale
INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication
) VALUES (
    '0c000000-0000-4000-8003-600000000001',
    '00000000-0000-0000-0000-000000000003',
    '40000000-0000-0000-0000-000000000003',
    'INCIDENT #377: Buyers charged but orders not created during the weekend sale',
    'DATABASE_FAILURE',
    'SEV_1',
    'From 11:04, 38% of POST /checkout/orders requests fail with HTTP 500 after about 5 seconds. Cart and product pages are fast. Support reports buyers who received a payment confirmation SMS from their bank but see no order in MarketHub.',
    'During the busiest hour of the weekend sale, roughly 4,100 checkouts failed and 412 buyers were charged without an order. Sellers are seeing a drop in orders while stock reservations pile up.',
    'A deploy at 11:02 ran database migration 20261024_add_orders_seller_status_idx, which executed CREATE INDEX (without CONCURRENTLY) on the 210-million-row orders table. A plain CREATE INDEX holds a SHARE lock for the whole build, which blocks every INSERT into orders. Order inserts waited until the 5s statement timeout and failed, after the payment gateway had already charged the buyer, because checkout charges before persisting the order.',
    'Cancel the index build (pg_cancel_backend on the CREATE INDEX pid) to release the lock immediately, then re-run it later with CREATE INDEX CONCURRENTLY outside peak hours. Reconcile and refund (or create orders for) the charges that have no matching order.',
    '0c000000-0000-4000-8003-500000000009',
    'Reading pg_stat_activity and lock waits, knowing which DDL blocks writes, correlating a deploy with a database symptom, recognising that charge-before-persist turned a database failure into a money problem.',
    'PUBLISHED'
);

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8003-600000000001', 'METRICS', 'Checkout dashboard (10:45-11:30)',
E'POST /checkout/orders        5xx: 38.2%   p50: 5,010ms   p99: 5,020ms\nPOST /checkout/reservations  5xx: 0.1%    p99: 48ms\nGET  /cart                   5xx: 0.0%    p99: 22ms\nPayment gateway charge success: 97.8%  latency p99: 640ms (normal)\nRedis memory used: 71% (alert threshold 70%, fired 10:58)\nPostgreSQL CPU: 34%   replication lag: 0.2s\nActive reservations: 18,900 (normal at this hour: ~6,000)', 1),
('0c000000-0000-4000-8003-600000000001', 'DATABASE_INFO', 'pg_stat_activity and pg_locks on orders (11:12)',
E' pid   | state  | wait_event_type | wait_event | duration | query\n-------+--------+-----------------+------------+----------+------------------------------------------------------\n 48211 | active | -               | -          | 00:10:04 | CREATE INDEX orders_seller_status_idx ON orders (seller_id, status)\n 51002 | active | Lock            | relation   | 00:00:04 | INSERT INTO orders (id, buyer_id, total_minor, ...) VALUES ...\n 51007 | active | Lock            | relation   | 00:00:03 | INSERT INTO orders (id, buyer_id, total_minor, ...) VALUES ...\n ... 1,236 more rows waiting on Lock / relation for INSERT INTO orders\n\npg_locks: pid 48211 holds ShareLock on relation orders (granted)\n          1,238 RowExclusiveLock requests on orders (not granted)\norders: 210,448,903 rows, 96 GB', 2),
('0c000000-0000-4000-8003-600000000001', 'LOGS', 'checkout-api logs',
E'11:05:12.044 ERROR OrdersService  QueryFailedError: canceling statement due to statement timeout (statement_timeout=5000ms) INSERT INTO "orders" ...\n11:05:12.045 ERROR CheckoutController  order persistence failed after charge ch_7f2a91 succeeded; returning 500\n11:05:12.310 WARN  CacheService   Redis memory usage above 70%\n11:05:13.118 ERROR OrdersService  QueryFailedError: canceling statement due to statement timeout (statement_timeout=5000ms) INSERT INTO "orders" ...\n11:05:13.119 ERROR CheckoutController  order persistence failed after charge ch_7f2a97 succeeded; returning 500', 3),
('0c000000-0000-4000-8003-600000000001', 'DEPLOYMENT_HISTORY', 'Deploy pipeline',
E'11:02  checkout-api v7.31.0  "Seller dashboard: filter orders by status"  migrations: 20261024_add_orders_seller_status_idx\n10:40  cart-service v3.9.4  "Raise cart Redis key TTL to 24h"\n09:15  markethub-fulfilment-worker v1.6.0  "Payout report pagination"\nYesterday 16:30  checkout-api v7.30.2  "Copy change on order confirmation page"', 4);

-- MarketHub decision: paying multiple sellers from one cart
INSERT INTO decision_scenarios (
    id, company_id, title, category, business_context, engineering_context, problem,
    current_architecture, constraints, available_evidence, decision_options,
    affected_systems, relevant_competencies, difficulty, industry, publication
) VALUES (
    '0c000000-0000-4000-8003-700000000001',
    '00000000-0000-0000-0000-000000000003',
    'Multi-seller carts: one charge split later or one charge per seller',
    'TRADE_OFF',
    'Forty-one percent of MarketHub orders now contain items from more than one seller. Sellers are paid weekly from a single pooled charge, which makes partial refunds, seller-level disputes and payout reconciliation slow. Finance and the largest sellers are asking for each seller''s money to be traceable from charge to payout.',
    'Checkout makes one charge for the whole cart and records a single payment reference on the order. Fulfilment splits orders per seller after confirmation (MKH-503), and payouts are computed from delivered lines (MKH-506). The payment gateway supports per-charge metadata and refunds but has no built-in split payments.',
    'Decide how a multi-seller cart should be charged and how money is attributed to each seller, balancing buyer experience, refund and dispute handling, and engineering effort for the Checkout and Fulfilment teams.',
    'Checkout API -> Inventory Service -> Payment Gateway (one charge) -> PostgreSQL orders -> RabbitMQ order.confirmed -> Fulfilment Worker -> weekly payouts',
    'Buyers must pay once and see one bank debit where possible. Refunding one seller''s items must not require touching other sellers'' money. Gateway fees are a fixed 50 minor units plus 1.4% per charge. The Fulfilment and Payouts team has two engineers this quarter. Payout reports must reconcile to the gateway settlement file daily.',
    'Multi-seller orders: 41% of orders, average 2.6 sellers per order. Partial refunds: 9% of multi-seller orders. Payout disputes last quarter: 37, median 6 days to resolve. Per-seller charging would add about 0.9 extra fixed fees per order on average. A test of split bank debits showed 4% of buyers contacting support about multiple debits.',
    '[{"id":"single_ledger","label":"One charge plus an internal sub-ledger","summary":"Keep one charge; record per-seller allocations in a ledger at checkout time"},{"id":"per_seller","label":"One charge per seller","summary":"Charge each seller''s items separately so every charge maps to one seller"},{"id":"auth_capture","label":"One authorisation, per-seller captures","summary":"Authorise the total, capture each seller''s share as they ship"},{"id":"status_quo","label":"Keep pooled charges, improve reports","summary":"Leave payments alone and invest in payout reporting and dispute tooling"}]',
    'Checkout API, Payment Gateway, Fulfilment Worker, Payouts, Finance reporting',
    'TRADE_OFF_REASONING,SYSTEM_DESIGN,COMMUNICATION,TECHNICAL_JUDGMENT',
    'SENIOR',
    'E_COMMERCE',
    'PUBLISHED'
);
