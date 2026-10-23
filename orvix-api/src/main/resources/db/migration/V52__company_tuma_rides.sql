-- ============================================================
-- V52: Tuma Rides (Mobility) — fictional company content
-- Ride-hailing for cars and motorbike taxis, HQ Kampala.
-- KK = 10. Ticket prefix TMA.
-- ============================================================

-- ------------------------------------------------------------
-- Company
-- ------------------------------------------------------------
INSERT INTO companies (
    id, name, industry, description, mission, engineering_culture, technical_philosophy,
    tagline, brand_color, headquarters, founded_year, employee_count, stage, customers,
    tech_stack, company_values, publication
) VALUES (
    '0c000000-0000-4000-8010-000000000001',
    'Tuma Rides',
    'Mobility',
    'Tuma Rides matches riders with car and motorbike-taxi drivers across East African cities. It runs dispatch, pricing, cash and mobile-money payments, and daily driver payouts on one platform.',
    'Get every rider a safe, fairly priced ride within minutes, and get every driver paid for every trip by the next morning. We build for streets where connectivity drops, cash is common and a motorbike taxi is often the fastest way across town.',
    'Engineers ride with drivers for a day during onboarding and every quarter after that. Dispatch, pricing and payouts each have an owning team that is on call for it, and every SEV_1 or SEV_2 gets a written postmortem within five working days. We prefer small services with clear contracts over shared databases.',
    'Location data is noisy, so every service treats a ping as a claim to be checked, not a fact. Money moves through an append-only ledger in minor units, and every payment callback is idempotent. Prices must be explainable to a rider in one sentence, so pricing models are simple, capped and observable. When a dependency fails, the trip should still complete, and we reconcile afterwards.',
    'Fair rides on two wheels or four, with drivers paid every morning.',
    '#3F6212',
    'Kampala, Uganda',
    2019,
    '201-500',
    'Series B',
    'Riders in fast-growing cities who need cars or motorbike taxis on demand, and the independent drivers who earn on the platform.',
    'Kotlin, Spring Boot, Go, Python, FastAPI, PostgreSQL, Redis, Kafka, Kubernetes',
    E'A driver''s earnings are sacred\nSafety features never degrade silently\nExplain the price in one sentence',
    'PUBLISHED'
);

-- ------------------------------------------------------------
-- Products
-- ------------------------------------------------------------
INSERT INTO products (id, company_id, name, description, business_purpose, target_users, technical_context, architecture_overview) VALUES
('0c000000-0000-4000-8010-300000000001', '0c000000-0000-4000-8010-000000000001',
 'Tuma Ride',
 'The ride platform: driver location ingestion, rider-driver matching, ETAs, dynamic pricing and the trip lifecycle for cars and motorbike taxis.',
 'Match a rider with a nearby driver in under 10 seconds, quote a fare the rider can trust, and carry the trip from request to completion even when phones lose signal mid-ride.',
 'Riders booking cars and motorbike taxis (called bodas) in the rider app, and drivers accepting offers in the driver app.',
 'Go services handle the hot path: about 9,000 online drivers in Kampala at peak send a location ping every 4 seconds, and dispatch keeps an in-memory geohash index of available drivers. Python services compute surge multipliers per zone every minute and calibrate ETAs from completed trips. Trip state lives in PostgreSQL; Redis holds driver availability and short-lived offers.',
 'Driver app → Location Ingest (Go) → Redis + Kafka driver-locations topic → Dispatch (Go) matches riders to drivers and owns trip state in PostgreSQL. Pricing (Python) reads supply and demand per zone and publishes surge multipliers that Dispatch applies to fare quotes.'),
('0c000000-0000-4000-8010-300000000002', '0c000000-0000-4000-8010-000000000001',
 'Tuma Pay',
 'Rider payments by cash or mobile money, the driver wallet ledger and the daily driver payout run.',
 'Collect trip payments through cash or mobile money, net the commission drivers owe on cash trips, and pay every driver their balance by 06:00 the next morning.',
 'Riders paying for trips, drivers checking their wallet, and the finance team reconciling mobile-money settlements.',
 'Kotlin Spring Boot services backed by PostgreSQL. Payments arrive as asynchronous callbacks from two mobile-money aggregators that retry on any non-200 response. The driver wallet is an append-only ledger in Ugandan shillings (UGX, no minor unit in practice, stored as integer shillings). The payout run sends one disbursement per driver per business day.',
 'Dispatch publishes trip-completed events → Tuma Pay records the charge and commission in the ledger. Mobile-money callbacks → Payments API → ledger. Nightly payout worker reads ledger balances → disbursement API of the aggregator.');

-- ------------------------------------------------------------
-- Repositories
-- ------------------------------------------------------------
INSERT INTO repositories (id, product_id, name, language, framework) VALUES
('0c000000-0000-4000-8010-400000000001', '0c000000-0000-4000-8010-300000000001', 'tuma-trip-core', 'Go 1.23', 'chi + gRPC'),
('0c000000-0000-4000-8010-400000000002', '0c000000-0000-4000-8010-300000000001', 'tuma-pricing', 'Python 3.12', 'FastAPI'),
('0c000000-0000-4000-8010-400000000003', '0c000000-0000-4000-8010-300000000002', 'tuma-pay', 'Kotlin 2.0', 'Spring Boot 3');

-- ------------------------------------------------------------
-- Teams
-- ------------------------------------------------------------
INSERT INTO teams (id, company_id, name, description, responsibilities, current_initiative) VALUES
('0c000000-0000-4000-8010-100000000001', '0c000000-0000-4000-8010-000000000001',
 'Dispatch and Marketplace',
 'Owns everything between a rider tapping Request and a driver arriving: location ingestion, matching, ETAs and pricing.',
 'Driver location ingestion, the available-driver index, rider-driver matching and offers, the trip state machine, ETA estimation, surge pricing and caps.',
 'Faster, fairer matching'),
('0c000000-0000-4000-8010-100000000002', '0c000000-0000-4000-8010-000000000001',
 'Payments and Driver Earnings',
 'Owns money: cash and mobile-money collection, the driver wallet ledger and daily payouts.',
 'Mobile-money callback handling, the wallet ledger, cash commission netting, the nightly payout run, settlement reconciliation with aggregators.',
 'Paid by six'),
('0c000000-0000-4000-8010-100000000003', '0c000000-0000-4000-8010-000000000001',
 'Trust and Safety',
 'Keeps riders and drivers safe and keeps the marketplace honest.',
 'SOS alerts and the safety desk integration, trip sharing, GPS spoofing detection, rider-driver collusion detection, account enforcement tooling.',
 'Safety you can rely on');

-- ------------------------------------------------------------
-- Sprints
-- ------------------------------------------------------------
INSERT INTO sprints (id, team_id, title, goal, status, start_date, end_date) VALUES
('0c000000-0000-4000-8010-200000000001', '0c000000-0000-4000-8010-100000000001',
 'Dispatch Sprint 18', 'Cut median time-to-match in Kampala Central from 14 s to under 8 s and remove invalid trip state transitions.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8010-200000000002', '0c000000-0000-4000-8010-100000000001',
 'Pricing and ETA Sprint 6', 'Ship capped, smoothed surge and bring pickup ETA error under 90 seconds at p50 for boda trips.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8010-200000000003', '0c000000-0000-4000-8010-100000000002',
 'Driver Earnings Sprint 11', 'Zero double-credited mobile-money payments and every driver payout sent by 06:00 EAT.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8010-200000000004', '0c000000-0000-4000-8010-100000000003',
 'Trust and Safety Sprint 4', 'Guarantee every SOS alert reaches the safety desk within 15 seconds and flag spoofed driver locations before they distort dispatch.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14);

-- ------------------------------------------------------------
-- Initiatives, constraints, history
-- ------------------------------------------------------------
INSERT INTO engineering_initiatives (id, company_id, team_id, title, description, status) VALUES
('0c000000-0000-4000-8010-900000000001', '0c000000-0000-4000-8010-000000000001', '0c000000-0000-4000-8010-100000000001',
 'Faster, fairer matching',
 'A three-sprint initiative to replace the nearest-by-straight-line matcher with a geohash index, clean up trip state transitions, and make surge pricing capped and predictable for riders.',
 'ACTIVE'),
('0c000000-0000-4000-8010-900000000002', '0c000000-0000-4000-8010-000000000001', '0c000000-0000-4000-8010-100000000002',
 'Paid by six',
 'Every driver receives their net earnings by 06:00 East Africa Time the morning after they drive, with cash commission netted correctly and no payment ever counted twice.',
 'ACTIVE');

INSERT INTO engineering_constraints (company_id, product_id, constraint_text, severity, sort_order) VALUES
('0c000000-0000-4000-8010-000000000001', '0c000000-0000-4000-8010-300000000001', 'Surge multipliers must never exceed 2.0x and must never change by more than 0.25 within a five-minute window in a zone.', 'REQUIRED', 1),
('0c000000-0000-4000-8010-000000000001', '0c000000-0000-4000-8010-300000000002', 'Wallet balances change only through append-only ledger entries in integer UGX. No UPDATE of a balance column, ever.', 'REQUIRED', 2),
('0c000000-0000-4000-8010-000000000001', NULL, 'Rider and driver phone numbers and exact home locations must never appear in logs or metrics labels; mask phone numbers to the last three digits.', 'REQUIRED', 3);

INSERT INTO company_history_events (company_id, title, description, event_date, sort_order) VALUES
('0c000000-0000-4000-8010-000000000001', 'Boda launch in Kampala', 'Tuma started with motorbike taxis only, dispatched by a single Kotlin service and a PostgreSQL table of driver positions.', '2019', 1),
('0c000000-0000-4000-8010-000000000001', 'Dispatch rewritten in Go', 'Location ingestion and matching moved from the Kotlin monolith to Go services with an in-memory driver index after Friday-evening peaks pushed matching past 40 seconds.', '2021', 2),
('0c000000-0000-4000-8010-000000000001', 'Surge cap adopted', 'After riders complained about 3.4x fares during a rainstorm, Tuma capped surge at 2.0x and published how the multiplier is computed.', '2023', 3);

-- ------------------------------------------------------------
-- Architecture (Tuma Ride)
-- ------------------------------------------------------------
INSERT INTO architecture_components (id, product_id, name, component_type, description, technology, sort_order) VALUES
('0c000000-0000-4000-8010-800000000001', '0c000000-0000-4000-8010-300000000001', 'Edge Gateway', 'GATEWAY', 'Authenticates rider and driver apps, rate limits, routes HTTP and gRPC traffic.', 'Envoy', 1),
('0c000000-0000-4000-8010-800000000002', '0c000000-0000-4000-8010-300000000001', 'Location Ingest', 'SERVICE', 'Accepts batched driver location pings, validates them and fans them out.', 'Go 1.23', 2),
('0c000000-0000-4000-8010-800000000003', '0c000000-0000-4000-8010-300000000001', 'Dispatch', 'SERVICE', 'Keeps the available-driver geohash index, sends offers to drivers and owns the trip state machine.', 'Go 1.23 / gRPC', 3),
('0c000000-0000-4000-8010-800000000004', '0c000000-0000-4000-8010-300000000001', 'Pricing', 'SERVICE', 'Computes fare quotes, per-zone surge multipliers and calibrated ETAs.', 'Python 3.12 / FastAPI', 4),
('0c000000-0000-4000-8010-800000000005', '0c000000-0000-4000-8010-300000000001', 'Driver Availability Cache', 'CACHE', 'Last known position, status and freshness of every online driver.', 'Redis 7', 5),
('0c000000-0000-4000-8010-800000000006', '0c000000-0000-4000-8010-300000000001', 'driver-locations topic', 'QUEUE', 'Stream of validated pings consumed by dispatch, pricing and safety.', 'Kafka', 6),
('0c000000-0000-4000-8010-800000000007', '0c000000-0000-4000-8010-300000000001', 'Trips DB', 'DATABASE', 'Trips, offers and trip events.', 'PostgreSQL 16', 7);

INSERT INTO architecture_relationships (from_component_id, to_component_id, relationship_type, label) VALUES
('0c000000-0000-4000-8010-800000000001', '0c000000-0000-4000-8010-800000000002', 'CALLS', 'location batches'),
('0c000000-0000-4000-8010-800000000001', '0c000000-0000-4000-8010-800000000003', 'CALLS', 'trip requests'),
('0c000000-0000-4000-8010-800000000002', '0c000000-0000-4000-8010-800000000005', 'READS_WRITES', 'last position'),
('0c000000-0000-4000-8010-800000000002', '0c000000-0000-4000-8010-800000000006', 'PUBLISHES', 'validated pings'),
('0c000000-0000-4000-8010-800000000003', '0c000000-0000-4000-8010-800000000006', 'CONSUMES', 'update index'),
('0c000000-0000-4000-8010-800000000003', '0c000000-0000-4000-8010-800000000007', 'READS_WRITES', 'trip state'),
('0c000000-0000-4000-8010-800000000003', '0c000000-0000-4000-8010-800000000004', 'CALLS', 'fare quote'),
('0c000000-0000-4000-8010-800000000004', '0c000000-0000-4000-8010-800000000005', 'READS_WRITES', 'zone supply');

-- ------------------------------------------------------------
-- Tickets
-- ------------------------------------------------------------
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES

('0c000000-0000-4000-8010-500000000001', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8010-200000000001', '0c000000-0000-4000-8010-400000000001',
 'TMA-201: Validate driver location pings at the ingest endpoint',
 'Add validation to the batched location endpoint so impossible or malformed pings are rejected before they reach dispatch.',
 'Dispatch matches riders to drivers using the last known position. A single bad ping (0,0 coordinates, a timestamp in the future, a 2 km accuracy circle) can put a driver on the wrong side of the city and send a rider an offer from a driver who is nowhere near.',
 'Build a small Go HTTP service with POST /v1/drivers/{driverId}/locations that accepts a JSON batch of up to 50 pings: {lat, lng, accuracy_m, recorded_at (RFC 3339), speed_mps, heading}. Store accepted pings in an in-memory repository behind an interface (LocationStore) and publish them to a Publisher interface; a fake publisher that records messages is enough.',
 E'1. Reject pings with latitude outside -90..90, longitude outside -180..180, or exactly (0,0).\n2. Reject pings with accuracy_m above 100, and pings whose recorded_at is more than 30 seconds in the future or more than 10 minutes in the past, using an injectable clock.\n3. Drop duplicates (same driver and recorded_at) within a batch and against the last stored ping.\n4. Return 200 with {accepted, rejected: [{index, reason}]}; return 400 only when the body is not valid JSON or the batch exceeds 50.\n5. Publish only accepted pings, ordered by recorded_at.',
 150, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 10),

('0c000000-0000-4000-8010-500000000002', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8010-200000000002', '0c000000-0000-4000-8010-400000000002',
 'TMA-204: Add a fare estimate endpoint backed by a rate card',
 'Expose an endpoint that returns a fare estimate for a car or boda trip from a versioned rate card.',
 'Riders see a fare before they request. Today the estimate is computed in the rider app from hard-coded numbers, so every rate change needs an app release and older apps quote stale prices.',
 'Build a FastAPI service with POST /v1/fares/estimate taking {vehicle_class: "car" | "boda", distance_m, duration_s, surge_multiplier}. Load the rate card from a YAML or JSON file with a version string. Distance and duration come from the caller; do not call any routing service.',
 E'1. Fare = base_fare + per_km x km + per_minute x minutes, then multiplied by surge_multiplier, then raised to minimum_fare if lower.\n2. Round the final fare up to the nearest 100 UGX and return integers only.\n3. Return {fare_ugx, breakdown: {base, distance, time, surge_amount}, rate_card_version}.\n4. Reject unknown vehicle classes, negative distances and surge outside 1.0..2.0 with 422.',
 120, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 20),

('0c000000-0000-4000-8010-500000000003', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8010-200000000003', '0c000000-0000-4000-8010-400000000003',
 'TMA-207: Add structured logs and metrics to mobile-money callbacks',
 'Make every mobile-money payment callback observable with one structured log line and counters by provider and outcome, without leaking phone numbers.',
 'When a rider says "I paid but the driver says I didn''t", support has to grep unstructured logs across two aggregators. Finance also cannot see how many callbacks fail signature checks each day.',
 'Build a Spring Boot (Kotlin) controller POST /v1/callbacks/{provider} that accepts {provider_txn_id, trip_id, amount_ugx, status, msisdn, signature}. Signature verification and payment recording sit behind interfaces you stub. Use Micrometer for metrics and logback JSON (or equivalent) for logs.',
 E'1. Log exactly one structured line per callback with provider, provider_txn_id, trip_id, amount_ugx, status, outcome and latency_ms.\n2. Mask msisdn to the last three digits (for example 2567******123) everywhere it is logged.\n3. Expose a counter tuma_pay_callbacks_total{provider, outcome} where outcome is one of recorded, duplicate, bad_signature, invalid.\n4. Expose a timer for callback handling latency.\n5. Never put trip_id or msisdn into metric labels.',
 120, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 30),

('0c000000-0000-4000-8010-500000000004', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8010-200000000001', '0c000000-0000-4000-8010-400000000001',
 'TMA-212: Implement the trip state machine with guarded transitions',
 'Replace free-form status updates with an explicit trip state machine that rejects invalid transitions and concurrent writes.',
 'Support sees trips that went from COMPLETED back to IN_PROGRESS, and rider cancellations that landed after the driver had started the trip, which charged riders a cancellation fee for a ride they took.',
 'Build a Go package and HTTP handler POST /v1/trips/{id}/transitions with {event, actor, expected_version}. States: REQUESTED, DRIVER_ASSIGNED, DRIVER_ARRIVED, IN_PROGRESS, COMPLETED, CANCELLED_BY_RIDER, CANCELLED_BY_DRIVER, NO_DRIVER_FOUND. Persist trips and an append-only trip_events table through a repository interface; PostgreSQL or an in-memory fake are both fine.',
 E'1. Define the allowed transitions as a table in code; anything else returns 409 with the current state.\n2. Only the rider may cancel as CANCELLED_BY_RIDER and only the assigned driver may move to DRIVER_ARRIVED, IN_PROGRESS or COMPLETED; others get 403.\n3. Use optimistic concurrency: a stale expected_version returns 409 and changes nothing.\n4. Every accepted transition appends an event with actor, from, to and timestamp.\n5. Terminal states accept no further events.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 40),

('0c000000-0000-4000-8010-500000000005', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8010-200000000001', '0c000000-0000-4000-8010-400000000001',
 'TMA-215: Match riders to nearby drivers with a geohash index',
 'Build the available-driver index and a matcher that finds the closest fresh drivers by ring search and reserves one with an expiring offer.',
 'The current matcher scans every online driver and sorts by straight-line distance, which takes 300 ms at Friday peak and sometimes offers the same driver to two riders.',
 'Build a Go package with an in-memory index keyed by geohash precision 6 (about 1.2 km cells). Feed it from a channel of location updates. Expose Match(pickup, vehicleClass) returning an offer. Use an injectable clock and a fake offer notifier.',
 E'1. Search the pickup cell, then its 8 neighbours, then the next ring, stopping at 3 km radius.\n2. Skip drivers whose last ping is older than 45 seconds or whose vehicle class does not match.\n3. Rank candidates by haversine distance and return the closest; ties broken by longest idle time.\n4. Reserving a driver for an offer is atomic and lasts 15 seconds; a reserved driver is never offered to another rider until the offer expires or is declined.\n5. Include a benchmark with 10,000 drivers showing p99 match time under 5 ms.',
 300, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 50),

('0c000000-0000-4000-8010-500000000006', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8010-200000000002', '0c000000-0000-4000-8010-400000000002',
 'TMA-218: Cap and smooth surge multipliers per zone',
 'Turn raw demand and supply counts into a surge multiplier per zone that respects the 2.0x cap and changes gradually.',
 'Surge jumps from 1.0x to 1.9x and back within a few minutes when a boda stage empties, so riders see the price flicker and cancel. Company policy caps surge at 2.0x.',
 'Build a Python module and a FastAPI endpoint POST /v1/surge/compute that takes a list of {zone_id, open_requests, available_drivers} snapshots for one minute and returns multipliers. Keep the previous multipliers in a store behind an interface (in-memory is fine).',
 E'1. Raw multiplier = 1.0 when the request-to-driver ratio is at or below 1.2, rising linearly to 2.0 at a ratio of 3.0.\n2. Never exceed 2.0 and never go below 1.0, including when available_drivers is 0.\n3. A zone''s multiplier may change by at most 0.25 per 5-minute window; round to 0.05.\n4. Only drop surge after the ratio has stayed below the threshold for 3 consecutive minutes.\n5. Return the reason for each multiplier (raw, capped, rate_limited, holding).',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 60),

('0c000000-0000-4000-8010-500000000007', 'c0000000-0000-0000-0000-000000000004', '0c000000-0000-4000-8010-200000000003', '0c000000-0000-4000-8010-400000000003',
 'TMA-221: Stop double-crediting retried mobile-money callbacks',
 'Make payment callback handling idempotent so an aggregator retry never credits a trip payment twice.',
 'Aggregators retry a callback when they do not get a 200 within 8 seconds. On busy evenings our handler takes longer, the retry lands while the first is still running, and the trip is recorded as paid twice, which inflates driver wallets that finance later has to claw back.',
 'Build a Kotlin Spring Boot handler for POST /v1/callbacks/{provider} that records a payment and a ledger entry in PostgreSQL (use Testcontainers or an embedded PostgreSQL in tests). The aggregator client and signature check are stubs.',
 E'1. Add a unique constraint on (provider, provider_txn_id) and record the payment and its ledger entry in one transaction.\n2. A duplicate callback returns 200 with the original result and writes nothing.\n3. Two concurrent identical callbacks result in exactly one payment and one ledger entry.\n4. A callback with the same provider_txn_id but a different amount returns 409 and raises an alert counter.',
 210, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 70),

('0c000000-0000-4000-8010-500000000008', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8010-200000000002', '0c000000-0000-4000-8010-400000000002',
 'TMA-224: Calibrate pickup ETAs by zone and hour',
 'Correct the raw routing ETA with per-zone, per-hour factors learned from completed trips.',
 'Pickup ETAs for bodas are too pessimistic in traffic and cars are too optimistic in the evening, so riders cancel when the driver is "late" against an ETA that was never realistic.',
 'Build a Python job that reads completed pickups from a CSV or Parquet file (zone_id, hour_of_week, vehicle_class, predicted_s, actual_s) and writes a factor table, plus a FastAPI endpoint GET /v1/eta/pickup that applies it to a raw ETA passed by the caller. A fixture file of synthetic trips is enough.',
 E'1. Factor = median(actual_s / predicted_s) per (zone_id, hour_of_week, vehicle_class), using only rows with at least 30 trips.\n2. Clip factors to 0.5..2.5 and drop trips with ratios outside 0.2..5 as outliers.\n3. Fall back to the (zone, vehicle_class) factor, then the city factor, when a cell has too few trips; return which level was used.\n4. Report p50 and p90 absolute error before and after calibration on a held-out 20% split.',
 270, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 80),

('0c000000-0000-4000-8010-500000000009', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8010-200000000004', '0c000000-0000-4000-8010-400000000001',
 'TMA-230: Detect GPS spoofing in driver location streams',
 'Score each driver''s recent location stream for signs of spoofing and publish a flag when the score crosses a threshold.',
 'Some drivers run mock-location apps to appear near the airport stage or a surge zone, which steals trips from drivers who are actually there and inflates their pickup distances.',
 'Build a Go consumer that reads location pings from a channel or a Kafka-compatible interface and keeps a sliding window of the last 20 pings per driver. Publish flags to a Publisher interface; use a fake in tests.',
 E'1. Score signals: implied speed above 55 m/s between consecutive pings, jumps over 2 km in under 10 seconds, the mock_location flag from the app, and accuracy_m identical to 3 decimal places across 10 or more pings.\n2. Combine signals into a score from 0 to 100 with documented weights; emit one flag event when a driver first crosses 70, not on every ping.\n3. Tolerate GPS jitter: a single jump followed by a return to the previous position within 10 seconds does not count.\n4. Memory stays bounded with 20,000 drivers; evict drivers idle for 30 minutes.\n5. Include table-driven tests built from recorded ping sequences.',
 360, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 90),

('0c000000-0000-4000-8010-500000000010', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8010-200000000003', '0c000000-0000-4000-8010-400000000003',
 'TMA-233: Compute daily driver payouts with cash commission netting',
 'Build the nightly payout run that nets cash-trip commission against digital earnings and pays each driver exactly once per business day.',
 'Drivers keep the cash riders hand them but owe Tuma a 15% commission on those trips. Digital earnings sit in the wallet. Today finance nets these by spreadsheet and drivers are paid at 11:00 instead of 06:00.',
 'Build a Kotlin Spring Boot job over a PostgreSQL ledger (entries: driver_id, business_date, type, amount_ugx). The disbursement API is an interface with a fake that can succeed, fail or time out. The business day closes at 23:59 East Africa Time.',
 E'1. Net payout = digital trip earnings + tips + adjustments - commission owed on cash trips, per driver per business_date.\n2. A negative result pays nothing and carries the debt forward as a ledger entry; never send a negative disbursement.\n3. Each (driver_id, business_date) produces at most one disbursement, using an idempotency key, even if the job is rerun or crashes mid-run.\n4. A timed-out disbursement is marked UNKNOWN and checked by status lookup before any retry.\n5. Write the payout and its ledger entries in the same transaction as the disbursement record.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 100),

('0c000000-0000-4000-8010-500000000011', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8010-200000000004', '0c000000-0000-4000-8010-400000000001',
 'TMA-236: Deliver SOS alerts to the safety desk with guaranteed escalation',
 'Make the SOS button durable: persist the alert first, deliver it to the safety desk and emergency contacts, and escalate if nobody acknowledges it.',
 'A rider pressed SOS during a network blip, the request timed out between services and the alert was never seen. Safety alerts must never be lost and must reach a human within 15 seconds.',
 'Build a Go service with POST /v1/trips/{id}/sos that stores the alert and an outbox row in one transaction, and a dispatcher worker that delivers from the outbox. The safety desk API and SMS gateway are interfaces with fakes that can fail.',
 E'1. The endpoint returns 202 only after the alert and outbox row are committed; repeated presses within 2 minutes on the same trip reuse the same alert.\n2. The worker delivers to the safety desk, then sends SMS to up to 3 emergency contacts with a trip share link, retrying with backoff capped at 5 seconds.\n3. If the desk has not acknowledged within 60 seconds, escalate to the duty supervisor channel and record it.\n4. Alerts survive a process restart: an undelivered outbox row is picked up again.\n5. Include the trip''s last 5 validated locations in the alert payload.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 110),

('0c000000-0000-4000-8010-500000000012', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8010-200000000004', '0c000000-0000-4000-8010-400000000002',
 'TMA-240: Flag rider-driver collusion from trip patterns',
 'Build a batch job that scores rider-driver pairs for collusion, such as fake short trips that farm sign-up promos and driver incentives.',
 'Some drivers create rider accounts, or pay riders, to complete many very short trips with promo codes so both sides collect incentives. Trust and Safety reviews accounts by hand and cannot keep up.',
 'Build a Python job (pandas or polars) that reads a week of trips from a Parquet or CSV fixture (trip_id, rider_id, driver_id, device_id_rider, device_id_driver, distance_m, duration_s, promo_code, pickup and dropoff geohash) and writes a ranked review queue as CSV or JSON.',
 E'1. Score each (rider, driver) pair using: number of shared trips, share of trips under 800 m, promo usage, rider and driver sharing a device id, and pickup and dropoff in the same geohash-7 cell.\n2. Document the weights; the output lists each pair with its score and the signals that fired.\n3. Exclude pairs with fewer than 3 shared trips, so loyal regulars are not flagged on frequency alone.\n4. Include fixture-based tests with at least one known colluding pair and one legitimate regular commuter pair.',
 360, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 120);

-- Acceptance criteria
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000001', 'Tests cover each rejection reason: out-of-range coordinates, (0,0), accuracy above 100 m, future and stale timestamps.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000001', 'The clock is injected, and timestamp tests do not depend on wall time.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000001', 'A mixed batch returns 200 with per-index rejection reasons, and only valid pings reach the fake publisher in recorded_at order.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8010-500000000002', 'Tests check car and boda fares, including a short trip that hits the minimum fare.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000002', 'Fares are integers rounded up to the nearest 100 UGX, and the breakdown adds up to the fare before rounding.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000002', 'Invalid input (unknown class, negative distance, surge above 2.0) returns 422 with a clear message.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8010-500000000003', 'A test captures the log output and asserts the msisdn is masked to its last three digits.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000003', 'The callbacks counter increments with the right provider and outcome label for recorded, duplicate, bad_signature and invalid cases.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000003', 'No metric uses trip_id or msisdn as a label.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8010-500000000004', 'The transition table is defined in one place, and a test walks every allowed and at least five disallowed transitions.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000004', 'A rider cancellation after IN_PROGRESS returns 409 and leaves the trip unchanged.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000004', 'A concurrent-update test shows that one of two writers with the same expected_version gets 409.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000004', 'Each accepted transition writes exactly one trip event.', 'MANUAL', 4),

(gen_random_uuid(), '0c000000-0000-4000-8010-500000000005', 'Tests show stale drivers (over 45 s) and the wrong vehicle class are never matched.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000005', 'A concurrency test with many parallel Match calls never reserves the same driver twice.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000005', 'Reservations expire after 15 s using the injected clock.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000005', 'The benchmark output in the PR shows p99 under 5 ms for 10,000 drivers.', 'MANUAL', 4),

(gen_random_uuid(), '0c000000-0000-4000-8010-500000000006', 'Tests prove the multiplier never leaves 1.0..2.0, including zero available drivers.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000006', 'A simulated sequence of snapshots shows changes limited to 0.25 per 5 minutes.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000006', 'Surge holds for 3 minutes after the ratio drops before decreasing.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8010-500000000007', 'The migration adds a unique constraint on (provider, provider_txn_id).', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000007', 'An integration test fires two identical callbacks concurrently and asserts one payment and one ledger entry.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000007', 'A replayed callback returns 200 with the original result; an amount mismatch returns 409.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8010-500000000008', 'Factors are only learned from cells with at least 30 trips and are clipped to 0.5..2.5.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000008', 'The endpoint reports which fallback level produced the factor.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000008', 'The PR includes before and after p50 and p90 error on the held-out split.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8010-500000000009', 'Table-driven tests cover a teleport, a mock-location flag, frozen accuracy and a legitimate GPS jitter that must not be flagged.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000009', 'A driver crossing the threshold produces exactly one flag event.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000009', 'Idle drivers are evicted and memory stays bounded in a test with 20,000 drivers.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8010-500000000010', 'Tests cover a driver with only digital trips, one with only cash trips (carried debt), and a mix.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000010', 'Rerunning the job for the same business date sends no second disbursement.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000010', 'A timeout from the fake disbursement API leads to a status lookup, not a blind retry.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000010', 'All amounts are integer UGX and balances are derived from ledger entries only.', 'MANUAL', 4),

(gen_random_uuid(), '0c000000-0000-4000-8010-500000000011', 'The endpoint commits the alert and outbox row before returning 202, shown by a test.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000011', 'A test with a failing safety desk fake shows retries and then escalation after 60 s of no acknowledgement.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000011', 'Restarting the worker delivers outbox rows left undelivered.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000011', 'Repeated SOS presses within 2 minutes do not create duplicate alerts.', 'MANUAL', 4),

(gen_random_uuid(), '0c000000-0000-4000-8010-500000000012', 'The known colluding fixture pair ranks first, and the regular commuter pair is not flagged.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000012', 'Each output row lists the signals that contributed to its score.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000012', 'Weights and thresholds are documented in the README or PR description.', 'MANUAL', 3);

-- Engineering notes
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000001', 'Older driver apps send recorded_at in device time, and some phones are minutes off. Validate against server time with the window in the ticket and log the skew so we can see how bad it is.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000002', 'Keep the rate card in a file, not in code. Pricing ops will change it more often than we deploy.', 'Product Manager', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000003', 'Masking belongs in one helper used by the logger, not sprinkled through handlers. Someone will forget one.', 'Security Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000004', 'Drivers on bad networks resend the same event. Treat a repeat of the transition that already happened as success, not 409, if the version matches the event that produced the current state.', 'Senior Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000004', 'Cancellation fee logic will read trip events later, so make sure the actor is always recorded.', 'Product Manager', 2),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000005', 'Haversine is fine here; road distance comes later from the ETA service. Do not pull in a geo library just for geohash, it is 40 lines.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000006', 'Riders forgive a high price more than a price that changes while they look at it. The rate limit matters more than the exact curve.', 'Product Manager', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000007', 'Do the uniqueness check in the database. A check-then-insert in Kotlin is exactly the bug we have today.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000007', 'Aggregator retries arrive 8, 30 and 120 seconds apart. Answer fast, even for duplicates.', 'SRE', 2),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000008', 'Hour-of-week means 0..167 in East Africa Time. Do not use UTC hours or Friday evening shifts by three hours.', 'Data Scientist', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000009', 'Flags go to human review first. A false positive suspends a driver''s income, so prefer precision over recall for now.', 'Trust and Safety Lead', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000009', 'Boda speeds on the Northern Bypass do reach 30 m/s. Keep the speed threshold well above that.', 'Staff Engineer', 2),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000010', 'The aggregator disbursement API is not idempotent unless you send a reference. Use driver_id plus business_date as the reference and look it up after a timeout.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000010', 'Drivers with carried debt above 200,000 UGX should be listed in a report for the driver support team, not blocked automatically.', 'Product Manager', 2),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000011', 'Never put the SOS delivery on the request path. The rider''s phone may lose signal the moment after pressing the button.', 'SRE', 1),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000012', 'Families sometimes share one phone, so a shared device alone is weak evidence. It should only add weight when combined with short promo trips.', 'Trust and Safety Lead', 1);

-- Completion requirements
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000001', 'PULL_REQUEST', 'Open a pull request with the endpoint, validation and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000001', 'TESTS_PASSING', 'go test ./... passes, including validation table tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000002', 'PULL_REQUEST', 'Open a pull request with the endpoint, a sample rate card and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000002', 'TESTS_PASSING', 'pytest passes.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000003', 'PULL_REQUEST', 'Open a pull request with logging, metrics and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000003', 'TESTS_PASSING', 'The Gradle test task passes.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000004', 'PULL_REQUEST', 'Open a pull request with the state machine, handler and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000004', 'DOCUMENTATION', 'Include a state diagram (Mermaid is fine) in the README.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000005', 'PULL_REQUEST', 'Open a pull request with the index, matcher, tests and benchmark.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000005', 'TESTS_PASSING', 'go test -race ./... passes.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000006', 'PULL_REQUEST', 'Open a pull request with the surge module, endpoint and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000006', 'TESTS_PASSING', 'pytest passes.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000007', 'PULL_REQUEST', 'Open a pull request with the migration, handler change and concurrency test.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000007', 'TESTS_PASSING', 'Integration tests against PostgreSQL pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000008', 'PULL_REQUEST', 'Open a pull request with the calibration job, endpoint and evaluation numbers.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000008', 'TESTS_PASSING', 'pytest passes.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000009', 'PULL_REQUEST', 'Open a pull request with the detector and recorded-sequence tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000009', 'ARCHITECTURE_REVIEW', 'Explain the scoring weights and the false-positive trade-off in the PR description.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000010', 'PULL_REQUEST', 'Open a pull request with the payout job, ledger schema and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000010', 'TESTS_PASSING', 'Integration tests against PostgreSQL pass, including rerun and timeout cases.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000010', 'ARCHITECTURE_REVIEW', 'Describe how a crash at each step of the run is recovered without paying twice.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000011', 'PULL_REQUEST', 'Open a pull request with the endpoint, outbox worker and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000011', 'TESTS_PASSING', 'go test ./... passes, including restart and escalation tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000012', 'PULL_REQUEST', 'Open a pull request with the job, fixtures and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8010-500000000012', 'DOCUMENTATION', 'Document the signals, weights and how reviewers should read the queue.');

-- ------------------------------------------------------------
-- Incidents
-- ------------------------------------------------------------
INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication
) VALUES (
    '0c000000-0000-4000-8010-600000000001',
    '0c000000-0000-4000-8010-000000000001',
    '0c000000-0000-4000-8010-300000000001',
    'Riders see "no drivers nearby" and maximum surge across Kampala',
    'DEPLOYMENT_REGRESSION',
    'SEV_1',
    'From 17:42 EAT, rider requests in every Kampala zone return NO_DRIVER_FOUND for about 80% of requests, and every zone shows the 2.0x surge cap. Driver support lines report drivers online with the app open and receiving no offers.',
    'Evening peak: about 6,000 trip requests failed in the first 25 minutes. Riders who did get a quote saw 2.0x fares. Drivers lost income during the busiest hour of the day.',
    'Location Ingest v3.2.0 changed recorded_at in published pings from epoch seconds to epoch milliseconds. Dispatch still reads the field as seconds, computes a ping age that is hugely negative, and its freshness check treats any age outside 0..45 s as stale. Almost every driver dropped out of the available index, available supply collapsed, matching failed, and Pricing, which reads the same supply count, pushed every zone to the 2.0x cap.',
    'Roll back Location Ingest to v3.1.4 so pings carry epoch seconds again; drivers return to the index within one ping interval. Freeze surge at 1.0x in affected zones until supply counts recover. Then make the timestamp format explicit in the ping schema and validate it at ingest.',
    '0c000000-0000-4000-8010-500000000001',
    'Correlating a business symptom with a deploy in a different service, reading log values for unit errors, recognising a shared upstream cause behind two symptoms (matching and surge), and ignoring an unrelated provider degradation.',
    'PUBLISHED'
);

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8010-600000000001', 'METRICS', 'Dispatch and pricing dashboard (Kampala)',
E'time (EAT)  drivers_online(app)  drivers_available(index)  match_rate  zones_at_cap  ingest_pings/s\n17:30       8,912                7,104                     94.1%       2 / 41        2,210\n17:35       8,960                7,188                     93.8%       2 / 41        2,231\n17:40       9,004                5,402                     77.0%       9 / 41        2,240\n17:42       9,011                  611                     21.3%      38 / 41        2,236\n17:50       9,037                  402                     18.9%      41 / 41        2,251\n18:05       9,050                  395                     19.4%      41 / 41        2,247\n\nNote: ingest_pings/s is flat; drivers_online is flat; only the index count falls.', 1),
('0c000000-0000-4000-8010-600000000001', 'LOGS', 'dispatch-7c9f4 (sampled, level=debug)',
E'17:43:02.118 DEBUG index.update driver=d_48211 skipped reason=stale age_s=-1759472947936 recorded_at=1761234182118 now=1761234182\n17:43:02.121 DEBUG index.update driver=d_10577 skipped reason=stale age_s=-1759472947220 recorded_at=1761234181402 now=1761234182\n17:43:02.140 DEBUG index.update driver=d_77310 accepted age_s=4 recorded_at=1761234178 now=1761234182\n17:43:02.144 WARN  match.no_candidates rider=r_****921 zone=KLA-CEN-04 radius_m=3000 candidates=0\n17:43:02.311 WARN  match.no_candidates rider=r_****104 zone=KLA-NAK-02 radius_m=3000 candidates=0\n17:43:03.007 INFO  pricing.client surge zone=KLA-CEN-04 multiplier=2.00 reason=capped', 2),
('0c000000-0000-4000-8010-600000000001', 'DEPLOYMENT_HISTORY', 'Deploys in the last 6 hours',
E'17:38  location-ingest  v3.2.0  rollout 100%  "Use millisecond precision for recorded_at to improve speed calculations"\n16:55  rider-app (Android) 7.14.0  staged rollout 10%  "New payment method picker"\n15:10  pricing  v2.9.3  "Add zone KLA-KIR-01 boundary fix"\n13:20  tuma-pay  v4.4.1  "Retry wording on wallet screen"', 3),
('0c000000-0000-4000-8010-600000000001', 'PROVIDER_STATUS', 'Mobile-money aggregator status',
E'Aggregator A: DEGRADED since 17:20 EAT. Callback delivery delayed 2-4 minutes. Payments are accepted.\nAggregator B: OPERATIONAL.\nSMS gateway: OPERATIONAL.', 4);

INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication
) VALUES (
    '0c000000-0000-4000-8010-600000000002',
    '0c000000-0000-4000-8010-000000000001',
    '0c000000-0000-4000-8010-300000000002',
    'Daily driver payouts still running at 09:00',
    'PERFORMANCE_DEGRADATION',
    'SEV_2',
    'The nightly payout run, which normally finishes by 01:30, was still processing at 09:00. About 60% of drivers had not received their payout. The payout queue is draining at a tenth of its usual rate, and drivers are calling support to ask where their money is.',
    'About 5,400 drivers were paid between three and eight hours late. Many drivers use their morning payout to buy fuel, so fewer drivers were online during the morning peak and support call volume tripled.',
    'Migration V88, deployed the previous afternoon, rebuilt ledger_entries to add a business_date column and dropped the old index on (driver_id, created_at) without creating one on (driver_id, business_date). The payout worker''s per-driver balance query now filters by driver_id and business_date and does a sequential scan of a 48-million-row table for every driver, so each payout takes about 4 seconds instead of 40 ms. The aggregator is healthy; the worker is waiting on the database.',
    'Create the missing index concurrently: CREATE INDEX CONCURRENTLY ON ledger_entries (driver_id, business_date). Once query time returns to milliseconds the queue drains in minutes. Do not restart or rerun the payout job while it is running, because payouts already sent must not be sent again. Then add a check that migrations do not drop indexes used by the payout queries.',
    '0c000000-0000-4000-8010-500000000010',
    'Reading a query plan, connecting a slow worker to a schema change rather than the external provider, and choosing a mitigation that does not risk paying a driver twice.',
    'PUBLISHED'
);

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8010-600000000002', 'QUEUE_INFO', 'payout-jobs queue',
E'queue: payout-jobs (business_date=2026-10-21)\nenqueued: 9,012   completed: 3,588   in_flight: 8   failed: 0\nconsumers: 8   throughput: 2.1 jobs/s (7-day median: 24 jobs/s)\noldest message age: 8h 41m\nretries: 0', 1),
('0c000000-0000-4000-8010-600000000002', 'DATABASE_INFO', 'pg_stat_statements and EXPLAIN for the balance query',
E'query: SELECT type, sum(amount_ugx) FROM ledger_entries WHERE driver_id = $1 AND business_date = $2 GROUP BY type\ncalls: 3,604   mean_time: 3,912 ms   (previous day mean: 38 ms)\n\nEXPLAIN ANALYZE (driver_id=d_48211, business_date=2026-10-21)\nHashAggregate  (actual time=3901.2..3901.3 rows=4)\n  ->  Seq Scan on ledger_entries  (rows=48,112,903 scanned, rows=27 returned)\n        Filter: ((driver_id = ''d_48211'') AND (business_date = ''2026-10-21''))\n\nindexes on ledger_entries:\n  ledger_entries_pkey (id)\n  ledger_entries_trip_id_idx (trip_id)', 2),
('0c000000-0000-4000-8010-600000000002', 'DEPLOYMENT_HISTORY', 'Deploys in the last 24 hours',
E'yesterday 15:40  tuma-pay  v4.5.0  "Ledger business_date column (V88): rebuild ledger_entries, backfill business_date in EAT, drop legacy indexes"\nyesterday 15:42  tuma-pay  v4.5.0  payout worker query switched from created_at range to business_date\nyesterday 11:05  dispatch v6.1.2  "Offer timeout 15s -> 12s"', 3),
('0c000000-0000-4000-8010-600000000002', 'PROVIDER_STATUS', 'Aggregator disbursement API',
E'Aggregator A disbursements: OPERATIONAL. p95 latency 610 ms (normal).\nAggregator B disbursements: OPERATIONAL. Scheduled maintenance 02:00-02:20 EAT completed on time.\nDisbursement errors since 00:00: 3 (insufficient float alerts, auto-resolved).', 4);

-- ------------------------------------------------------------
-- Architecture decision
-- ------------------------------------------------------------
INSERT INTO decision_scenarios (
    id, company_id, title, category, business_context, engineering_context, problem,
    current_architecture, constraints, available_evidence, decision_options,
    affected_systems, relevant_competencies, difficulty, industry, publication
) VALUES (
    '0c000000-0000-4000-8010-700000000001',
    '0c000000-0000-4000-8010-000000000001',
    'How driver locations should reach dispatch as Tuma expands to three new cities',
    'ARCHITECTURE',
    'Tuma is launching in two more cities next year and expects online drivers at peak to grow from about 9,000 to 30,000. Riders judge the product by how quickly a nearby driver accepts, and Trust and Safety needs the same location stream for SOS and spoofing detection.',
    'Driver apps batch pings and POST them over HTTPS every 4 seconds. Location Ingest validates them, writes the last position to Redis and publishes to a Kafka topic. Dispatch keeps an in-memory index per city fed from Kafka. Phones on 3G or weak 4G often fail a POST and retry the whole batch, and each POST pays a TLS handshake when the connection has been dropped.',
    'Decide how driver location data should flow from phones to dispatch and safety for the next two years: keep and tune HTTP batching, move to persistent connections (MQTT or WebSocket), or change the backend pipeline. The choice affects data costs for drivers, freshness of the dispatch index and operational load on a team of six.',
    'Driver app → HTTPS POST batch every 4 s → Edge Gateway → Location Ingest (Go) → Redis (last position) + Kafka driver-locations → Dispatch index (Go, per city) and Safety consumers.',
    'Drivers pay for their own mobile data, and the driver app must not use more than about 15 MB per 8-hour shift for location. The dispatch index must be no more than 10 seconds stale at p95. Safety consumers need every validated ping in order per driver. The platform team has no MQTT broker experience today. Budget allows one new managed component.',
    E'Current: 9,000 drivers x 1 POST / 4 s = 2,250 req/s at peak; p95 ingest latency 180 ms.\nFailed POSTs on 3G: 6.2% (retried with full batch).\nTLS handshakes: 38% of POSTs open a new connection after the radio sleeps.\nData per shift (HTTP batching): about 22 MB, measured on 40 test phones.\nPrototype MQTT with QoS 1 on 10 phones: about 9 MB per shift, p95 freshness 5.1 s.\nKafka cluster headroom: 4x current throughput.',
    '[{"id":"tune-http","label":"Keep HTTP batching and tune it","summary":"Compress batches, reuse connections with HTTP/2, adapt the interval to speed; least change, smallest data savings."},{"id":"mqtt","label":"Move driver apps to MQTT","summary":"Persistent connection with small messages and QoS 1 through a managed broker bridged to Kafka; best data use and freshness, new operational skill."},{"id":"websocket","label":"Persistent WebSocket to Location Ingest","summary":"Reuse the Go service and gateway with long-lived connections; saves handshakes but the team must build backpressure and reconnect logic."},{"id":"city-shard","label":"Shard ingestion and index per city","summary":"Keep the protocol but run separate ingest, Kafka partitions and dispatch per city to scale horizontally."}]',
    'Driver app, Edge Gateway, Location Ingest, Kafka driver-locations, Dispatch index, Safety consumers',
    'SYSTEM_DESIGN,TRADE_OFF_REASONING,RELIABILITY,SCALABILITY',
    'SENIOR',
    'MOBILITY',
    'PUBLISHED'
);
