-- ============================================================
-- V55: Jua Power (Energy) — pay-as-you-go solar home systems
-- Fictional company. KK = 13, ticket prefix JUA.
-- ============================================================

INSERT INTO companies (
    id, name, industry, description, mission, engineering_culture, technical_philosophy,
    tagline, brand_color, headquarters, founded_year, employee_count, stage, customers,
    tech_stack, company_values, publication
) VALUES (
    '0c000000-0000-4000-8013-000000000001',
    'Jua Power',
    'Energy',
    'Jua Power sells solar home systems on a pay-as-you-go plan: customers pay small amounts by mobile money and their device unlocks for a number of days. It runs the payments, unlock tokens, device telemetry and field operations behind those systems.',
    'Give every household light and power it can afford a few days at a time, and make sure that a payment always turns into energy within a minute. When a customer pays, the lights must come on, whatever the network is doing.',
    'Engineers spend a day in the field each quarter with installation agents, because the hardest bugs show up in a village with one bar of signal. We write runbooks for operators and field staff, not only for engineers. Incidents that leave a paying customer in the dark are treated as the most severe class, regardless of how many customers were affected.',
    'Design for intermittent networks: devices may be offline for days, so everything a device needs must work offline and every upload must be idempotent. Money and energy credit are ledgers, never counters that get overwritten. Keep the device-side code small and testable on a laptop. Measure battery health and repayment in the same place, because one explains the other.',
    'Pay a little, get power today, own the system in the end.',
    '#854D0E',
    'Dar es Salaam, Tanzania',
    2017,
    '501-1000',
    'Series C',
    'Rural and peri-urban households and small shops that pay for solar power in small mobile money instalments.',
    'Java 21, Spring Boot, Python 3.12, C++20, PostgreSQL, Kafka, TimescaleDB, Kubernetes',
    E'Payment in, power on\nBuild for the weakest signal\nRespect the customer at the door',
    'PUBLISHED'
);

-- Products
INSERT INTO products (id, company_id, name, description, business_purpose, target_users, technical_context, architecture_overview) VALUES
('0c000000-0000-4000-8013-300000000001', '0c000000-0000-4000-8013-000000000001', 'Jua Pay',
 'Customer accounts, mobile money payments and unlock token issuance for pay-as-you-go solar systems.',
 'Turn every mobile money payment into the right number of energy days and an unlock token on the customer''s phone within 60 seconds, with a ledger that reconciles to the operators'' settlement files to the shilling.',
 'Customers paying by mobile money, the customer care team, and finance staff who reconcile operator settlements.',
 'Java 21 Spring Boot services receive payment callbacks from several mobile money operators, credit a per-account ledger and request unlock tokens from a token service built on a C++ library. Tokens are sent by SMS and shown in USSD menus. Operators retry callbacks aggressively and settle in daily files.',
 'Operator callbacks → Callback Gateway → Accounts Service → PostgreSQL ledger. Accounts Service → Token Service (C++ token library) → Kafka payment events → SMS Worker → customer phone.'),
('0c000000-0000-4000-8013-300000000002', '0c000000-0000-4000-8013-000000000001', 'Jua Device Cloud',
 'Telemetry ingestion, battery-health analytics, firmware rollout and credit scoring for the installed fleet.',
 'Know the health of every installed system without visiting it, ship firmware safely to devices that are often offline, and offer upgrades to customers who have shown they can repay.',
 'Device platform engineers, field operations managers and the credit team.',
 'Devices send compact binary telemetry frames over GSM when signal allows and buffer up to 7 days otherwise. Python services decode frames into TimescaleDB, compute battery health and run rollout controls. The unlock token algorithm lives in a C++ library shared with firmware so device and server agree exactly.',
 'Devices → GSM → Telemetry Ingest (Python) → Kafka → TimescaleDB. Analytics jobs (Python) → battery health, credit scores. Rollout Controller → firmware cohorts.');

-- Repositories
INSERT INTO repositories (id, product_id, name, language, framework) VALUES
('0c000000-0000-4000-8013-400000000001', '0c000000-0000-4000-8013-300000000001', 'jua-accounts-service', 'Java 21', 'Spring Boot 3'),
('0c000000-0000-4000-8013-400000000002', '0c000000-0000-4000-8013-300000000002', 'jua-telemetry-analytics', 'Python 3.12', 'FastAPI'),
('0c000000-0000-4000-8013-400000000003', '0c000000-0000-4000-8013-300000000002', 'jua-token-lib', 'C++20', 'CMake + GoogleTest');

-- Teams
INSERT INTO teams (id, company_id, name, description, responsibilities, current_initiative) VALUES
('0c000000-0000-4000-8013-100000000001', '0c000000-0000-4000-8013-000000000001', 'Payments and Accounts',
 'Owns mobile money integrations, the account ledger and token issuance.',
 'Operator callback handling, idempotency, energy-day ledger, settlement reconciliation, unlock token requests and SMS delivery.',
 'Payment In, Power On'),
('0c000000-0000-4000-8013-100000000002', '0c000000-0000-4000-8013-000000000001', 'Device Platform',
 'Owns telemetry ingestion, the token library, firmware rollout and battery analytics.',
 'Telemetry frame decoding and deduplication, C++ token library, firmware cohorts and rollout halts, battery state-of-health models.',
 'Fleet Visibility'),
('0c000000-0000-4000-8013-100000000003', '0c000000-0000-4000-8013-000000000001', 'Field and Credit',
 'Owns the backend for the field-agent app and the customer credit scorecard.',
 'Install and repossession visit scheduling, agent workloads, customer credit scoring for upgrade offers.',
 'Payment In, Power On');

-- Sprints
INSERT INTO sprints (id, team_id, title, goal, status, start_date, end_date) VALUES
('0c000000-0000-4000-8013-200000000001', '0c000000-0000-4000-8013-100000000001', 'Payments Sprint 22',
 'Every operator callback credits the ledger exactly once and produces a token within 60 seconds at p95.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8013-200000000002', '0c000000-0000-4000-8013-100000000002', 'Telemetry Sprint 11',
 'Ingest buffered telemetry from reconnecting devices without duplicates or backlog, and publish battery health for the whole fleet.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8013-200000000003', '0c000000-0000-4000-8013-100000000002', 'Token and Firmware Sprint 5',
 'Ship the token library with published test vectors and make firmware rollouts halt themselves on regressions.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8013-200000000004', '0c000000-0000-4000-8013-100000000003', 'Field and Credit Sprint 8',
 'Cut unnecessary repossession visits by a third and launch an explainable upgrade-offer score.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14);

-- Initiatives
INSERT INTO engineering_initiatives (id, company_id, team_id, title, description, status) VALUES
('0c000000-0000-4000-8013-900000000001', '0c000000-0000-4000-8013-000000000001', '0c000000-0000-4000-8013-100000000001',
 'Payment In, Power On',
 'No paying customer should wait more than a minute for a working token. Covers idempotent callbacks, reconciliation, token counter integrity and fairer repossession scheduling.',
 'ACTIVE'),
('0c000000-0000-4000-8013-900000000002', '0c000000-0000-4000-8013-000000000001', '0c000000-0000-4000-8013-100000000002',
 'Fleet Visibility',
 'See the state of every device even when it has been offline for days. Covers telemetry decoding, deduplication of buffered uploads, battery health and staged firmware rollouts.',
 'ACTIVE');

-- Constraints
INSERT INTO engineering_constraints (company_id, product_id, constraint_text, severity, sort_order) VALUES
('0c000000-0000-4000-8013-000000000001', '0c000000-0000-4000-8013-300000000001', 'Every operator callback must be idempotent on the operator transaction reference and have its signature verified in constant time before any ledger write.', 'REQUIRED', 1),
('0c000000-0000-4000-8013-000000000001', '0c000000-0000-4000-8013-300000000001', 'Token counters must be read and incremented on the primary database in the same transaction that issues the token.', 'REQUIRED', 2),
('0c000000-0000-4000-8013-000000000001', '0c000000-0000-4000-8013-300000000002', 'Telemetry ingestion must be idempotent per device and frame sequence number, because devices resend buffered frames after reconnecting.', 'REQUIRED', 3);

-- Architecture (Jua Pay)
INSERT INTO architecture_components (id, product_id, name, component_type, description, technology, sort_order) VALUES
('0c000000-0000-4000-8013-800000000001', '0c000000-0000-4000-8013-300000000001', 'Callback Gateway', 'GATEWAY', 'Receives operator payment callbacks, verifies signatures and applies per-operator rate limits', 'Spring Cloud Gateway', 1),
('0c000000-0000-4000-8013-800000000002', '0c000000-0000-4000-8013-300000000001', 'Accounts Service', 'SERVICE', 'Credits energy days to account ledgers and requests unlock tokens', 'Java 21 / Spring Boot 3', 2),
('0c000000-0000-4000-8013-800000000003', '0c000000-0000-4000-8013-300000000001', 'Token Service', 'SERVICE', 'Generates keypad unlock tokens using the shared C++ token library', 'Java 21 + C++20 library', 3),
('0c000000-0000-4000-8013-800000000004', '0c000000-0000-4000-8013-300000000001', 'PostgreSQL', 'DATABASE', 'Accounts, ledger entries, token counters and payment records', 'PostgreSQL 16 (primary + read replica)', 4),
('0c000000-0000-4000-8013-800000000005', '0c000000-0000-4000-8013-300000000001', 'Payment Events', 'QUEUE', 'Payment credited and token issued events', 'Kafka', 5),
('0c000000-0000-4000-8013-800000000006', '0c000000-0000-4000-8013-300000000001', 'SMS Worker', 'WORKER', 'Sends tokens and balance messages by SMS with retries', 'Java 21', 6),
('0c000000-0000-4000-8013-800000000007', '0c000000-0000-4000-8013-300000000001', 'Mobile Money Operators', 'EXTERNAL', 'Operator payment APIs, callbacks and daily settlement files', 'HTTPS / SFTP', 7);

INSERT INTO architecture_relationships (from_component_id, to_component_id, relationship_type, label) VALUES
('0c000000-0000-4000-8013-800000000007', '0c000000-0000-4000-8013-800000000001', 'CALLS', 'payment callback'),
('0c000000-0000-4000-8013-800000000001', '0c000000-0000-4000-8013-800000000002', 'CALLS', 'verified payment'),
('0c000000-0000-4000-8013-800000000002', '0c000000-0000-4000-8013-800000000004', 'READS_WRITES', 'ledger entry'),
('0c000000-0000-4000-8013-800000000002', '0c000000-0000-4000-8013-800000000003', 'CALLS', 'issue token'),
('0c000000-0000-4000-8013-800000000003', '0c000000-0000-4000-8013-800000000004', 'READS_WRITES', 'token counter'),
('0c000000-0000-4000-8013-800000000002', '0c000000-0000-4000-8013-800000000005', 'PUBLISHES', 'token issued'),
('0c000000-0000-4000-8013-800000000005', '0c000000-0000-4000-8013-800000000006', 'CONSUMES', 'send SMS');

-- History
INSERT INTO company_history_events (company_id, title, description, event_date, sort_order) VALUES
('0c000000-0000-4000-8013-000000000001', 'First 1,000 systems', 'Jua Power installed its first thousand systems around Morogoro with tokens generated by hand-run scripts. The token algorithm was later moved into a shared C++ library so devices and servers could never disagree.', '2017', 1),
('0c000000-0000-4000-8013-000000000001', 'Double-credit weekend', 'An operator replayed a day of callbacks after an outage and some accounts were credited twice. Callback idempotency on the operator reference became a required constraint.', '2020', 2),
('0c000000-0000-4000-8013-000000000001', 'Field app and fairer repossessions', 'The field-agent app replaced paper visit lists. Repossession rules were rewritten with a grace policy after reviews showed agents visiting customers who had already paid.', '2023', 3);

-- ============================================================
-- Tickets
-- ============================================================
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8013-500000000001', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8013-200000000001', '0c000000-0000-4000-8013-400000000001',
 'JUA-301: Add an account credit endpoint with days remaining',
 'Add GET /accounts/{id}/credit returning the energy credit expiry, days remaining and amount left to own the system.',
 'Customer care answers about 2,000 calls a week asking "how many days do I have left?". The USSD menu and the care tool both need one correct answer.',
 'Build a Spring Boot service with an accounts table and a ledger_entries table (PAYMENT, ADJUSTMENT). Credit expiry is computed from ledger entries, not stored as a mutable column. Times are shown in Africa/Dar_es_Salaam, and a day of credit ends at midnight local time.',
 E'1. Implement GET /accounts/{id}/credit returning credit_expires_at, days_remaining, total_paid and balance_to_ownership in TZS.\n2. Compute expiry by replaying ledger entries in order; payments made after expiry start from the payment time, not the old expiry.\n3. Use an injectable Clock so tests can set the current time.\n4. Return 404 for unknown accounts and never expose the customer''s phone number in the response.',
 120, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 10),

('0c000000-0000-4000-8013-500000000002', 'c0000000-0000-0000-0000-000000000004', '0c000000-0000-4000-8013-200000000001', '0c000000-0000-4000-8013-400000000001',
 'JUA-304: Normalise mobile numbers on payment callbacks',
 'Normalise payer phone numbers from every operator into E.164 form so payments match the right account.',
 'Operators send numbers as 0754..., 255754..., +255 754 ... or 754.... About 1.2% of payments land in the unmatched queue only because of formatting, and those customers stay locked until care fixes it by hand.',
 'Write a PhoneNumberNormaliser in Java used by the callback handler before account lookup. Only Tanzanian mobile ranges are valid for now. Do not add a heavy dependency; a small, well-tested function is preferred.',
 E'1. Convert all common local and international formats to +255XXXXXXXXX.\n2. Strip spaces, dashes and brackets, and reject numbers with letters or the wrong length.\n3. Return a typed result (valid number or a reason) rather than throwing.\n4. Cover at least 20 formats in a parameterised JUnit test.',
 90, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 20),

('0c000000-0000-4000-8013-500000000003', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8013-200000000002', '0c000000-0000-4000-8013-400000000002',
 'JUA-307: Decode and validate binary telemetry frames',
 'Write a decoder for the 32-byte telemetry frame devices send over GSM, with checksum validation and clear rejection reasons.',
 'Telemetry is how we know a system is working without sending an agent. Corrupted frames currently crash the ingest job and drop the whole batch.',
 E'Frame layout (little-endian): device_id u32, seq u32, unix_time u32, battery_mv u16, solar_mv u16, load_ma u16, soc_pct u8, temp_c i8, flags u16, cycles u16, reserved 6 bytes, crc16 u16 (CRC-16/CCITT-FALSE over the first 30 bytes). Implement it in Python with the struct module; no device or network access is needed.',
 E'1. Decode a frame into a typed dataclass and expose decode(bytes) -> Frame | Rejection.\n2. Reject wrong length, bad CRC, soc_pct > 100 and timestamps more than 10 minutes in the future, each with its own reason.\n3. Add a POST /frames endpoint that accepts a batch of hex-encoded frames and returns per-frame results.\n4. Include round-trip tests built with an encoder helper, plus known-good fixture frames.',
 150, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 30),

('0c000000-0000-4000-8013-500000000004', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8013-200000000001', '0c000000-0000-4000-8013-400000000001',
 'JUA-312: Make operator payment callbacks verified and idempotent',
 'Verify each operator callback''s signature, then credit the ledger exactly once per operator transaction reference.',
 'Operators retry callbacks up to 6 times when our response is slow. Double credits give away energy, and unsigned callbacks would let anyone credit an account.',
 'Callbacks carry an X-Operator-Signature header with an HMAC-SHA256 of the raw body. Secrets per operator come from a stubbed SecretProvider. Build POST /callbacks/{operator} in Spring Boot over PostgreSQL.',
 E'1. Read the raw body, verify the HMAC with MessageDigest.isEqual, and return 401 without touching the database on mismatch.\n2. Enforce a unique constraint on (operator, operator_ref) and insert the payment and its ledger entry in one transaction.\n3. A repeated callback returns 200 with the original result and no new ledger entry.\n4. Test concurrent duplicate callbacks and a tampered body.',
 210, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 40),

('0c000000-0000-4000-8013-500000000005', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8013-200000000003', '0c000000-0000-4000-8013-400000000003',
 'JUA-315: Generate keypad unlock tokens in the token library',
 'Implement token generation and verification in the C++ token library: a short numeric code that unlocks a device for N days and can only be used once.',
 'Customers type the token on the device keypad, often after reading it from an SMS. The device has no network at that moment, so the token itself must carry the days and prove it came from Jua Power.',
 'Token = days (encoded) plus a truncated HMAC-SHA256 over device_id, counter and days, keyed with a per-device secret. Render as 12 decimal digits. Devices store the highest counter accepted. Use a small vetted crypto implementation vendored into the repo or a minimal one you test against published HMAC test vectors.',
 E'1. Expose generate(secret, device_id, counter, days) and verify(secret, device_id, last_counter, token) in a header-only or static library.\n2. Days range from 1 to 90; verify returns the days and the new counter or a reason (BAD_MAC, REPLAYED, OUT_OF_RANGE).\n3. Compare MACs in constant time.\n4. Publish a test-vector file and GoogleTest cases that the Java side could reuse.',
 300, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 50),

('0c000000-0000-4000-8013-500000000006', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8013-200000000001', '0c000000-0000-4000-8013-400000000001',
 'JUA-318: Reconcile operator settlement files against the ledger',
 'Build a daily job that matches an operator''s settlement CSV against our payment records and reports every difference.',
 'Finance reconciles operator settlements by hand in spreadsheets, which takes two days each month and misses small differences. Unmatched money means either a customer was not credited or we credited money we never received.',
 'Settlement files list operator_ref, msisdn, amount, fee and settled_at. Read them from a directory (stubbing the operator SFTP). Match by operator_ref and compare amounts. Write results to a reconciliation table and expose a summary endpoint.',
 E'1. Classify each record as MATCHED, MISSING_IN_LEDGER, MISSING_IN_SETTLEMENT or AMOUNT_MISMATCH.\n2. Stream the file so a 500,000-row file uses constant memory.\n3. Make reruns for the same file and date idempotent.\n4. Store amounts as integer minor units; no floating point anywhere in the job.',
 300, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 60),

('0c000000-0000-4000-8013-500000000007', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8013-200000000002', '0c000000-0000-4000-8013-400000000002',
 'JUA-321: Estimate battery state of health from charge cycles',
 'Compute a state-of-health estimate per device from decoded telemetry and flag batteries likely to fail within 90 days.',
 'Battery failures are the most common warranty claim and the most common reason customers stop paying. Replacing a battery before it fails keeps the customer powered and paying.',
 'Use decoded frames (from JUA-307 or a fixture CSV): battery voltage, state of charge, load and cycle count over time. Estimate usable capacity from full-discharge segments and compare with the rated 12 Ah. Keep the method simple and explainable.',
 E'1. Implement estimate_soh(frames) returning a percentage, the number of segments used and a confidence level.\n2. Ignore segments with gaps longer than 2 hours or temperatures above 45 °C.\n3. Flag devices with SOH below 70% or a decline faster than 2 points per month.\n4. Expose GET /devices/{id}/battery-health and test with synthetic healthy and degrading batteries.',
 270, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 70),

('0c000000-0000-4000-8013-500000000008', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8013-200000000004', '0c000000-0000-4000-8013-400000000001',
 'JUA-324: Schedule repossession visits with a grace policy',
 'Generate each field agent''s daily visit list from overdue accounts, applying the grace policy so customers who are trying to pay are not visited.',
 'Repossession visits cost money and damage trust. Reviews found 30% of visits went to customers who had paid part of their arrears in the last week.',
 'Accounts have a ledger, an assigned area and a last-payment date. Agents have a home area and a daily capacity of 8 visits. Build a Spring Boot job and GET /agents/{id}/visits?date= endpoint over PostgreSQL with seed data.',
 E'1. Include accounts more than 30 days past credit expiry, excluding any with a payment in the last 7 days or an open care ticket.\n2. Order visits by days overdue, then by remaining balance, and cap at each agent''s capacity.\n3. Leave unassigned accounts in an overflow list rather than overloading an agent.\n4. Record why each account was included or excluded so care staff can explain it.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 80),

('0c000000-0000-4000-8013-500000000009', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8013-200000000002', '0c000000-0000-4000-8013-400000000002',
 'JUA-330: Deduplicate and order buffered telemetry from reconnecting devices',
 'Make telemetry ingestion idempotent and order-aware so devices that resend days of buffered frames do not create duplicates or backlogs.',
 'After a GSM outage, thousands of devices reconnect at once and resend everything they buffered. Duplicates inflate energy-use reports and slow ingestion for everyone.',
 'Frames carry a per-device sequence number. Build an ingest worker in Python that consumes batches (stub the Kafka consumer with an in-process queue) and writes to PostgreSQL or SQLite. Acknowledge quickly so devices stop resending.',
 E'1. Upsert on (device_id, seq) so duplicates are acknowledged without a second write.\n2. Accept frames up to 7 days late and out of order; track gaps per device and report missing ranges.\n3. Write in batches of up to 1,000 frames and acknowledge a batch only after it is committed.\n4. Show with a test that ingesting the same 50,000 frames twice in shuffled order gives identical tables.',
 360, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 90),

('0c000000-0000-4000-8013-500000000010', 'c0000000-0000-0000-0000-000000000004', '0c000000-0000-4000-8013-200000000003', '0c000000-0000-4000-8013-400000000003',
 'JUA-333: Recover token counter drift between device and server',
 'Add a bounded acceptance window and a signed resync token so a device and the server can recover when their token counters drift.',
 'When tokens are lost (an SMS never arrives) or issued with a stale counter, customers enter a valid token and the device refuses it. Each case needs a care call and sometimes a field visit.',
 'Extend the C++ token library. The device keeps last_counter and accepts a token whose counter is greater than last_counter and within a window of 16. A resync token, signed with a separate key, sets last_counter to an exact value. Simulate the device in a small C++ program.',
 E'1. Accept tokens within the window and reject counters at or below last_counter as REPLAYED.\n2. Implement resync tokens with their own key and a domain-separation prefix so a normal token can never act as one.\n3. Write a simulator test: issue 40 tokens, drop random ones, apply the rest in order, and show the device recovers with at most one resync.\n4. Keep all MAC comparisons constant-time and document the window choice.',
 360, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 100),

('0c000000-0000-4000-8013-500000000011', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8013-200000000003', '0c000000-0000-4000-8013-400000000002',
 'JUA-337: Stage firmware rollouts and halt on health regressions',
 'Build a rollout controller that moves a firmware version through cohorts and halts automatically when device health gets worse.',
 'A firmware bug that bricks devices means field visits to thousands of homes. Rollouts today are a manual percentage changed by whoever is on call.',
 'Devices report firmware_version, reboot count and upload success in telemetry. Model cohorts at 1%, 5%, 25% and 100% of the fleet, chosen by a stable hash of device_id. Compare each cohort''s reboot rate and upload success against devices on the previous version over the same window.',
 E'1. Implement a controller state machine (PENDING, ROLLING, HALTED, COMPLETE) persisted in a table.\n2. Advance a cohort only after 48 hours and at least 500 reporting devices.\n3. Halt when reboot rate exceeds the baseline by more than 25% or upload success drops by more than 3 points, and record the evidence.\n4. Expose the rollout status endpoint and test advance and halt paths with synthetic telemetry.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 110),

('0c000000-0000-4000-8013-500000000012', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8013-200000000004', '0c000000-0000-4000-8013-400000000002',
 'JUA-341: Build an explainable credit score for upgrade offers',
 'Score customers for upgrade offers (a TV or a larger battery) from repayment history, with points-based reasons the customer can understand.',
 'Customers who have repaid well are the best candidates for an upgrade, but offers sent to customers who are struggling cause defaults and repossessions. The credit team needs a score they can explain at the door.',
 'Use only repayment and usage features: on-time ratio, longest lapse in days, months since install, average top-up size, and battery health. Implement a points-based scorecard with fixed weights in Python, plus a backtest over a fixture dataset with known outcomes.',
 E'1. Implement score(account_history) returning a 0 to 100 score, a band (OFFER, WAIT, NO_OFFER) and the top three point contributions.\n2. Do not use gender, age, location or phone model as inputs, and add a test that fails if they appear in the feature set.\n3. Report approval rate and default rate per band from the backtest.\n4. Version the scorecard and include the version in every response.',
 360, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 120);

-- Acceptance criteria
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000001', 'A payment after expiry extends credit from the payment time; a payment before expiry extends from the old expiry.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000001', 'Days remaining is correct around local midnight, tested with a fixed Clock.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000001', 'The response contains no phone number or other personal field.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000002', 'All listed local and international formats normalise to the same E.164 number.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000002', 'Invalid input returns a reason instead of throwing.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000002', 'The callback handler uses the normaliser before account lookup.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000003', 'Encode then decode returns the original values for all fields.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000003', 'A frame with one flipped bit is rejected with BAD_CRC.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000003', 'One bad frame in a batch does not stop the other frames being decoded.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000004', 'A tampered body returns 401 and writes nothing.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000004', 'Ten concurrent copies of one callback create exactly one ledger entry.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000004', 'Signature comparison uses MessageDigest.isEqual over the raw request bytes.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000005', 'Generated tokens verify and return the original number of days.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000005', 'Reusing a token returns REPLAYED; changing any digit returns BAD_MAC.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000005', 'The HMAC implementation passes published HMAC-SHA256 test vectors.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000006', 'Each of the four classifications is covered by a fixture file and test.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000006', 'Running the job twice for the same file produces the same results with no duplicates.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000006', 'Amounts are handled as integers in minor units throughout.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000007', 'A synthetic battery losing 1% capacity a month is flagged when it crosses 70%.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000007', 'Segments with long gaps or high temperature are excluded.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000007', 'The endpoint returns SOH, segments used and confidence.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000008', 'Accounts with a payment in the last 7 days are never on a visit list.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000008', 'No agent receives more visits than their capacity; extra accounts go to overflow.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000008', 'Every included or excluded account has a recorded reason.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000009', 'Ingesting the same frames twice in shuffled order yields identical tables.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000009', 'Missing sequence ranges are reported per device.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000009', 'Acknowledgements are sent only after the batch commits.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000010', 'Tokens within the window are accepted after dropped tokens; replays are rejected.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000010', 'A normal token cannot be accepted as a resync token, shown by a test.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000010', 'The simulator test recovers with at most one resync.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000011', 'A healthy rollout advances through all four cohorts.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000011', 'A cohort with a 40% higher reboot rate halts the rollout and records the evidence.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000011', 'Cohort membership is stable for a device across runs.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000012', 'Every score includes a band, version and top three contributions.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000012', 'A test fails if a protected attribute is added to the features.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000012', 'The backtest reports approval and default rates per band.', 'MANUAL', 3);

-- Engineering notes
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000001', 'Derive credit from the ledger every time. A stored expiry column drifted from the ledger twice last year.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000002', 'Leading zero handling is where most bugs are: 0754 and 754 are the same subscriber.', 'Senior Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000003', 'Device clocks drift when the battery runs flat. Treat future timestamps as suspicious, not fatal to the batch.', 'Firmware Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000004', 'Verify against the raw bytes before Jackson touches them. Re-serialised JSON will not match the operator''s signature.', 'Security Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000004', 'Respond within 3 seconds; operators start retrying after 5.', 'SRE', 2),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000005', 'Twelve digits is a usability limit: customers read tokens from SMS and type them on a 12-key pad. Document the security margin that truncation leaves.', 'Principal Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000006', 'Operators sometimes settle a payment the day after it was made. Match on reference, not on date.', 'Finance Lead', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000007', 'Explain the estimate in terms an operations manager can act on. A confidence level matters more than a second decimal place.', 'Data Scientist', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000008', 'Repossession is the last resort. If in doubt, leave the account off the list and record why.', 'Field Operations Manager', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000009', 'Fast acknowledgement of duplicates is the point. Devices that wait too long for an ack resend the whole buffer.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000010', 'A bigger window is friendlier but accepts more old tokens. Write down why 16 is enough given how often SMS is lost.', 'Security Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000011', 'Compare cohorts against devices on the old firmware during the same days. Weather changes solar input, and so reboot rates, week to week.', 'SRE', 1),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000012', 'Customers and agents will ask why they got WAIT. Reasons should read like "two lapses longer than 10 days", not feature names.', 'Credit Lead', 1);

-- Completion requirements
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000001', 'PULL_REQUEST', 'Open a pull request with the endpoint, ledger replay and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000001', 'TESTS_PASSING', 'Expiry and midnight-boundary tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000002', 'PULL_REQUEST', 'Open a pull request with the normaliser and parameterised tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000002', 'TESTS_PASSING', 'All format tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000003', 'PULL_REQUEST', 'Open a pull request with the decoder, endpoint and fixtures.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000003', 'TESTS_PASSING', 'Round-trip and rejection tests pass with pytest.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000004', 'PULL_REQUEST', 'Open a pull request with signature verification and idempotent crediting.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000004', 'TESTS_PASSING', 'Concurrency and tamper tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000005', 'PULL_REQUEST', 'Open a pull request with the library, test vectors and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000005', 'DOCUMENTATION', 'Document the token format and the effect of truncation in the README.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000006', 'PULL_REQUEST', 'Open a pull request with the reconciliation job and summary endpoint.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000006', 'TESTS_PASSING', 'Classification and rerun tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000007', 'PULL_REQUEST', 'Open a pull request with the estimator and endpoint.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000007', 'DOCUMENTATION', 'Explain the method and its limits in the README.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000008', 'PULL_REQUEST', 'Open a pull request with the scheduling job and endpoint.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000008', 'TESTS_PASSING', 'Grace policy and capacity tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000009', 'PULL_REQUEST', 'Open a pull request with the ingest worker and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000009', 'TESTS_PASSING', 'Duplicate, out-of-order and gap tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000010', 'PULL_REQUEST', 'Open a pull request with the window, resync tokens and simulator.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000010', 'ARCHITECTURE_REVIEW', 'Justify the window size and key separation in the PR description.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000011', 'PULL_REQUEST', 'Open a pull request with the rollout controller and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000011', 'ARCHITECTURE_REVIEW', 'Explain the halt thresholds and the baseline comparison in the PR.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000012', 'PULL_REQUEST', 'Open a pull request with the scorecard, backtest and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8013-500000000012', 'DOCUMENTATION', 'Document each feature, its points and why excluded attributes are excluded.');

-- ============================================================
-- Incidents
-- ============================================================
INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication
) VALUES (
    '0c000000-0000-4000-8013-600000000001',
    '0c000000-0000-4000-8013-000000000001',
    '0c000000-0000-4000-8013-300000000001',
    'INCIDENT #512: Customers paid but their devices reject the new token',
    'DATA_INCONSISTENCY',
    'SEV_1',
    'Since 18:10 EAT, customer care calls about "token not accepted" jumped from about 15 an hour to 340 an hour. Payments are credited and SMS tokens are delivered, but devices show REPLAYED when customers enter them.',
    'Paying customers are left without power in the evening. About 6% of tokens issued since 18:10 are rejected by devices, concentrated in the evening payment peak.',
    'Release 7.3.0 moved the token counter read in the Token Service to the read replica to reduce primary load. During the evening peak, replica lag reached 20 to 45 seconds. When a customer paid twice in quick succession, or a care agent reissued a token, the second request read a stale counter and issued a token with a counter the device had already accepted, so the device rejected it as REPLAYED.',
    'Roll back 7.3.0 (or route counter reads back to the primary), then reissue tokens for affected accounts with a fresh counter, using resync tokens where devices have drifted.',
    '0c000000-0000-4000-8013-500000000010',
    'Tracing a customer-visible symptom to a data path, recognising read-after-write hazards with replicas, ignoring a coincident provider degradation, planning customer recovery after the rollback.',
    'PUBLISHED'
);

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8013-600000000001', 'LOGS', 'Token Service issue log for one affected account',
E'2026-10-20T18:41:02+03:00 INFO token.issue account=JP-118204 device=D-0091 counter_read=412 counter_written=413 days=3 source=replica\n2026-10-20T18:41:31+03:00 INFO token.issue account=JP-118204 device=D-0091 counter_read=412 counter_written=413 days=2 source=replica\n2026-10-20T18:43:10+03:00 WARN care.ticket account=JP-118204 "second token rejected on keypad: REPLAYED"\n-- since 18:10: 1,912 issuances where counter_written equals an earlier issuance for the same device; all have source=replica\n-- before 7.3.0 the log field source was always primary', 1),
('0c000000-0000-4000-8013-600000000001', 'DATABASE_INFO', 'PostgreSQL replication status',
E'time    replica_lag_s   primary_cpu   replica_cpu   write_tps\n17:30         0.4           61%           22%        410\n18:00         3.1           48%           57%        690\n18:30        27.8           44%           81%       1,240\n19:00        44.6           43%           88%       1,310\n19:30        19.2           46%           73%         980\n\nNote: analytics exports also run on the replica from 18:00 daily.', 2),
('0c000000-0000-4000-8013-600000000001', 'DEPLOYMENT_HISTORY', 'Recent deployments',
E'Today 14:20  token-service 7.3.0     "Read token counters from replica to offload primary"\nToday 11:05  sms-worker 3.8.2        "Switch SMS route for operator B to backup aggregator"\nYesterday    accounts-service 9.12.0 "Add ledger entry type ADJUSTMENT"\nLast week    firmware 2.7.4 (25% cohort)', 3),
('0c000000-0000-4000-8013-600000000001', 'PROVIDER_STATUS', 'SMS aggregator and operator status',
E'SMS aggregator (primary):  degraded 17:50-18:30, median delivery 41 s (normal 6 s)\nSMS aggregator (backup):   operational\nOperator A payments API:   operational\nOperator B payments API:   operational\n\nToken SMS delivery success today: 99.2% (normal 99.4%)', 4);

INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication
) VALUES (
    '0c000000-0000-4000-8013-600000000002',
    '0c000000-0000-4000-8013-000000000001',
    '0c000000-0000-4000-8013-300000000002',
    'INCIDENT #527: Telemetry backlog grows for hours after a regional GSM outage',
    'QUEUE_BACKLOG',
    'SEV_2',
    'After a GSM outage in the Mwanza region ended at 09:40, telemetry consumer lag climbed past 9 million messages and kept growing for four hours. Battery-health and field dashboards show data more than 5 hours old for the whole fleet, not only Mwanza.',
    'Field agents work from stale device status and the firmware rollout controller paused itself for lack of data. No customer lost power, but repossession and maintenance lists for the day are unreliable.',
    'Firmware 2.8.0, rolled out to 60% of devices last week, removed random jitter from the reconnect upload and resends the full 7-day buffer if an acknowledgement does not arrive within 10 seconds. When about 38,000 Mwanza devices reconnected together, ingestion slowed, acknowledgements took longer than 10 seconds, and 2.8.0 devices resent their whole buffers repeatedly. Most of the backlog is duplicate frames from firmware 2.8.0 devices.',
    'Halt the 2.8.0 rollout, acknowledge duplicate frames immediately without a database write, and rate-limit uploads per device; scale consumers only after duplicates are shed. Permanent fix: idempotent, fast-acknowledging ingestion and restoring jitter and backoff in firmware.',
    '0c000000-0000-4000-8013-500000000009',
    'Separating the trigger (the outage) from the cause (retry amplification), reading queue and duplicate metrics by firmware version, mitigating before scaling.',
    'PUBLISHED'
);

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8013-600000000002', 'QUEUE_INFO', 'Kafka topic telemetry.frames consumer group ingest',
E'time    consumer_lag    produce_rate/s   consume_rate/s   consumers\n09:30        12,400          1,900            1,950            12\n09:50       640,000         41,000            6,800            12\n10:30     3,820,000         38,500            6,600            12\n11:30     7,100,000         33,000            6,900            24 (scaled at 11:05)\n13:30     9,350,000         31,800            7,400            24\n\nNote: doubling consumers barely raised consume rate; database write latency p99 at 1.9 s.', 1),
('0c000000-0000-4000-8013-600000000002', 'METRICS', 'Frames received by firmware version (10:00-13:00)',
E'firmware   devices_reporting   frames_received   unique_frames   duplicate_ratio   uploads/device/hour\n2.7.4             61,200          9,800,000       8,950,000            1.09x                 1.2\n2.8.0             92,400        281,000,000      44,100,000            6.37x                 19.8\n\nAck latency p50: 14.2 s (device ack timeout on 2.8.0: 10 s, on 2.7.4: 60 s)', 2),
('0c000000-0000-4000-8013-600000000002', 'PROVIDER_STATUS', 'GSM operator network status',
E'Operator A: outage in Mwanza region 2026-10-19 02:15 → 2026-10-19 09:40 (resolved)\nOperator A: all other regions operational\nOperator B: operational\n\nDevices affected by the outage: ~38,000 (buffers of up to 7.5 hours of frames)', 3),
('0c000000-0000-4000-8013-600000000002', 'DEPLOYMENT_HISTORY', 'Recent deployments',
E'6 days ago   firmware 2.8.0 to 60% cohort  "Faster telemetry sync: remove reconnect jitter, resend buffer if no ack in 10 s"\n2 days ago   telemetry-ingest 5.2.1      "Upgrade Python to 3.12.6"\nToday 08:30  analytics 4.0.3            "New battery-health dashboard query"', 4);

-- ============================================================
-- Decision scenario
-- ============================================================
INSERT INTO decision_scenarios (
    id, company_id, title, category, business_context, engineering_context, problem,
    current_architecture, constraints, available_evidence, decision_options,
    affected_systems, relevant_competencies, difficulty, industry, publication
) VALUES (
    '0c000000-0000-4000-8013-700000000001',
    '0c000000-0000-4000-8013-000000000001',
    'How should credit reach devices when GSM coverage is unreliable?',
    'ARCHITECTURE',
    'Jua Power is expanding into districts where mobile coverage is patchy. Today customers receive a 12-digit token by SMS and type it into the device keypad. Product wants payments to unlock devices without any typing, and the next hardware batch includes a GSM modem in every unit.',
    'Keypad tokens work fully offline but depend on SMS delivery and correct typing. Remote unlock over GSM would let the server push credit directly but needs a reliable, authenticated command channel to devices that may be offline for days. Token counters are already a source of drift incidents.',
    'Choose how credit is delivered to devices for the next hardware generation, and how the existing keypad fleet fits in, without leaving a paying customer in the dark when the network is down.',
    'Operator callback → Accounts Service → Token Service (C++ token library) → SMS → customer types token on keypad. Devices upload telemetry over GSM when signal allows.',
    'A payment must result in power within 10 minutes for 99% of customers, including those with no signal at home. Devices must not be unlockable by anyone other than Jua Power. The current 400,000 keypad devices stay in service for at least 4 more years. Engineering capacity is one squad for two quarters.',
    'Token-related care calls: about 2,600 a week. SMS delivery failure: 0.6%. Devices with no telemetry for more than 48 hours: 11% of fleet, 23% in the new districts. Median time from payment to token entry: 7 minutes. GSM modem adds about 4 USD per unit.',
    '[{"id":"keypad_only","label":"Keep keypad tokens for all devices","summary":"Proven offline path; does nothing about typing errors and SMS loss"},{"id":"remote_only","label":"Remote unlock over GSM for new devices","summary":"No typing, but customers without signal wait for coverage"},{"id":"hybrid","label":"Remote unlock with keypad token fallback","summary":"Push signed credit over GSM and still send a token that works offline; both paths share one counter"},{"id":"prepaid_window","label":"Longer prepaid windows with grace days","summary":"Fewer unlock events by selling longer periods and adding automatic grace days"}]',
    'Token Service, Accounts Service, SMS Worker, Device firmware, Telemetry Ingest',
    'SYSTEM_DESIGN,TRADE_OFF_REASONING,RELIABILITY,SECURITY',
    'SENIOR',
    'ENERGY',
    'PUBLISHED'
);
