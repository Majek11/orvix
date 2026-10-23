-- Haulr: a fictional freight and last-mile delivery network headquartered in Mombasa, Kenya.
-- Content: company profile, products, repositories, architecture, teams, sprints, initiatives,
-- constraints, history, 12 sprint tickets (HLR-), 2 production incidents and 1 architecture decision.
-- All names, people and numbers are invented.

-- ---------------------------------------------------------------------------------------------
-- Company
-- ---------------------------------------------------------------------------------------------
INSERT INTO companies (id, name, description, industry, mission, engineering_culture, technical_philosophy,
    tagline, brand_color, headquarters, founded_year, employee_count, stage, customers, tech_stack,
    company_values, publication)
VALUES ('0c000000-0000-4000-8008-000000000001', 'Haulr',
 'Haulr runs a freight and last-mile delivery network that matches shippers'' loads to independent truck owners and tracks every parcel to a signed proof of delivery. It moves goods from the port of Mombasa inland and across borders into East Africa.',
 'Supply Chain',
 'Make moving goods across East Africa as predictable as sending a message. A shipper should know where a load is, when it will arrive and that the cash it collected is accounted for.',
 'Small teams own a service end to end, from the driver''s phone to the settlement report. Engineers ride along with drivers once a quarter, because the hardest bugs only show up on a highway with one bar of signal. Postmortems are blameless and every one produces a ticket.',
 'Assume the network is down and the clock is wrong. Every message from a driver''s phone is buffered, deduplicated and replayable. Money and custody of goods are recorded as append-only events, never as mutable balances.',
 'Every load matched, every parcel signed for, every shilling reconciled.',
 '#3F6212',
 'Mombasa, Kenya',
 2019,
 '201-500',
 'Series B',
 'Importers, manufacturers and online sellers who ship freight inland from the coast, and the independent truck owners and riders who carry it.',
 'Go 1.23, TypeScript, Node.js, Fastify, Python 3.12, FastAPI, PostgreSQL, PostGIS, Kafka, Redis, Kubernetes',
 E'Design for the dead zone\nCustody is a record, not a guess\nThe driver''s time is the scarcest resource',
 'PUBLISHED');

-- ---------------------------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------------------------
INSERT INTO products (id, company_id, name, description, business_purpose, target_users, technical_context, architecture_overview) VALUES
('0c000000-0000-4000-8008-300000000001', '0c000000-0000-4000-8008-000000000001', 'Haulr Dispatch',
 'The dispatch and tracking platform that matches loads to trucks, plans routes and records proof of delivery.',
 'Match about 4,000 loads a day to independent truck owners within 15 minutes of booking, keep shippers informed with live positions, and close every delivery with a photo and a one-time code.',
 'Dispatch operators in Mombasa and Nairobi, truck owners and drivers using the Haulr driver app, and riders on last-mile motorbike routes.',
 'Driver phones send GPS pings every 15 seconds but lose signal for hours on the Mombasa to Malaba corridor, so pings arrive late, out of order and in bursts. Dispatch and tracking are Go services; route optimisation is a Python service.',
 'The driver app talks to a Go gateway. Pings are published to Kafka and consumed by the tracking ingestor, which writes track history to PostgreSQL with PostGIS and the latest position to Redis. The dispatch service matches loads to trucks and calls the Python route optimiser for multi-drop runs.'),
('0c000000-0000-4000-8008-300000000002', '0c000000-0000-4000-8008-000000000001', 'Haulr Shipper Portal',
 'The API and web portal shippers use to book loads, generate waybills, follow shipments and reconcile cash on delivery.',
 'Let shippers book freight, print cross-border waybills, see proof of delivery and receive the cash their customers paid on delivery, net of fees, within 48 hours.',
 'Logistics coordinators and finance teams at importers, manufacturers and online sellers.',
 'A TypeScript API on Node.js and Fastify backed by PostgreSQL. Cash collected by drivers is deposited through a mobile money aggregator whose statements arrive as CSV files several times a day.',
 'The portal API owns bookings, waybills, proof-of-delivery records, cash-on-delivery reconciliation and driver payouts. It reads shipment state from the dispatch platform through Kafka events and calls the mobile money aggregator for payouts.');

-- ---------------------------------------------------------------------------------------------
-- Repositories
-- ---------------------------------------------------------------------------------------------
INSERT INTO repositories (id, product_id, name, language, framework) VALUES
('0c000000-0000-4000-8008-400000000001', '0c000000-0000-4000-8008-300000000001', 'haulr-dispatch', 'Go 1.23', 'chi'),
('0c000000-0000-4000-8008-400000000002', '0c000000-0000-4000-8008-300000000002', 'haulr-shipper-api', 'TypeScript 5.5', 'Fastify (Node.js)'),
('0c000000-0000-4000-8008-400000000003', '0c000000-0000-4000-8008-300000000001', 'haulr-route-planner', 'Python 3.12', 'FastAPI');

-- ---------------------------------------------------------------------------------------------
-- Architecture (Haulr Dispatch)
-- ---------------------------------------------------------------------------------------------
INSERT INTO architecture_components (id, product_id, name, component_type, description, technology, sort_order) VALUES
('0c000000-0000-4000-8008-800000000001', '0c000000-0000-4000-8008-300000000001', 'Driver Gateway', 'GATEWAY', 'Authenticates driver devices and accepts ping batches, job updates and proof-of-delivery uploads.', 'Go 1.23, chi', 1),
('0c000000-0000-4000-8008-800000000002', '0c000000-0000-4000-8008-300000000001', 'Dispatch Service', 'SERVICE', 'Matches booked loads to available trucks and assigns jobs to drivers.', 'Go 1.23', 2),
('0c000000-0000-4000-8008-800000000003', '0c000000-0000-4000-8008-300000000001', 'Tracking Ingestor', 'WORKER', 'Consumes GPS pings, deduplicates them, writes track history and updates live positions.', 'Go 1.23', 3),
('0c000000-0000-4000-8008-800000000004', '0c000000-0000-4000-8008-300000000001', 'Route Optimiser', 'SERVICE', 'Plans multi-drop last-mile routes with capacity and delivery time windows.', 'Python 3.12, FastAPI', 4),
('0c000000-0000-4000-8008-800000000005', '0c000000-0000-4000-8008-300000000001', 'Ping Stream', 'QUEUE', 'Kafka topic of raw GPS pings and job events, 24 partitions.', 'Kafka', 5),
('0c000000-0000-4000-8008-800000000006', '0c000000-0000-4000-8008-300000000001', 'Dispatch Database', 'DATABASE', 'Loads, trucks, jobs and track history with spatial indexes.', 'PostgreSQL 16, PostGIS', 6),
('0c000000-0000-4000-8008-800000000007', '0c000000-0000-4000-8008-300000000001', 'Live Position Cache', 'CACHE', 'Latest known position and speed per truck, read by the shipper map.', 'Redis 7', 7);

INSERT INTO architecture_relationships (from_component_id, to_component_id, relationship_type, label) VALUES
('0c000000-0000-4000-8008-800000000001', '0c000000-0000-4000-8008-800000000005', 'PUBLISHES', 'ping batches'),
('0c000000-0000-4000-8008-800000000001', '0c000000-0000-4000-8008-800000000002', 'CALLS', 'job accept and status'),
('0c000000-0000-4000-8008-800000000003', '0c000000-0000-4000-8008-800000000005', 'CONSUMES', 'raw pings'),
('0c000000-0000-4000-8008-800000000003', '0c000000-0000-4000-8008-800000000006', 'READS_WRITES', 'track history'),
('0c000000-0000-4000-8008-800000000003', '0c000000-0000-4000-8008-800000000007', 'READS_WRITES', 'latest position'),
('0c000000-0000-4000-8008-800000000002', '0c000000-0000-4000-8008-800000000006', 'READS_WRITES', 'loads and jobs'),
('0c000000-0000-4000-8008-800000000002', '0c000000-0000-4000-8008-800000000007', 'READS_WRITES', 'nearby trucks'),
('0c000000-0000-4000-8008-800000000002', '0c000000-0000-4000-8008-800000000004', 'CALLS', 'plan multi-drop route');

-- ---------------------------------------------------------------------------------------------
-- Teams and sprints
-- ---------------------------------------------------------------------------------------------
INSERT INTO teams (id, company_id, name, description, responsibilities, current_initiative) VALUES
('0c000000-0000-4000-8008-100000000001', '0c000000-0000-4000-8008-000000000001', 'Dispatch and Routing',
 'Owns load matching, job assignment and route planning for line-haul and last-mile.',
 'Dispatch service, matching algorithm, route optimiser, warehouse slotting, dispatcher tooling.',
 'Cut the median time from booking to a confirmed truck from 22 minutes to under 10.'),
('0c000000-0000-4000-8008-100000000002', '0c000000-0000-4000-8008-000000000001', 'Tracking and Custody',
 'Owns everything that says where a load is and who is responsible for it.',
 'Driver gateway, tracking ingestor, live positions, geofences, proof of delivery, cross-border handoffs.',
 'Make tracking correct when phones are offline for hours, and make proof of delivery work without signal.'),
('0c000000-0000-4000-8008-100000000003', '0c000000-0000-4000-8008-000000000001', 'Settlement',
 'Owns the money that moves through deliveries: cash on delivery, shipper remittances and driver payouts.',
 'Cash-on-delivery reconciliation, driver payout ledger, mobile money integration, shipper statements.',
 'Reconcile every cash-on-delivery shilling within 24 hours and pay drivers daily.');

INSERT INTO sprints (id, team_id, title, goal, status, start_date, end_date) VALUES
('0c000000-0000-4000-8008-200000000001', '0c000000-0000-4000-8008-100000000001', 'Dispatch Sprint 12',
 'Ship the explainable load matcher and the waybill generator so dispatchers stop matching by phone.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8008-200000000002', '0c000000-0000-4000-8008-100000000002', 'Tracking Reliability Sprint 9',
 'Accept offline ping buffers without corrupting live positions and detect arrivals from noisy GPS.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8008-200000000003', '0c000000-0000-4000-8008-100000000003', 'Settlement Sprint 6',
 'Automate cash-on-delivery reconciliation and move driver payouts onto an idempotent ledger.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8008-200000000004', '0c000000-0000-4000-8008-100000000001', 'Route Planning Sprint 4',
 'Plan Mombasa last-mile runs that respect delivery windows and slot fast-moving stock near the dock.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14);

-- ---------------------------------------------------------------------------------------------
-- Initiatives, constraints, history
-- ---------------------------------------------------------------------------------------------
INSERT INTO engineering_initiatives (id, company_id, team_id, title, description, status) VALUES
('0c000000-0000-4000-8008-900000000001', '0c000000-0000-4000-8008-000000000001', '0c000000-0000-4000-8008-100000000002',
 'Offline-first Tracking',
 'A three-sprint initiative to treat lost signal as the normal case: buffered ping uploads, idempotent ingestion, geofence events that tolerate GPS jitter, and proof of delivery that can be captured offline and verified later.',
 'ACTIVE'),
('0c000000-0000-4000-8008-900000000002', '0c000000-0000-4000-8008-000000000001', '0c000000-0000-4000-8008-100000000003',
 'Daily Driver Payouts',
 'Move driver payouts from a weekly spreadsheet run to a daily automated batch on an append-only ledger, with cash-on-delivery collections netted off and every payout traceable to the deliveries that earned it.',
 'ACTIVE');

INSERT INTO engineering_constraints (company_id, product_id, constraint_text, severity, sort_order) VALUES
('0c000000-0000-4000-8008-000000000001', '0c000000-0000-4000-8008-300000000001', 'Every message from a driver device must be idempotent: carry a device id and a monotonically increasing sequence number, and be safe to receive twice.', 'REQUIRED', 1),
('0c000000-0000-4000-8008-000000000001', '0c000000-0000-4000-8008-300000000002', 'Money is stored as integer minor units (cents) with an ISO 4217 currency code. Balances are derived from ledger entries, never updated in place.', 'REQUIRED', 2),
('0c000000-0000-4000-8008-000000000001', '0c000000-0000-4000-8008-300000000001', 'Proof-of-delivery photos and recipient phone numbers are personal data: never log them, and delete photos 180 days after delivery.', 'REQUIRED', 3);

INSERT INTO company_history_events (company_id, title, description, event_date, sort_order) VALUES
('0c000000-0000-4000-8008-000000000001', 'First corridor', 'Haulr started as a WhatsApp group matching container loads from the Mombasa port to 40 truck owners heading to Nairobi. The first dispatch service replaced the group within six months.', '2019', 1),
('0c000000-0000-4000-8008-000000000001', 'The lost Tuesday', 'A tracking release overwrote live positions with hours-old buffered pings, and dispatchers sent 60 trucks to stale locations in one morning. Every device message has carried a sequence number since.', '2021', 2),
('0c000000-0000-4000-8008-000000000001', 'Cross-border and last-mile', 'Haulr opened its first cross-border route into Uganda and launched motorbike last-mile delivery in Mombasa, which brought cash on delivery and with it a settlement team.', '2023', 3);

-- ---------------------------------------------------------------------------------------------
-- Tickets
-- ---------------------------------------------------------------------------------------------

-- HLR-101 (seq 10)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8008-500000000001', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8008-200000000002', '0c000000-0000-4000-8008-400000000001',
 'HLR-101: Validate and deduplicate GPS pings in the tracking ingestor',
 'Build the validation step of the tracking ingestor: read raw pings, reject impossible ones, drop duplicates and emit clean pings.',
 'Shippers watch trucks on a live map. Last month a phone with a broken GPS chip reported a truck in the Indian Ocean, and the shipper escalated before anyone noticed. Duplicate pings from app retries also inflate distance-driven figures that feed driver pay.',
 'Pings arrive as newline-delimited JSON: {"device_id","seq","lat","lon","speed_kmh","recorded_at"}. In production they come from Kafka; for this ticket read them from a file or stdin so the service runs without Kafka. Put the validation in a Go package with no I/O so it can be unit tested.',
 E'1. Write a Go program that reads pings as NDJSON from a file path argument and writes accepted pings to stdout and rejected ones to stderr with a reason code.\n2. Reject pings with latitude outside -90..90, longitude outside -180..180, speed above 140 km/h, missing fields, or recorded_at more than 2 minutes in the future.\n3. Drop duplicates by (device_id, seq), keeping the first one seen; keep the set of seen keys bounded (for example, last 10,000 per device).\n4. Print a summary at the end: accepted, rejected per reason, duplicates.',
 120, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 10);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000001', 'Table-driven unit tests cover each rejection reason, including a boundary value for latitude, longitude and speed.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000001', 'A ping repeated with the same device_id and seq is emitted once; the same seq from a different device is not treated as a duplicate.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000001', 'Memory for deduplication is bounded and the bound is tested.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000001', 'A sample input file with at least 50 pings, including bad ones, is committed and the README shows the summary output for it.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000001', 'Do not reject pings for being old. Phones come back from the Tsavo stretch with six hours of buffered pings and they are all valid history. Only the future is suspicious.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000001', 'Inject the clock into the validator so the future-timestamp rule can be tested without sleeping.', 'Senior Engineer', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000001', 'PULL_REQUEST', 'Open a pull request with the validator package, the CLI and the sample file.'),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000001', 'TESTS_PASSING', 'go test ./... passes.');

-- HLR-104 (seq 20)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8008-500000000002', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8008-200000000001', '0c000000-0000-4000-8008-400000000002',
 'HLR-104: Issue waybill numbers with a check digit from the shipper API',
 'Add POST /waybills to the shipper API that issues a unique, human-typeable waybill number with a check digit.',
 'Drivers and border clerks type waybill numbers by hand from paper copies. A single mistyped digit today attaches a delivery to the wrong shipment, and support spends hours untangling it. A check digit lets the driver app reject a typo immediately.',
 'The shipper API is TypeScript on Fastify with PostgreSQL. Waybill numbers have the form HLR-<country>-<YYMMDD>-<6 digit sequence>-<check digit>, for example HLR-KE-261023-000417-2. The check digit is the Luhn digit over the 12 numeric digits (date plus sequence). Run PostgreSQL in Docker Compose or use an in-memory repository behind an interface.',
 E'1. POST /waybills accepts {"shipment_id","origin_country","destination_country"} with ISO 3166 alpha-2 codes and returns the issued waybill number.\n2. The sequence resets each day per origin country and must never issue the same number twice, including under concurrent requests.\n3. Add a pure function validateWaybill(number) that checks format and check digit, and expose it as GET /waybills/{number}/validate.\n4. Calling POST twice for the same shipment_id returns the same waybill number.',
 150, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 20);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000002', 'Unit tests show that every single-digit substitution of a valid number fails validation.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000002', 'A test issues 200 waybills concurrently for one country and day and asserts they are all distinct.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000002', 'Repeating a request for the same shipment_id returns the original number without consuming a new sequence value.', 'MANUAL', 3);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000002', 'A counter row per (country, day) updated with UPDATE ... RETURNING inside a transaction is enough. Avoid max(sequence)+1, it races.', 'Senior Engineer', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000002', 'PULL_REQUEST', 'Open a pull request with the endpoints, the validator and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000002', 'TESTS_PASSING', 'The test suite, including the concurrency test, passes.');

-- HLR-107 (seq 30)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8008-500000000003', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8008-200000000002', '0c000000-0000-4000-8008-400000000001',
 'HLR-107: Return a shipment ETA that admits when the position is stale',
 'Add GET /shipments/{id}/eta to the dispatch service, computed from the last known position, with an explicit staleness flag.',
 'Shippers phone the dispatch desk about 900 times a day asking where their load is. Most calls are for trucks that went quiet in a dead zone, where the map shows a confident position from two hours ago. An ETA that says how old its data is answers most of those calls.',
 'The live position cache holds the latest ping per truck. For this ticket, keep positions and shipment destinations in an in-memory store loaded from a JSON fixture behind an interface. Use great-circle (haversine) distance multiplied by a road factor of 1.3, and the truck''s average moving speed over its last 30 minutes of pings, falling back to 45 km/h.',
 E'1. Implement GET /shipments/{id}/eta returning {"eta","distance_km","position_age_seconds","confidence"}.\n2. confidence is HIGH when the position is under 5 minutes old, MEDIUM under 30 minutes, LOW otherwise; when LOW, widen the ETA into a range ("eta_earliest", "eta_latest").\n3. Return 404 for an unknown shipment and 409 for a shipment already delivered.\n4. Inject the clock so tests are deterministic.',
 150, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 30);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000003', 'The haversine function is unit tested against at least two known city-pair distances within 1%.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000003', 'Handler tests cover HIGH, MEDIUM and LOW confidence, the 404 and the 409.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000003', 'A truck that has been parked (speed 0) for 30 minutes falls back to 45 km/h rather than dividing by zero.', 'MANUAL', 3);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000003', 'Shippers prefer an honest range to a precise lie. If you are unsure, widen the range, do not hide the field.', 'Product Manager', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000003', 'PULL_REQUEST', 'Open a pull request with the endpoint, fixture and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000003', 'TESTS_PASSING', 'go test ./... passes.');

-- HLR-112 (seq 40)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8008-500000000004', 'c0000000-0000-0000-0000-000000000004', '0c000000-0000-4000-8008-200000000002', '0c000000-0000-4000-8008-400000000001',
 'HLR-112: Stop buffered ping uploads from overwriting live positions',
 'Add a batch ping endpoint that stores late, out-of-order pings in track history without moving the truck''s live position backwards.',
 'When a phone regains signal it uploads hours of buffered pings at once. The current ingestor treats the last ping in each batch as the live position, so trucks jump back to where they were at dawn and dispatchers send help to the wrong place.',
 'Build POST /devices/{device_id}/pings accepting {"batch_id","pings":[...]} with up to 5,000 pings. Store history in PostgreSQL (Docker Compose) or SQLite behind a repository interface, and the live position in a map behind a cache interface standing in for Redis. Simulate a phone with a small Go program that replays a fixture file in random-sized, shuffled batches.',
 E'1. History stores every valid ping once, keyed by (device_id, seq), regardless of arrival order.\n2. The live position only moves forward: update it only if the incoming ping''s recorded_at is newer than the stored one.\n3. Re-sending the same batch_id returns 200 with the original counts and writes nothing.\n4. Respond with {"stored","duplicates","live_updated"} so the app can clear its buffer.\n5. Write history in a single bulk insert per batch, not one insert per ping.',
 300, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 40);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000004', 'A test replays the same fixture in three different shuffled orders and ends with identical history and identical live position each time.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000004', 'A batch of older pings arriving after a newer live ping leaves live position unchanged and reports live_updated=false.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000004', 'A retried batch_id is a no-op, proven by a test that counts rows.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000004', 'The compare-and-set on live position is safe under two concurrent batches for the same device.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000004', 'Compare recorded_at, not arrival time and not seq alone. A reinstalled app restarts seq at 1.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000004', 'With Redis this becomes a small Lua script doing compare-and-set. Model your cache interface so that swap is easy.', 'SRE', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000004', 'PULL_REQUEST', 'Open a pull request with the endpoint, the replay simulator and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000004', 'TESTS_PASSING', 'Unit and replay tests pass.');

-- HLR-118 (seq 50)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8008-500000000005', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8008-200000000002', '0c000000-0000-4000-8008-400000000002',
 'HLR-118: Verify proof of delivery with a one-time code and photo',
 'Add the proof-of-delivery flow: issue a delivery code to the recipient, verify it at the door, and attach the delivery photo.',
 'Disputed deliveries cost Haulr about 3% of last-mile revenue in refunds. A code that only the recipient receives, entered by the rider at the door and paired with a photo, turns most disputes into a lookup.',
 'Shipper API in TypeScript. When a delivery goes out, the API generates a 6-digit code and sends it to the recipient by SMS; stub the SMS sender behind an interface that records messages. Photos go to S3-compatible storage; stub it with a local directory and return a pre-signed-style upload URL.',
 E'1. POST /deliveries/{id}/code generates a code, stores only a salted hash, expires it after 72 hours and sends it through the SMS interface.\n2. POST /deliveries/{id}/verify accepts {"code","photo_key","captured_at","lat","lon"}; succeed only with a matching unexpired code and an uploaded photo.\n3. Lock the delivery after 5 wrong attempts and require a dispatcher to reissue.\n4. Compare codes in constant time and never log the code or the recipient''s phone number.\n5. A successful verification moves the delivery to DELIVERED exactly once; repeating it returns the same result.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 50);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000005', 'Tests cover: correct code, wrong code, expired code, missing photo, fifth wrong attempt locking, and reissue after lock.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000005', 'The database or store never contains the plain code; a test inspects the stored record.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000005', 'Log output from the test run contains neither the code nor the phone number.', 'MANUAL', 3);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000005', 'Six digits is only a million options. The attempt limit is the real protection, so put it in the same transaction as the check.', 'Security Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000005', 'Riders often verify from a stairwell with no signal and retry later. Keep captured_at from the device separately from the server''s verified_at.', 'Product Manager', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000005', 'PULL_REQUEST', 'Open a pull request with the endpoints, stubs and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000005', 'TESTS_PASSING', 'The test suite passes.');

-- HLR-121 (seq 60)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8008-500000000006', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8008-200000000001', '0c000000-0000-4000-8008-400000000001',
 'HLR-121: Rank candidate trucks for a load with explainable scores',
 'Write the load matcher that filters and ranks trucks for a booked load and explains each score to the dispatcher.',
 'Dispatchers still match half of all loads by phoning truck owners they know, which takes 22 minutes on median and favours the same few owners. A ranked list with reasons lets them assign in one click and lets newer owners get work.',
 'A Go package plus an HTTP endpoint POST /loads/{id}/candidates. Loads have origin, destination, weight_kg, body_type (flatbed, box, reefer, tanker) and pickup_by. Trucks have position, capacity_kg, body_type, rating (1-5), hours_driven_today and next_free_at. Load both from JSON fixtures; there is no real fleet.',
 E'1. Hard filters: matching body type, capacity at least the load weight, free before pickup_by, and hours_driven_today plus the deadhead drive time not above 11 hours.\n2. Score the rest on deadhead distance to pickup, spare capacity (less waste is better), rating, and days since the owner last had a load; make the weights configurable.\n3. Return the top 5 with the total score and the contribution of each factor.\n4. Return the reasons trucks were filtered out as counts per rule, so a dispatcher can see why a list is empty.',
 270, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 60);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000006', 'Each hard filter has a test with a truck that fails only that rule.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000006', 'Factor contributions in the response add up to the total score.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000006', 'Ranking is deterministic for ties (documented tie-breaker) and tested.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000006', 'A benchmark ranks 5,000 trucks for one load in under 20 ms on a laptop.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000006', 'The 11-hour rule is a safety rule. Treat it as a filter, never as a score penalty that a good rating can outweigh.', 'Product Manager', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000006', 'PULL_REQUEST', 'Open a pull request with the matcher, endpoint, fixtures and benchmark.'),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000006', 'TESTS_PASSING', 'go test ./... passes.');

-- HLR-125 (seq 70)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8008-500000000007', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8008-200000000003', '0c000000-0000-4000-8008-400000000002',
 'HLR-125: Reconcile cash-on-delivery collections against mobile money statements',
 'Build the reconciliation job that matches cash riders collected against the deposits they made through the mobile money aggregator.',
 'Riders collect about KES 9 million in cash a day and deposit it through mobile money agents. The finance team reconciles by hand in a spreadsheet, takes three days, and shippers wait for their money. Unmatched cash also delays rider payouts.',
 'Two inputs: collections recorded at proof of delivery (rider_id, delivery_id, amount, collected_at) and the aggregator''s statement CSV (reference, payer_phone, amount, deposited_at). Riders often combine several deliveries into one deposit, and agents sometimes deduct a small fee. Parse the CSV from a file; keep results in PostgreSQL or SQLite. The aggregator''s CSV format is versioned, so put parsing behind its own module.',
 E'1. Parse the statement strictly: amounts may contain thousands separators ("1,250.00"); convert to integer cents and reject any row that does not parse rather than guessing.\n2. Match deposits to a rider by payer_phone, then allocate them to that rider''s unreconciled collections oldest first, allowing combined deposits.\n3. Accept a shortfall of up to KES 30 per deposit as an agent fee; flag anything larger as SHORT with the amount.\n4. Produce a per-rider result: collected, deposited, fees, outstanding, and status RECONCILED, SHORT or PENDING (collections under 24 hours old).\n5. Re-running the job on the same statement must not double-count deposits.',
 330, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 70);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000007', 'Parser tests cover plain amounts, thousands separators and malformed rows; a malformed row is reported, not read as a smaller number.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000007', 'A test with one deposit covering three deliveries reconciles all three.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000007', 'A shortfall of KES 30 is treated as a fee and KES 31 is flagged SHORT.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000007', 'Running the job twice on the same input produces identical results.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000007', 'A rider flagged SHORT has their payout held. A parsing bug here is a pay cut for hundreds of people, so fail loudly on anything you cannot parse.', 'Engineering Manager', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000007', 'PULL_REQUEST', 'Open a pull request with the parser, the reconciliation job and fixtures.'),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000007', 'TESTS_PASSING', 'The test suite passes.');

-- HLR-129 (seq 80)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8008-500000000008', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8008-200000000004', '0c000000-0000-4000-8008-400000000003',
 'HLR-129: Slot warehouse stock by pick velocity',
 'Add a slotting endpoint to the route planner that assigns SKUs to warehouse slots so the fastest-moving stock sits closest to the dispatch dock.',
 'The Changamwe cross-dock picks around 6,000 order lines a day for last-mile runs. Pickers walk the whole floor for items that move every hour because stock was placed in arrival order. Better slotting shortens pick time and gets riders out earlier.',
 'Python 3.12 with FastAPI. Input JSON: slots (id, aisle, position, distance_to_dock_m, max_volume_l) and SKUs (sku, unit_volume_l, units_on_hand, picks_last_30_days). No warehouse system exists here; generate fixtures with a script.',
 E'1. Classify SKUs into A (top 80% of picks), B (next 15%) and C (rest).\n2. Assign SKUs to slots greedily: highest picks per litre first into the closest slot that fits the volume on hand; a SKU may span adjacent slots in the same aisle if needed.\n3. POST /slotting/plan returns the assignment, any SKUs that did not fit, and the expected walking distance per pick before and after (assume the current plan is in the input).\n4. Keep the algorithm in a pure module separate from the API layer.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 80);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000008', 'pytest covers ABC boundaries, a SKU spanning two slots, and a SKU that fits nowhere.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000008', 'No slot is assigned more volume than its max_volume_l, checked by a property-style test over random fixtures.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000008', 'On the committed fixture the expected walking distance per pick decreases, and the PR states by how much.', 'MANUAL', 3);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000008', 'Rank by picks per litre, not raw picks. A fast-moving bag of rice can push twenty fast-moving phone chargers to the back.', 'Operations Lead', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000008', 'PULL_REQUEST', 'Open a pull request with the slotting module, endpoint and fixtures.'),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000008', 'TESTS_PASSING', 'pytest passes.');

-- HLR-133 (seq 90)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8008-500000000009', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8008-200000000004', '0c000000-0000-4000-8008-400000000003',
 'HLR-133: Plan last-mile runs that respect delivery time windows',
 'Implement a vehicle routing heuristic that builds multi-drop runs for riders with capacity limits and customer delivery windows.',
 'Recipients choose a two-hour delivery window. Today riders order their own drops and miss 18% of windows, and each missed window is a second attempt that costs as much as the first delivery.',
 'Python service in the route planner. Input: a depot, up to 300 drops (location, parcel volume, window_start, window_end, service_minutes) and riders (capacity, shift_start, shift_end). Travel times come from a matrix; generate one from straight-line distance at 22 km/h city speed instead of calling a maps provider. Do not use an external solver library: the point is to build and measure the heuristic.',
 E'1. Build initial routes with a time-window-aware insertion heuristic: insert each drop where it adds the least travel time without breaking any window or capacity.\n2. Improve each route with 2-opt moves that keep it feasible.\n3. POST /routes/plan returns per-rider ordered stops with arrival times, plus unassigned drops with a reason.\n4. Report total travel minutes and windows met; include a benchmark script for 300 drops and 25 riders that finishes in under 10 seconds.',
 450, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 90);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000009', 'A feasibility checker, independent of the planner, verifies every returned route against windows, capacity and shift end, and runs in the tests.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000009', 'Tests show 2-opt never makes a route longer or infeasible.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000009', 'An impossible drop (window before the depot opens) is returned as unassigned with a reason.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000009', 'The PR reports benchmark runtime and total travel minutes before and after 2-opt.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000009', 'Write the feasibility checker first. Every routing bug we have shipped was an infeasible route that looked fine on a map.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000009', 'Riders may wait at a stop if they arrive early. Model waiting time explicitly or your arrival times drift.', 'Senior Engineer', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000009', 'PULL_REQUEST', 'Open a pull request with the planner, feasibility checker and benchmark.'),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000009', 'TESTS_PASSING', 'pytest passes.'),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000009', 'DOCUMENTATION', 'A short README section explaining the heuristic and its known weaknesses.');

-- HLR-138 (seq 100)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8008-500000000010', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8008-200000000003', '0c000000-0000-4000-8008-400000000002',
 'HLR-138: Pay drivers daily from an append-only ledger',
 'Build the driver payout ledger and a daily payout batch that sends money through a mobile money provider exactly once.',
 'Drivers are paid weekly from a spreadsheet, and two payout runs last year paid some drivers twice when the run was restarted. Daily, traceable payouts are the most requested change from truck owners and the main reason riders leave for competitors.',
 'Shipper API in TypeScript with PostgreSQL. Ledger entries: EARNING (per delivery), COD_HELD (cash collected not yet deposited), COD_RELEASED, FEE, PAYOUT. Stub the mobile money provider as an HTTP server you write that accepts {"idempotency_key","phone","amount"} and, by configuration, succeeds, fails, or times out after accepting.',
 E'1. Model the ledger as append-only entries in integer cents; a driver''s payable balance is derived by summing entries.\n2. The daily batch creates one payout per driver with a positive balance, writes a PAYOUT_PENDING entry and calls the provider with an idempotency key derived from the payout id.\n3. On timeout, do not retry blindly: query the provider''s status endpoint and only resend with the same key.\n4. Restarting the batch mid-run must not create a second payout for any driver.\n5. Expose GET /drivers/{id}/statement listing entries with the delivery each earning came from.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 100);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000010', 'A test kills the batch after half the payouts and restarts it; every driver is paid exactly once.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000010', 'A provider timeout followed by a status check showing success records the payout without a second call.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000010', 'No code path updates or deletes ledger rows; corrections are new entries.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000010', 'A driver with uncleared COD_HELD larger than their earnings receives no payout and the reason is visible in the statement.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000010', 'A timeout is not a failure. The provider may have sent the money. Unknown is a state of its own.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000010', 'Finance will audit this. Every payout must be traceable back to entries, and entries back to deliveries.', 'Finance Lead', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000010', 'PULL_REQUEST', 'Open a pull request with the ledger, batch, provider stub and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000010', 'TESTS_PASSING', 'The test suite, including the restart test, passes.');

-- HLR-142 (seq 110)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8008-500000000011', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8008-200000000002', '0c000000-0000-4000-8008-400000000001',
 'HLR-142: Detect geofence arrivals and departures from noisy GPS',
 'Build a geofence event detector that turns a truck''s ping stream into reliable ARRIVED and DEPARTED events at pickup and drop sites.',
 'Shippers are billed waiting time from the moment a truck arrives at their warehouse. GPS drift near tall port cranes produces arrive-depart-arrive flapping, so shippers dispute invoices and drivers are not paid for real waiting time.',
 'A Go package and a CLI that replays a ping fixture and prints events. Geofences are circles (centre, radius_m) or polygons. Pings come in device order with gaps of up to hours. Write a generator that produces jittered pings around a site so you can test the detector.',
 E'1. Emit ARRIVED only after 3 consecutive pings inside the fence or 2 minutes of continuous presence, and DEPARTED only after 3 consecutive pings outside a buffer of radius plus 50 m.\n2. Treat accuracy_m above 100 as unknown: such pings neither confirm nor break presence.\n3. If a gap of over 20 minutes separates an inside ping and an outside ping, emit DEPARTED with the estimated time and confidence LOW.\n4. Event timestamps use recorded_at of the first confirming ping, not the time of detection.\n5. State per (device, geofence) must survive a restart: make it serialisable and test a restart mid-stream.',
 360, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 110);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000011', 'A fixture with 30 minutes of jitter across the fence edge produces exactly one ARRIVED and one DEPARTED.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000011', 'Low-accuracy pings are shown by test not to flip state.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000011', 'Restarting from serialised state mid-stream produces the same events as an uninterrupted run.', 'MANUAL', 3);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000011', 'Point-in-polygon on raw lat/lon is fine at warehouse scale. Do not pull in a GIS library for this.', 'Senior Engineer', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000011', 'PULL_REQUEST', 'Open a pull request with the detector, generator and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000011', 'TESTS_PASSING', 'go test ./... passes.');

-- HLR-147 (seq 120)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8008-500000000012', 'c0000000-0000-0000-0000-000000000003', '0c000000-0000-4000-8008-200000000001', '0c000000-0000-4000-8008-400000000002',
 'HLR-147: Model cross-border custody as an event-sourced state machine',
 'Model a cross-border shipment''s custody and customs states as an event-sourced state machine, with shipper notifications sent through an outbox.',
 'On the Kenya to Uganda route a load changes hands between the driver, a border clearing agent and sometimes a second carrier. When a load is held at the border, shippers learn about it days later, and nobody can say who had custody when goods go missing.',
 'Shipper API in TypeScript with PostgreSQL. States: BOOKED, IN_TRANSIT, AT_BORDER, CUSTOMS_HOLD, CLEARED, HANDED_OVER, DELIVERED, CANCELLED. Events are appended to a shipment_events table; current state is a projection. Stub the clearing agent as a webhook sender you write, and notifications as an outbox table drained by a worker that calls a fake webhook receiver.',
 E'1. Define allowed transitions in one table-driven place; reject invalid events with 409 and the allowed next states.\n2. Every event records actor (driver, agent, carrier, system), custodian after the event, and the documents attached (waybill, invoice, certificate of origin).\n3. CLEARED requires all three documents to be present; CUSTOMS_HOLD requires a reason.\n4. Write the event and its outbox notification in the same transaction; the outbox worker retries with backoff and marks rows sent.\n5. GET /shipments/{id}/custody returns the timeline and who held the goods at any given time (query by ?at=timestamp).',
 480, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 120);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000012', 'Tests cover every allowed transition and a sample of rejected ones from the transition table.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000012', 'Rebuilding the projection from events gives the same state as the live projection.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000012', 'A failing webhook receiver does not block event writes, and the notification is delivered once it recovers.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000012', 'The custody query returns the right custodian for a timestamp between two handovers.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000012', 'Agents send events late and sometimes twice. Give each event an external id and make appending idempotent.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000012', 'Write a one-page design note with the state diagram before coding; we review it like an ADR.', 'Engineering Manager', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000012', 'PULL_REQUEST', 'Open a pull request with the state machine, outbox worker and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000012', 'ARCHITECTURE_REVIEW', 'Include the state diagram and design note for review.'),
(gen_random_uuid(), '0c000000-0000-4000-8008-500000000012', 'TESTS_PASSING', 'The test suite passes.');

-- ---------------------------------------------------------------------------------------------
-- Incidents
-- ---------------------------------------------------------------------------------------------
INSERT INTO incident_scenarios (id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication) VALUES
('0c000000-0000-4000-8008-600000000001', '0c000000-0000-4000-8008-000000000001', '0c000000-0000-4000-8008-300000000001',
 'Live map frozen for coastal trucks after a cell outage',
 'QUEUE_BACKLOG', 'SEV_2',
 'From 06:20 EAT the shipper map shows trucks in the Coast region frozen at positions up to 45 minutes old. Trucks in Nairobi and Western regions update normally. The tracking ingestor pods are healthy with low CPU.',
 'About 1,100 trucks in the Coast region show stale positions. Dispatch cannot assign new last-mile runs reliably, the shipper support line received 340 calls in an hour, and ETAs for coastal deliveries are marked LOW confidence.',
 'The previous evening''s ingestor release changed the Kafka message key for pings from device_id to region_code to improve cache locality. All Coast region pings now land on a single partition of the 24-partition topic, so only one consumer can process them. When a cell network outage ended at 06:10, phones uploaded hours of buffered pings at once, and that one partition built a backlog of almost two million messages while the others stayed empty.',
 'Roll back the producer change so pings are keyed by device_id again; new pings spread across all partitions immediately. To drain the existing backlog faster, temporarily skip pings older than 30 minutes for the live position path on the hot partition while still writing them to track history. Adding consumers does not help because one partition can only be read by one consumer in the group.',
 NULL,
 'Read consumer lag per partition, not in total. Connect a partition key change to skewed load. Separate a trigger (cell outage ending) from the cause (key change). Explain why scaling consumers does not fix a hot partition.',
 'PUBLISHED');
INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8008-600000000001', 'QUEUE_INFO', 'Consumer group tracking-ingestor on topic pings.raw (06:52 EAT)',
E'PARTITION  CURRENT-OFFSET  LOG-END-OFFSET  LAG       CONSUMER\n0          88,412,903      88,412,911      8         ingestor-7c9f-0\n1          87,990,114      87,990,114      0         ingestor-7c9f-0\n2          88,101,557      88,101,560      3         ingestor-7c9f-1\n3          41,207,882      43,184,630      1,976,748 ingestor-7c9f-1\n4          88,330,009      88,330,009      0         ingestor-7c9f-2\n...        (partitions 5-23: lag 0-12)\n\nMessages in last 30 min by partition: p3 = 2,310,455   all other partitions combined = 61,208', 1),
('0c000000-0000-4000-8008-600000000001', 'DEPLOYMENT_HISTORY', 'Recent deployments',
E'Yesterday 21:40  tracking-ingestor v3.18.0  "Key ping messages by region_code so each consumer warms one region of the position cache"  SUCCESS\nYesterday 21:40  driver-gateway   v2.41.0  same release train: producer key now region_code  SUCCESS\nYesterday 16:05  dispatch-service v5.7.2   "Matcher: configurable weights"  SUCCESS\n3 days ago       shipper-api      v8.2.1   "Waybill validation endpoint"  SUCCESS', 2),
('0c000000-0000-4000-8008-600000000001', 'METRICS', 'Tracking ingestor dashboard (05:30 to 07:00 EAT)',
E'Pings received at gateway (per min):   05:30  8,900   06:00  1,200   06:10  1,150   06:15  96,400   06:30  88,700   06:45  52,300\nIngestor pods: 6/6 ready   CPU avg 14%   memory avg 310 MiB\nPings processed per pod (per min) at 06:45:\n  ingestor-7c9f-0  2,050   ingestor-7c9f-1  31,800   ingestor-7c9f-2  1,970\n  ingestor-7c9f-3  0       ingestor-7c9f-4  0        ingestor-7c9f-5  0\nPostgreSQL insert latency p95: 9 ms (normal)\nRedis latency p99: 1.1 ms (normal)', 3),
('0c000000-0000-4000-8008-600000000001', 'PROVIDER_STATUS', 'Mobile network operator status page',
E'Coast region data services: degraded 01:35 to 06:08 EAT due to a power failure at a regional switching centre. RESOLVED 06:10 EAT.\nNairobi and Western regions: operational.', 4);

INSERT INTO incident_scenarios (id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication) VALUES
('0c000000-0000-4000-8008-600000000002', '0c000000-0000-4000-8008-000000000001', '0c000000-0000-4000-8008-300000000002',
 'Hundreds of riders flagged short on cash-on-delivery deposits',
 'DATA_INCONSISTENCY', 'SEV_2',
 'The 14:00 reconciliation run flagged 312 riders as SHORT, against a usual 5 to 10. Their payouts for the day were held automatically. Riders are calling the hub saying they deposited the full amount and showing deposit confirmation messages.',
 'Payouts of about KES 2.4 million to 312 riders are on hold. Shipper remittances for the affected deliveries are delayed. Rider support has a queue of 180 calls and riders at the Changamwe hub have stopped accepting new runs.',
 'The mobile money aggregator switched its statement export to format v2 at 12:00, which writes amounts with a thousands separator ("1,250.00"). The reconciliation parser splits on the first non-digit character and reads "1,250.00" as 1, so every deposit of KES 1,000 or more was recorded as KES 1 to 9, while smaller deposits parsed correctly. Riders were not short; the deposits were misread.',
 'Pause the payout hold for the 14:00 run and mark it as invalid. Re-import the 12:00 and 14:00 statements with a parser that handles the v2 format (or request a v1 export from the aggregator), then re-run reconciliation, which is idempotent per statement reference. Release held payouts once the results are back to the normal range.',
 '0c000000-0000-4000-8008-500000000007',
 'Check data inputs before suspecting people or code changes. Notice a pattern in the bad values (only amounts of 1,000 and above). Link an external format change to a parser assumption. Plan a safe re-run of an idempotent job.',
 'PUBLISHED');
INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8008-600000000002', 'DATABASE_INFO', 'Deposits imported from the 14:00 statement for flagged riders',
E'SELECT reference, payer_phone, amount_cents, raw_amount FROM cod_deposits WHERE statement_id = ''stmt-1023-1400'' LIMIT 8;\n\n reference   | payer_phone   | amount_cents | raw_amount\n-------------+---------------+--------------+-----------\n QX81MA02KD  | 2547****0412  |          100 | 1,250.00\n QX81MA0911  | 2547****7781  |          300 | 3,400.00\n QX81MA0P3Z  | 2547****1093  |        87000 | 870.00\n QX81MA1C7T  | 2547****5520  |          200 | 2,050.00\n QX81MA1F0B  | 2547****3308  |        45000 | 450.00\n QX81MA1Q8V  | 2547****6614  |          600 | 6,900.00\n\nSELECT count(*) FILTER (WHERE amount_cents < 1000) AS under_10, count(*) FROM cod_deposits WHERE statement_id = ''stmt-1023-1000'';  -> 3 of 1,804\nSELECT ... WHERE statement_id = ''stmt-1023-1400'';  -> 1,233 of 1,911', 1),
('0c000000-0000-4000-8008-600000000002', 'LOGS', 'cod-reconciler log, 14:00 run',
E'14:00:03 INFO  reconcile start statement=stmt-1023-1400 rows=1911\n14:00:03 DEBUG header detected: reference,payer_phone,amount,currency,deposited_at,format_version\n14:00:04 WARN  ignoring unknown column format_version (value "2")\n14:00:09 INFO  riders processed=1,402 reconciled=1,061 short=312 pending=29\n14:00:09 INFO  payout hold applied to 312 riders total_held_cents=240,912,400\n14:00:10 INFO  reconcile done in 7.1s', 2),
('0c000000-0000-4000-8008-600000000002', 'DEPLOYMENT_HISTORY', 'Recent deployments',
E'Yesterday 17:20  shipper-api     v8.3.0  "Driver statement endpoint shows COD_HELD entries"  SUCCESS\nYesterday 17:20  payout-batch    v1.4.0  "Move daily batch from 18:00 to 16:00"  SUCCESS\n6 days ago       cod-reconciler  v2.0.3  "Log rider counts per status"  SUCCESS', 3),
('0c000000-0000-4000-8008-600000000002', 'PROVIDER_STATUS', 'Mobile money aggregator partner notice',
E'Notice to partners: from 12:00 EAT today, scheduled statement exports use format v2. Changes: a format_version column is added; amounts are formatted with thousands separators for readability; the currency column is now always present. Format v1 remains available on request for 30 days.', 4);

-- ---------------------------------------------------------------------------------------------
-- Architecture decision
-- ---------------------------------------------------------------------------------------------
INSERT INTO decision_scenarios (id, company_id, title, category, business_context, engineering_context, problem,
    current_architecture, constraints, available_evidence, decision_options, affected_systems, relevant_competencies,
    difficulty, industry, publication) VALUES
('0c000000-0000-4000-8008-700000000001', '0c000000-0000-4000-8008-000000000001',
 'Proof of delivery when the rider has no signal',
 'RELIABILITY',
 'Haulr closes about 11,000 last-mile deliveries a day with a one-time code and a photo. Shippers only pay for, and release cash-on-delivery remittances for, deliveries with verified proof. Disputes cost about 3% of last-mile revenue, and the largest shipper has asked for proof that cannot be faked by a rider.',
 'Today the rider enters the recipient''s code in the app, which calls POST /deliveries/{id}/verify. Without signal the call fails and the rider either waits, walks to find signal or marks the delivery as failed. Basements, stairwells and some estates on the north coast have no coverage at all.',
 'About 7% of delivery attempts happen without signal, and 40% of those end as a failed delivery and a second attempt even though the recipient was home. The team must choose how proof of delivery works offline without making it easy for a rider to claim a delivery that did not happen.',
 'Driver app -> Driver Gateway -> Shipper API verify endpoint -> PostgreSQL. Codes are generated server-side, stored as salted hashes and sent to recipients by SMS. Photos upload to object storage.',
 'Proof must be checkable by Haulr later, not just trusted from the device. Riders use low-end Android phones, often shared, and a rooted phone must be assumed possible. Recipients may not have a smartphone. No new hardware. A shipper must see a delivery as DELIVERED within 15 minutes of signal returning.',
 'Delivery attempts without signal: 7.1% (Mombasa 9.4%, Nairobi 4.8%). Failed-but-recipient-home rate offline: 40%. Median time without signal at a drop: 6 minutes. Disputes per 1,000 deliveries: 31. Share of recipients on feature phones: 38%. Rider phones with tampering signs in the last audit: 2%.',
 '[{"id":"online_only","label":"Keep online-only verification","summary":"Require signal to verify; improve the retry and walk-to-signal guidance in the app."},{"id":"offline_totp","label":"Offline time-based codes","summary":"Derive codes from a per-delivery secret synced to the app before dispatch so the app can check the code offline; upload the signed proof later."},{"id":"store_forward","label":"Store and forward with provisional status","summary":"Capture code, photo, location and time offline, sign them on the device, mark PROVISIONAL and verify on the server once signal returns."},{"id":"ussd_fallback","label":"Recipient confirms by USSD","summary":"The recipient confirms delivery from their own phone over USSD, which works on feature phones and weak signal."}]',
 'Driver App, Driver Gateway, Shipper API, Settlement, Shipper Portal',
 'SYSTEM_DESIGN,TRADE_OFF_REASONING,RELIABILITY,SECURITY',
 'SENIOR',
 'SUPPLY_CHAIN',
 'PUBLISHED');
