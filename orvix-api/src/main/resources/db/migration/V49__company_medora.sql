-- ============================================================
-- V49: Medora (Healthcare) — fictional company content
-- Telehealth and digital clinic platform: booking, video consultations, e-prescriptions to
-- partner pharmacies, consented patient records with audit trails, SMS reminders, lab results,
-- offline-tolerant clinic app. Content is about the software engineering only. Ticket prefix MED.
-- ============================================================

-- ------------------------------------------------------------
-- Company
-- ------------------------------------------------------------
INSERT INTO companies (
    id, name, industry, description, mission, engineering_culture, technical_philosophy,
    tagline, brand_color, headquarters, founded_year, employee_count, stage, customers,
    tech_stack, company_values, publication
) VALUES (
    '0c000000-0000-4000-8007-000000000001',
    'Medora',
    'Healthcare',
    'Medora is a telehealth and digital clinic platform: patients book and attend video consultations, clinicians keep consented records, and prescriptions and lab results move to partner pharmacies and patients without paper.',
    'Make a visit to a clinician as reliable as sending a text message, while keeping every patient record private, consented and accounted for.',
    'Privacy is a design input, not a review step: every new endpoint starts with "who may see this, for what purpose, and where is that logged?". Clinicians sit in our planning sessions and we shadow clinic shifts twice a year. We write blameless postmortems and treat any duplicate prescription or unlogged record access as a SEV_2 at minimum.',
    'Deny by default and log every access. Collect the minimum data a feature needs, encrypt sensitive fields at rest, and never put patient data in logs. Anything that leaves our system (a prescription, an SMS, a lab result) must be idempotent and traceable. Clinics lose power and connectivity, so the clinic app must keep working offline and reconcile safely.',
    'Care that books, connects and records, privately.',
    '#0F766E',
    'Abuja, Nigeria',
    2020,
    '201-500',
    'Series B',
    'Private clinics, clinic chains and their patients, plus partner pharmacies and diagnostic labs that receive prescriptions and send back results.',
    'Kotlin, Spring Boot, Ktor, Java 21, TypeScript, PostgreSQL, Kafka, Redis, Kubernetes',
    E'Deny by default, log every access\nOne prescription, one dispatch\nWorks when the power goes out',
    'PUBLISHED'
);

-- ------------------------------------------------------------
-- Products
-- ------------------------------------------------------------
INSERT INTO products (id, company_id, name, description, business_purpose, target_users, technical_context, architecture_overview) VALUES
('0c000000-0000-4000-8007-300000000001', '0c000000-0000-4000-8007-000000000001',
 'Medora Clinic',
 'Appointment booking, video consultations, patient records with consent and audit, SMS reminders and the clinician web app.',
 'Let clinics run their whole day on Medora: fill their calendars without double-booking, remind patients so they show up, and keep a record of each visit that only the right people can read.',
 'Clinicians and front-desk staff in about 900 clinics across Nigeria, Ghana and Kenya, and the patients who book with them on phones, often on 2G or 3G connections.',
 'Kotlin/Spring Boot scheduling service, Java 21 records service, TypeScript clinician web with a Fastify backend-for-frontend. PostgreSQL per service, Kafka for domain events, Redis for short-lived holds. Sensitive record fields are encrypted at the application layer.',
 'Clinician web and patient app → BFF / API gateway → Scheduling service and Records service → PostgreSQL. Services publish events to Kafka; a reminder worker consumes appointment events and sends SMS through an external SMS provider. Every record read is checked against consent and written to an access audit log.'),
('0c000000-0000-4000-8007-300000000002', '0c000000-0000-4000-8007-000000000001',
 'Medora Rx Connect',
 'E-prescription dispatch to partner pharmacies and lab-result delivery from partner labs.',
 'Get a prescription from the clinician to the pharmacy the patient chose, exactly once, and get lab results back to the right patient record quickly.',
 'Partner pharmacies and diagnostic labs integrating over HTTP, and clinicians who need to know whether a prescription was received.',
 'Java 21 integration service with a transactional outbox, per-partner adapters and a status reconciler. Partner APIs vary in quality and latency; some accept requests and time out before replying.',
 'Records service → outbox → dispatcher (Java) → partner pharmacy adapters (HTTP). Lab results arrive by webhook, are mapped to an internal observation model and attached to the patient record.');

-- ------------------------------------------------------------
-- Repositories
-- ------------------------------------------------------------
INSERT INTO repositories (id, product_id, name, language, framework) VALUES
('0c000000-0000-4000-8007-400000000001', '0c000000-0000-4000-8007-300000000001', 'medora-scheduling-service', 'Kotlin 2.0', 'Spring Boot 3'),
('0c000000-0000-4000-8007-400000000002', '0c000000-0000-4000-8007-300000000002', 'medora-records-integrations', 'Java 21', 'Spring Boot 3'),
('0c000000-0000-4000-8007-400000000003', '0c000000-0000-4000-8007-300000000001', 'medora-clinic-bff', 'TypeScript 5.5', 'Fastify (Node.js)');

-- ------------------------------------------------------------
-- Teams
-- ------------------------------------------------------------
INSERT INTO teams (id, company_id, name, description, responsibilities, current_initiative) VALUES
('0c000000-0000-4000-8007-100000000001', '0c000000-0000-4000-8007-000000000001',
 'Care Access',
 'Owns everything between a patient wanting a visit and the visit starting.',
 'Clinician availability, booking, waitlists, SMS reminders, video consultation rooms, offline clinic sync.',
 'Zero double-bookings'),
('0c000000-0000-4000-8007-100000000002', '0c000000-0000-4000-8007-000000000001',
 'Clinical Records',
 'Owns patient records and the privacy controls around them.',
 'Record storage, consent grants, access audit log, field-level encryption, log hygiene, lab-result mapping.',
 'Provable record privacy'),
('0c000000-0000-4000-8007-100000000003', '0c000000-0000-4000-8007-000000000001',
 'Pharmacy Integrations',
 'Owns the connection to partner pharmacies and labs.',
 'E-prescription dispatch, partner adapters, delivery status reconciliation, lab-result intake, partner onboarding.',
 'Exactly-once prescriptions');

-- ------------------------------------------------------------
-- Sprints
-- ------------------------------------------------------------
INSERT INTO sprints (id, team_id, title, goal, status, start_date, end_date) VALUES
('0c000000-0000-4000-8007-200000000001', '0c000000-0000-4000-8007-100000000001',
 'Booking Reliability Sprint 14',
 'Make double-booking impossible at the database level and cut no-shows from 22% to 15% with better reminders.',
 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8007-200000000002', '0c000000-0000-4000-8007-100000000002',
 'Consent and Audit Sprint 8',
 'Every record read is consent-checked and appears in a tamper-evident audit log before the external privacy review.',
 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8007-200000000003', '0c000000-0000-4000-8007-100000000003',
 'Prescription Dispatch Sprint 6',
 'No duplicate prescriptions at partner pharmacies, even when a partner times out after accepting.',
 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8007-200000000004', '0c000000-0000-4000-8007-100000000001',
 'Offline Clinic Sprint 3',
 'Clinic staff can keep working through an eight-hour outage and sync without losing or silently overwriting anyone''s edits.',
 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14);

-- ------------------------------------------------------------
-- Initiatives, constraints, history
-- ------------------------------------------------------------
INSERT INTO engineering_initiatives (id, company_id, team_id, title, description, status) VALUES
('0c000000-0000-4000-8007-900000000001', '0c000000-0000-4000-8007-000000000001', '0c000000-0000-4000-8007-100000000002',
 'Provable record privacy',
 'Before the annual external privacy review, show that every patient-record read was consented or an explicit break-glass, is logged in a tamper-evident audit trail, and that sensitive fields are encrypted with rotatable keys.',
 'ACTIVE'),
('0c000000-0000-4000-8007-900000000002', '0c000000-0000-4000-8007-000000000001', '0c000000-0000-4000-8007-100000000003',
 'Exactly-once prescriptions',
 'Make every prescription reach the chosen pharmacy once: stable idempotency keys per prescription version, an outbox, and reconciliation against partner status APIs.',
 'ACTIVE');

INSERT INTO engineering_constraints (company_id, product_id, constraint_text, severity, sort_order) VALUES
('0c000000-0000-4000-8007-000000000001', NULL, 'Patient-identifying data (names, phone numbers, national IDs, dates of birth, record contents) must never appear in logs, metrics labels or traces.', 'REQUIRED', 1),
('0c000000-0000-4000-8007-000000000001', '0c000000-0000-4000-8007-300000000001', 'Every read of a patient record must pass a consent check and write an access audit entry, including reads by support staff.', 'REQUIRED', 2),
('0c000000-0000-4000-8007-000000000001', '0c000000-0000-4000-8007-300000000002', 'Anything sent to a partner (prescriptions, cancellations) carries an idempotency key that is stable across retries.', 'REQUIRED', 3);

INSERT INTO company_history_events (company_id, title, description, event_date, sort_order) VALUES
('0c000000-0000-4000-8007-000000000001', 'Founded as a booking app', 'Medora started as an appointment-booking app for five clinics in Abuja, with SMS reminders as its first feature.', '2020', 1),
('0c000000-0000-4000-8007-000000000001', 'Video consultations and records', 'Video visits and a shared patient record were added, together with the consent model and access audit log that every later feature builds on.', '2022', 2),
('0c000000-0000-4000-8007-000000000001', 'Partner pharmacy network', 'Rx Connect launched with partner pharmacies, replacing printed prescriptions for clinics on the platform.', '2024', 3);

-- ------------------------------------------------------------
-- Architecture (Medora Clinic)
-- ------------------------------------------------------------
INSERT INTO architecture_components (id, product_id, name, component_type, description, technology, sort_order) VALUES
('0c000000-0000-4000-8007-800000000001', '0c000000-0000-4000-8007-300000000001', 'Clinic BFF', 'GATEWAY', 'Backend-for-frontend for the clinician web and clinic app; authenticates staff and shapes responses.', 'TypeScript / Fastify', 1),
('0c000000-0000-4000-8007-800000000002', '0c000000-0000-4000-8007-300000000001', 'Scheduling Service', 'SERVICE', 'Clinician availability, bookings, waitlists and cancellations.', 'Kotlin 2.0 / Spring Boot 3', 2),
('0c000000-0000-4000-8007-800000000003', '0c000000-0000-4000-8007-300000000001', 'Records Service', 'SERVICE', 'Patient records, consent checks, access audit log, field encryption.', 'Java 21 / Spring Boot 3', 3),
('0c000000-0000-4000-8007-800000000004', '0c000000-0000-4000-8007-300000000001', 'Clinical Database', 'DATABASE', 'Appointments, records, consent grants and audit entries, encrypted at rest.', 'PostgreSQL 16', 4),
('0c000000-0000-4000-8007-800000000005', '0c000000-0000-4000-8007-300000000001', 'Event Bus', 'QUEUE', 'Appointment and record domain events.', 'Apache Kafka', 5),
('0c000000-0000-4000-8007-800000000006', '0c000000-0000-4000-8007-300000000001', 'Reminder Worker', 'WORKER', 'Schedules and sends appointment reminders from an outbox.', 'Kotlin 2.0', 6),
('0c000000-0000-4000-8007-800000000007', '0c000000-0000-4000-8007-300000000001', 'SMS Provider', 'EXTERNAL', 'Third-party SMS gateway with delivery receipts.', 'HTTP / REST', 7);

INSERT INTO architecture_relationships (from_component_id, to_component_id, relationship_type, label) VALUES
('0c000000-0000-4000-8007-800000000001', '0c000000-0000-4000-8007-800000000002', 'CALLS', 'book and list slots'),
('0c000000-0000-4000-8007-800000000001', '0c000000-0000-4000-8007-800000000003', 'CALLS', 'read and update records'),
('0c000000-0000-4000-8007-800000000002', '0c000000-0000-4000-8007-800000000004', 'READS_WRITES', 'appointments'),
('0c000000-0000-4000-8007-800000000003', '0c000000-0000-4000-8007-800000000004', 'READS_WRITES', 'records, consent, audit'),
('0c000000-0000-4000-8007-800000000002', '0c000000-0000-4000-8007-800000000005', 'PUBLISHES', 'appointment booked/cancelled'),
('0c000000-0000-4000-8007-800000000006', '0c000000-0000-4000-8007-800000000005', 'CONSUMES', 'appointment events'),
('0c000000-0000-4000-8007-800000000006', '0c000000-0000-4000-8007-800000000007', 'CALLS', 'send reminder SMS');

-- ------------------------------------------------------------
-- Tickets
-- ------------------------------------------------------------
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
-- 10 BEGINNER
('0c000000-0000-4000-8007-500000000001', 'c0000000-0000-0000-0000-000000000004', '0c000000-0000-4000-8007-200000000001', '0c000000-0000-4000-8007-400000000001',
 'MED-201: Reject bookings outside a clinician''s working hours',
 'Validate appointment requests against the clinician''s weekly schedule, slot length and the clinic''s time zone.',
 'Patients booking late at night have been able to pick 02:00 slots and slots in the past, because the app shows a generic grid. Clinics then cancel by phone, and some patients travel for nothing.',
 'Kotlin/Spring Boot service with POST /appointments {clinicianId, startsAt (ISO-8601 with offset), durationMinutes}. Stub the clinician schedule repository with in-memory data: weekly working hours per day, slot length (15 or 30 minutes) and the clinic IANA time zone (for example Africa/Lagos, Africa/Accra, Africa/Nairobi).',
 E'1. Convert startsAt to the clinic''s time zone before comparing with working hours.\n2. Reject slots that start in the past, are not aligned to the slot length, or end after working hours.\n3. Return 422 with a specific error code for each case (PAST_SLOT, MISALIGNED_SLOT, OUTSIDE_HOURS).\n4. Inject a Clock so tests do not depend on the real time.',
 90, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 10),
-- 20 BEGINNER
('0c000000-0000-4000-8007-500000000002', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8007-200000000002', '0c000000-0000-4000-8007-400000000002',
 'MED-204: Mask patient identifiers in application logs',
 'Add a logging filter that removes phone numbers, emails, national IDs and dates of birth from log lines and structured log fields.',
 'A support engineer found full patient phone numbers in a log search. Logs are kept for 30 days and read by more people than patient records are, which breaks our first written constraint.',
 'Java 21 / Spring Boot app using Logback with JSON output. Write a masking component (a Logback converter or a custom JSON provider) plus a demo controller that logs a request containing sample, fictional patient data.',
 E'1. Mask phone numbers in local and international formats to the last 2 digits (for example +234******12).\n2. Replace emails, 11-digit national ID numbers and dates of birth with [REDACTED].\n3. Apply to both the message text and structured fields with sensitive names (phone, email, dob, nationalId).\n4. Leave appointment ids, timestamps and HTTP status codes untouched.\n5. Masking must not throw on null or very long messages.',
 120, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 20),
-- 30 BEGINNER
('0c000000-0000-4000-8007-500000000003', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8007-200000000001', '0c000000-0000-4000-8007-400000000001',
 'MED-207: Render minimal-data SMS reminders within one SMS segment',
 'Build the reminder text renderer so every reminder fits in a single 160-character GSM-7 segment and contains no clinical information.',
 'Reminders cut no-shows, but long messages split into several segments cost more and some arrive out of order. Several patients share phones with family members, so reminders must not reveal why someone is visiting.',
 'Kotlin module with a function render(appointment, clinic, locale): String and unit tests. Input contains patient first name, clinic name, clinic phone, start time and the clinic time zone. Do not accept the clinician specialty or visit reason as inputs at all.',
 E'1. Template: first name, clinic name, date and local time, and a short reply instruction. No surname, specialty or reason.\n2. Output must be GSM-7 encodable; replace or strip characters outside the GSM-7 set.\n3. If the result exceeds 160 characters, shorten the clinic name first, then drop the first name, never the time.\n4. Support English and a second locale via message bundles.',
 90, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 30),
-- 40 INTERMEDIATE
('0c000000-0000-4000-8007-500000000004', 'c0000000-0000-0000-0000-000000000004', '0c000000-0000-4000-8007-200000000001', '0c000000-0000-4000-8007-400000000001',
 'MED-211: Make double-booking impossible with a database constraint',
 'Prevent two appointments for the same clinician from overlapping, even under concurrent requests, without locking the clinician row.',
 'Two patients occasionally arrive for the same 10:00 slot. The current check reads existing appointments and then inserts, which races under load, and the clinician-row lock added as a patch now causes timeouts on busy mornings.',
 'Kotlin/Spring Boot with PostgreSQL (Testcontainers). Table appointments(id, clinician_id, starts_at, ends_at, status). Implement POST /appointments using a PostgreSQL exclusion constraint on (clinician_id, tstzrange(starts_at, ends_at)) for active appointments, and map the violation to a response.',
 E'1. Add the btree_gist extension and an exclusion constraint that ignores CANCELLED appointments.\n2. On a constraint violation return 409 with code SLOT_TAKEN and two alternative free slots.\n3. Remove any SELECT ... FOR UPDATE on the clinician row from the booking path.\n4. A concurrency test fires 50 parallel requests for the same slot and exactly one succeeds.\n5. Back-to-back appointments (10:00-10:30 and 10:30-11:00) are allowed.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 40),
-- 50 INTERMEDIATE
('0c000000-0000-4000-8007-500000000005', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8007-200000000002', '0c000000-0000-4000-8007-400000000002',
 'MED-215: Enforce consent before returning patient records',
 'Check a patient''s consent grants on every record read, deny by default, and support an audited break-glass path.',
 'Today any clinician in a clinic chain can open any patient''s record at any branch. The privacy review requires that access follows the patient''s consent: which clinic, for what purpose and until when.',
 'Java 21 / Spring Boot. Model consent_grants(patient_id, grantee_type CLINIC|CLINICIAN, grantee_id, purpose TREATMENT|BILLING|RESEARCH, expires_at, revoked_at). Endpoint GET /patients/{id}/record with the caller identity and a Purpose-Of-Use header. Stub authentication with a header-based test identity.',
 E'1. Allow a read only if an active, unexpired, unrevoked grant matches the caller (directly or via their clinic) and the requested purpose.\n2. Deny with 403 and a generic message that does not reveal whether the patient exists.\n3. Break-glass: allowed only for role CLINICIAN with a free-text reason of at least 20 characters; the response is marked and the event is flagged for review.\n4. Revocation takes effect on the next request (no consent caching longer than 30 seconds).\n5. Put the decision logic in a pure policy class with exhaustive unit tests.',
 270, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 50),
-- 60 INTERMEDIATE
('0c000000-0000-4000-8007-500000000006', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8007-200000000002', '0c000000-0000-4000-8007-400000000002',
 'MED-218: Write a tamper-evident access audit log',
 'Record every patient-record access in a hash-chained, append-only log and add an endpoint that verifies the chain.',
 'Patients can ask who has looked at their record, and the privacy review will ask us to prove that the audit log has not been edited. A plain table that an administrator can UPDATE proves nothing.',
 'Java 21 / Spring Boot with PostgreSQL. Each entry: sequence, timestamp, actor_id, actor_role, patient_id, action, purpose, outcome (ALLOWED|DENIED|BREAK_GLASS), prev_hash, hash. Provide an AuditLog.append(event) API, GET /patients/{id}/access-history and GET /audit/verify.',
 E'1. hash = SHA-256 of the previous hash plus a canonical encoding of the entry; the first entry uses a fixed genesis value.\n2. Appends are serialised so the chain never forks under concurrency (a single writer, an advisory lock, or similar).\n3. Revoke UPDATE and DELETE on the table from the application role in the migration.\n4. /audit/verify walks the chain and reports the first broken sequence number.\n5. access-history shows actor role and purpose, not other patients'' data.',
 270, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 60),
-- 70 INTERMEDIATE
('0c000000-0000-4000-8007-500000000007', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8007-200000000001', '0c000000-0000-4000-8007-400000000001',
 'MED-222: Send reminders through an outbox worker with retries',
 'Move reminder sending out of the booking request into a transactional outbox and a worker that retries the SMS provider safely.',
 'Reminders are sent inline when an appointment is booked and again by a cron job. When the SMS provider is slow, booking slows down; when it fails, reminders are silently lost. Some patients get the same reminder three times.',
 'Kotlin/Spring Boot with PostgreSQL. When an appointment is booked, write reminder rows (24 hours and 2 hours before) in the same transaction. A worker polls due reminders and calls an SmsGateway interface; provide a fake gateway that can be told to fail or time out.',
 E'1. Reminder rows are created in the same transaction as the appointment; cancelling the appointment cancels pending reminders.\n2. Workers claim rows with FOR UPDATE SKIP LOCKED so two workers never send the same reminder.\n3. Retry failures with exponential backoff (1, 2, 4, 8 minutes) up to 5 attempts, then mark FAILED.\n4. Pass a stable client reference (appointment id + reminder type) to the gateway so the provider can deduplicate.\n5. Do not send between 21:00 and 07:00 clinic local time; push such reminders to 07:00.',
 300, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 70),
-- 80 INTERMEDIATE
('0c000000-0000-4000-8007-500000000008', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8007-200000000003', '0c000000-0000-4000-8007-400000000002',
 'MED-226: Map partner lab results to a generic observation resource',
 'Translate lab results arriving from partner labs in their own formats into one internal FHIR-style Observation shape, with clear errors for anything that cannot be mapped.',
 'Each partner lab sends results differently: CSV attachments, nested JSON, different unit spellings. Clinicians see inconsistent result screens, and results with unknown test codes disappear silently.',
 'Java 21 / Spring Boot. Webhook POST /labs/{partnerId}/results. Write two adapters for two fictional partner formats (sample payloads are part of your test fixtures) that produce an internal Observation record: patient reference, test code from an internal code table, value, unit, reference range, status (PRELIMINARY|FINAL|CORRECTED), issued_at. Do not interpret result values; only map them.',
 E'1. Map partner test codes through a lookup table; unknown codes go to a quarantine list returned in the response and are never dropped.\n2. Normalise unit spellings through a table (for example "mmol/l" and "mmol/L") without converting numeric values.\n3. A CORRECTED result supersedes the earlier one for the same order and test, keeping the history.\n4. Re-delivering the same result (same partner result id) is idempotent.\n5. Reject results whose patient reference does not match an existing lab order.',
 300, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 80),
-- 90 ADVANCED
('0c000000-0000-4000-8007-500000000009', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8007-200000000003', '0c000000-0000-4000-8007-400000000002',
 'MED-231: Dispatch e-prescriptions to partner pharmacies exactly once',
 'Rebuild prescription dispatch around an outbox, a stable idempotency key per prescription version and status reconciliation, so a slow partner never receives duplicates.',
 'A partner pharmacy received three copies of the same prescriptions during a slow afternoon and dispensed some of them twice. Clinicians also cannot tell whether a prescription arrived when the partner times out.',
 'Java 21 / Spring Boot with PostgreSQL. Prescriptions have an id and a version (a change creates a new version). Write a PharmacyClient interface and a fake partner that you can configure to accept and then time out, reject, or respond slowly. The fake exposes send(idempotencyKey, payload) and status(idempotencyKey).',
 E'1. Write an outbox row in the same transaction as the prescription version; a dispatcher sends from the outbox.\n2. The idempotency key is derived from prescription id and version and is identical on every retry.\n3. After a timeout, query status(key) before retrying; only resend if the partner has no record.\n4. States PENDING, SENT, ACKNOWLEDGED, FAILED, with an ACKNOWLEDGED timestamp clinicians can see.\n5. A cancellation of an acknowledged prescription is sent as its own idempotent message, never as a resend.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 90),
-- 100 ADVANCED
('0c000000-0000-4000-8007-500000000010', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8007-200000000004', '0c000000-0000-4000-8007-400000000003',
 'MED-235: Sync offline clinic visit notes with conflict detection',
 'Add a sync endpoint for the offline clinic app that applies queued edits, detects conflicting edits and never silently overwrites someone else''s change.',
 'Rural clinics lose connectivity for hours. Staff keep working in the clinic app, which queues changes. When two staff edit the same visit note offline, the last device to reconnect currently wins and the other edit is lost.',
 'TypeScript / Fastify with PostgreSQL or SQLite. Visit notes have id, revision (integer) and fields. The app sends POST /sync with a device id and a list of operations {opId, noteId, baseRevision, fieldChanges, editedAt}. Return results per operation and the server changes the device has not seen since its last sync cursor.',
 E'1. Apply an operation only if baseRevision equals the current revision; otherwise auto-merge when the changed fields do not overlap.\n2. Overlapping changes produce a CONFLICT result with both versions; nothing is overwritten.\n3. opId makes each operation idempotent so a retried sync does not apply twice.\n4. Return server changes after the device''s cursor, paginated, and a new cursor.\n5. Every applied change records which device and user made it, for the audit trail.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 100),
-- 110 ADVANCED
('0c000000-0000-4000-8007-500000000011', 'c0000000-0000-0000-0000-000000000003', '0c000000-0000-4000-8007-200000000002', '0c000000-0000-4000-8007-400000000002',
 'MED-238: Encrypt sensitive record fields with rotatable keys',
 'Add application-level envelope encryption for sensitive record fields and a background job that re-encrypts data when keys rotate.',
 'Disk-level encryption does not protect against a leaked database dump or an over-privileged read replica. The privacy review asks for field-level encryption of clinical notes and contact details, with key rotation we can demonstrate.',
 'Java 21 / Spring Boot with PostgreSQL. Write a KeyManagementService interface with a local fake (wrap/unwrap data keys with an in-memory master key). Encrypt fields with AES-256-GCM; store ciphertext with a key id and nonce. Implement as a JPA attribute converter or a repository layer.',
 E'1. Each value is encrypted with a data key; data keys are wrapped by the master key and stored with a key id.\n2. Never reuse a nonce with the same key; include the record id and field name as associated data so ciphertext cannot be swapped between rows.\n3. Rotation: a new key id is used for new writes immediately; a resumable job re-encrypts old rows in batches of 500 without downtime.\n4. Reads work during rotation for both old and new key ids.\n5. Plaintext never appears in logs or exception messages.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 110),
-- 120 ADVANCED
('0c000000-0000-4000-8007-500000000012', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8007-200000000001', '0c000000-0000-4000-8007-400000000001',
 'MED-242: Offer cancelled slots to the waitlist with time-boxed holds',
 'When an appointment is cancelled, offer the slot to waitlisted patients one at a time with a 10-minute hold, cascading to the next patient when a hold expires.',
 'Popular clinicians are booked two weeks out while cancelled slots go unused, because front-desk staff cannot call the waitlist fast enough. Offering slots automatically by SMS fills them, but only if two patients are never promised the same slot.',
 'Kotlin/Spring Boot with PostgreSQL. Waitlist entries per clinician with preferred time windows. On a cancellation event, create a hold for the first matching patient and send an offer through the SmsGateway interface (fake). POST /holds/{id}/accept books the appointment.',
 E'1. At most one active hold per slot, enforced by the database.\n2. Holds expire after 10 minutes; a scheduler moves the offer to the next matching patient.\n3. Accepting an expired or superseded hold returns 410 and does not book.\n4. Accepting creates the appointment through the same constraint as normal booking, so a race with a direct booking cannot double-book.\n5. A patient who declines or ignores two offers is moved to the end of the waitlist.',
 360, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 120);

-- Acceptance criteria
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000001', 'Tests use a fixed Clock and cover past, misaligned, out-of-hours and valid slots.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000001', 'A test books in a clinic whose time zone differs from the request offset and is validated in clinic time.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000001', 'Each rejection returns 422 with its specific error code.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000002', 'A test logs fictional sample data and asserts no full phone number, email, national ID or date of birth remains.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000002', 'Structured fields with sensitive names are masked as well as message text.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000002', 'Appointment ids and timestamps survive masking unchanged.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000003', 'Every test output is at most 160 characters and GSM-7 encodable.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000003', 'The renderer''s signature cannot receive specialty or visit reason.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000003', 'A very long clinic name is shortened and the appointment time is always present.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000004', 'The migration contains the exclusion constraint and excludes cancelled rows.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000004', 'The 50-request concurrency test produces exactly one booking and 49 responses with 409 SLOT_TAKEN.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000004', 'Back-to-back appointments are accepted.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000004', 'No row lock on the clinician remains in the booking path.', 'MANUAL', 4),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000005', 'Policy tests cover expired, revoked, wrong-purpose, wrong-clinic and valid grants.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000005', 'A denied read and a read of a non-existent patient return identical responses.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000005', 'Break-glass without a sufficient reason is denied; with one, it is allowed and flagged.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000006', 'A test edits one row directly in the database and /audit/verify reports that sequence.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000006', 'Concurrent appends from several threads produce one unbroken chain.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000006', 'The application role cannot UPDATE or DELETE audit rows.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000007', 'Booking succeeds and stays fast while the fake gateway is timing out.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000007', 'Two workers running together never send the same reminder.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000007', 'Quiet-hours and backoff schedules are covered by tests with a fixed clock.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000008', 'Fixtures for both partner formats map to the same Observation shape.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000008', 'An unknown test code appears in the quarantine list instead of disappearing.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000008', 'A corrected result supersedes the preliminary one and both remain queryable.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000009', 'With the fake set to accept-then-timeout, the partner ends with exactly one copy of each prescription version.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000009', 'Retries reuse the same idempotency key, asserted in tests.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000009', 'A crash between commit and send is recovered by the dispatcher on restart.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000009', 'Status transitions are visible through an endpoint clinicians would use.', 'MANUAL', 4),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000010', 'Two devices editing different fields of one note both succeed after merge.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000010', 'Two devices editing the same field produce a CONFLICT and neither edit is lost.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000010', 'Replaying the same sync request changes nothing.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000011', 'Ciphertext in the database contains no plaintext and differs for equal values.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000011', 'Moving a ciphertext to another row or field fails decryption.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000011', 'The rotation job can be stopped and resumed, and reads succeed throughout.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000012', 'A test cancels a slot with three waitlisted patients and walks the offer through two expiries to the third.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000012', 'Accepting an expired hold returns 410 and creates no appointment.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000012', 'A race between hold acceptance and a direct booking results in exactly one appointment.', 'MANUAL', 3);

-- Engineering notes
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000001', 'Clinics in Accra and Abuja are an hour apart. Do not compare against the server''s default zone.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000002', 'Use only obviously fictional sample data in tests and fixtures. Never paste anything resembling a real patient.', 'Security Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000003', 'Assume someone else in the household can read the message. The time and clinic are enough.', 'Product Manager', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000004', 'The clinician-row lock was the cause of last month''s Monday-morning booking timeouts. Let the database enforce the rule instead of serialising requests.', 'SRE', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000004', 'This is the permanent fix referenced in the booking-latency postmortem.', 'Engineering Manager', 2),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000005', 'Denials must look the same whether or not the patient exists; otherwise the endpoint becomes a lookup tool.', 'Security Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000006', 'Pair this with MED-215: every policy decision, including denials, is an audit entry.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000007', 'Our SMS provider deduplicates on client reference for 24 hours. Use it.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000008', 'We borrow the shape of a standard Observation resource but keep it internal. Do not add fields we do not use.', 'Integration Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000008', 'Mapping only. The service must never interpret, flag or comment on result values.', 'Clinical Safety Lead', 2),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000009', 'The duplicate-prescription incident came from a new request id on every retry. The key must come from the prescription, not the attempt.', 'SRE', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000010', 'Clinic staff tolerate a conflict screen. They do not tolerate an edit that vanished.', 'Product Manager', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000011', 'Encrypted fields cannot be searched. Keep phone lookups working with a separate keyed hash column if you need one.', 'Security Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000012', 'Offers go by SMS with a short link; keep the message as minimal as the reminders in MED-207.', 'Product Manager', 1);

-- Completion requirements
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000001', 'PULL_REQUEST', 'Open a pull request with the validation and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000001', 'TESTS_PASSING', 'Clock-based tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000002', 'PULL_REQUEST', 'Open a pull request with the masking component and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000002', 'TESTS_PASSING', 'Masking tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000003', 'PULL_REQUEST', 'Open a pull request with the renderer and message bundles.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000003', 'TESTS_PASSING', 'Length and encoding tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000004', 'PULL_REQUEST', 'Open a pull request with the migration, endpoint and concurrency test.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000004', 'TESTS_PASSING', 'Testcontainers concurrency test passes.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000005', 'PULL_REQUEST', 'Open a pull request with the consent policy and endpoint.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000005', 'TESTS_PASSING', 'Policy tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000006', 'PULL_REQUEST', 'Open a pull request with the audit log, verify endpoint and migration.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000006', 'TESTS_PASSING', 'Tamper and concurrency tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000007', 'PULL_REQUEST', 'Open a pull request with the outbox, worker and fake gateway.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000007', 'TESTS_PASSING', 'Retry, quiet-hours and concurrency tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000008', 'PULL_REQUEST', 'Open a pull request with both adapters and fixtures.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000008', 'DOCUMENTATION', 'Document the internal Observation shape and the code tables.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000009', 'PULL_REQUEST', 'Open a pull request with the outbox dispatcher and reconciliation.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000009', 'TESTS_PASSING', 'Fake-partner failure tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000009', 'ARCHITECTURE_REVIEW', 'Describe the dispatch state machine and failure cases for review.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000010', 'PULL_REQUEST', 'Open a pull request with the sync endpoint.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000010', 'TESTS_PASSING', 'Merge, conflict and replay tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000011', 'PULL_REQUEST', 'Open a pull request with field encryption and the rotation job.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000011', 'TESTS_PASSING', 'Encryption and rotation tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000011', 'DOCUMENTATION', 'Document the key hierarchy and rotation procedure.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000012', 'PULL_REQUEST', 'Open a pull request with holds, the cascade scheduler and accept endpoint.'),
(gen_random_uuid(), '0c000000-0000-4000-8007-500000000012', 'TESTS_PASSING', 'Cascade and race tests pass.');

-- ------------------------------------------------------------
-- Incidents
-- ------------------------------------------------------------
INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication
) VALUES (
    '0c000000-0000-4000-8007-600000000001',
    '0c000000-0000-4000-8007-000000000001',
    '0c000000-0000-4000-8007-300000000002',
    'Partner pharmacy receives duplicate prescriptions',
    'THIRD_PARTY_FAILURE',
    'SEV_2',
    'A partner pharmacy chain calls support at 15:20: their system shows two or three copies of many Medora prescriptions sent since about 14:00. Clinicians see those prescriptions as FAILED or still PENDING in Medora.',
    'Around 640 prescriptions were delivered more than once to one partner, risking duplicate dispensing until the partner holds them. Clinicians lost trust in the status screen and some re-issued prescriptions by hand, adding more copies.',
    'The partner''s gateway slowed to 9-14 second responses while still accepting requests. The dispatcher has a 5-second HTTP timeout and retries up to 3 times, but generates a new X-Idempotency-Key per attempt instead of deriving it from the prescription. The partner therefore treated every retry as a new prescription, and Medora, having seen only timeouts, recorded the dispatch as failed.',
    'Pause dispatch to the affected partner, give the partner the list of prescription ids with multiple partner references so they can void duplicates before dispensing, and resume with retries disabled (or the timeout raised above the partner latency) until the idempotency key is fixed. Mark affected prescriptions for clinician review rather than re-sending.',
    '0c000000-0000-4000-8007-500000000009',
    'Timeouts are not failures, idempotency keys must be stable across retries, reading partner status pages critically, choosing containment that protects patients over restoring throughput.',
    'PUBLISHED'
);

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8007-600000000001', 'PROVIDER_STATUS', 'Partner status pages',
E'Partner A (pharmacy chain): "Elevated API latency. Requests are being processed. Investigating." posted 14:12\nPartner B (pharmacy chain): Operational\nSMS provider: Operational\nVideo provider: Degraded in one region 13:40-14:05, resolved', 1),
('0c000000-0000-4000-8007-600000000001', 'LOGS', 'rx-dispatcher logs (Partner A)',
E'14:03:11 INFO  dispatch rx=rx_51207 v=1 partner=A attempt=1 idem_key=3f9c1a0e-... timeout_ms=5000\n14:03:16 WARN  dispatch rx=rx_51207 partner=A attempt=1 TIMEOUT after 5000ms\n14:03:17 INFO  dispatch rx=rx_51207 v=1 partner=A attempt=2 idem_key=b81d77c2-... timeout_ms=5000\n14:03:22 WARN  dispatch rx=rx_51207 partner=A attempt=2 TIMEOUT after 5000ms\n14:03:24 INFO  dispatch rx=rx_51207 v=1 partner=A attempt=3 idem_key=e04a9b13-... timeout_ms=5000\n14:03:29 ERROR dispatch rx=rx_51207 partner=A attempt=3 TIMEOUT, marking FAILED', 2),
('0c000000-0000-4000-8007-600000000001', 'DATABASE_INFO', 'Partner reconciliation export vs Medora state',
E'Partner A daily export (received 15:40), joined to Medora prescriptions:\nrx_id      version  medora_status  partner_refs                      partner_received_at\nrx_51207   1        FAILED         PA-88120, PA-88131, PA-88139      14:03:20, 14:03:30, 14:03:37\nrx_51219   1        FAILED         PA-88144, PA-88150                14:05:02, 14:05:12\nrx_51230   1        SENT           PA-88171                          14:07:40\n\nSummary 14:00-15:30: 1,104 prescriptions, 641 with >1 partner_ref, 0 duplicates for Partner B.', 3),
('0c000000-0000-4000-8007-600000000001', 'METRICS', 'Dispatcher metrics, Partner A',
E'time   requests  timeouts  p95_partner_ms  retries  kafka_consumer_lag\n13:45      210         0             820        0              12\n14:00      236        97           9,400      188              15\n14:30      251       171          13,800      342              11\n15:00      244       166          12,900      330              14', 4);

INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication
) VALUES (
    '0c000000-0000-4000-8007-600000000002',
    '0c000000-0000-4000-8007-000000000001',
    '0c000000-0000-4000-8007-300000000001',
    'Monday-morning booking timeouts across all clinics',
    'PERFORMANCE_DEGRADATION',
    'SEV_2',
    'From 08:00 on Monday, patients and front desks see booking requests spin and fail with "something went wrong". The clinician web calendar loads slowly. Reads of patient records are unaffected.',
    'Booking success rate fell from 99.6% to 38% during the busiest hour of the week. Front desks fell back to paper, and those bookings had to be entered later, creating several double-bookings.',
    'Sunday night''s scheduling-service migration V87 dropped the composite index appointments(clinician_id, starts_at) and replaced it with an index on (starts_at) for a reporting query. The booking path takes a FOR UPDATE lock on the clinician row and then runs the overlap check, which now scans the whole appointments table (about 4 million rows, roughly 1.8 s). Lock waits queue up behind each other and exhaust the 40-connection pool.',
    'Recreate the (clinician_id, starts_at) index concurrently, which brings the overlap check back to milliseconds and drains the lock queue. Keep the new reporting index if needed. Longer term, replace the row lock and check with a database exclusion constraint.',
    '0c000000-0000-4000-8007-500000000004',
    'Reading query plans, linking lock waits to slow queries inside a transaction, reviewing migrations for dropped indexes, not being distracted by an unrelated external change.',
    'PUBLISHED'
);

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8007-600000000002', 'METRICS', 'Scheduling service dashboard',
E'time    book_req/min  book_p95_ms  book_errors  db_pool_active  db_cpu  sms_send_errors\n07:30          310          140         0.2%          6/40      18%            0.1%\n08:00        1,240        8,900        41.0%         40/40      93%            0.1%\n08:30        1,410        9,600        62.0%         40/40      96%            0.2%\n\nGET /calendar p95: 220ms -> 3,100ms   GET /records p95: 95ms -> 101ms', 1),
('0c000000-0000-4000-8007-600000000002', 'DATABASE_INFO', 'pg_stat_activity and query plan',
E'wait_event_type  wait_event     count  example_query\nLock             tuple             31  SELECT id FROM clinicians WHERE id = $1 FOR UPDATE\nIO               DataFileRead       9  SELECT 1 FROM appointments WHERE clinician_id = $1 AND status <> ''CANCELLED'' AND starts_at < $3 AND ends_at > $2\n\nEXPLAIN ANALYZE (overlap check):\n Seq Scan on appointments  (rows=4,112,604)  Filter: clinician_id = ...  actual time=1,812 ms\n\nIndexes on appointments:\n appointments_pkey (id)\n appointments_starts_at_idx (starts_at)            -- created Sunday 23:10\n appointments_patient_idx (patient_id)', 2),
('0c000000-0000-4000-8007-600000000002', 'DEPLOYMENT_HISTORY', 'Changes since Friday',
E'Fri 17:20  reminder-worker 2.9.0        "Upgrade SMS provider client library"\nSun 23:10  scheduling-service 4.31.0    migration V87__reporting_indexes.sql\n             DROP INDEX appointments_clinician_starts_idx;\n             CREATE INDEX appointments_starts_at_idx ON appointments (starts_at);\nMon 07:55  clinic-bff 1.48.2             "Copy changes on the calendar empty state"', 3),
('0c000000-0000-4000-8007-600000000002', 'LOGS', 'scheduling-service logs',
E'08:04:12 WARN  HikariPool-1 - Connection is not available, request timed out after 30000ms (total=40, active=40, idle=0, waiting=187)\n08:04:13 ERROR POST /appointments failed: CannotCreateTransactionException\n08:04:15 INFO  reminder-worker sent=58 failed=0\n08:04:19 WARN  slow transaction 11,204ms booking clinician=cl_0412 (lock wait 9,380ms)', 4);

-- ------------------------------------------------------------
-- Architecture decision
-- ------------------------------------------------------------
INSERT INTO decision_scenarios (
    id, company_id, title, category, business_context, engineering_context, problem,
    current_architecture, constraints, available_evidence, decision_options,
    affected_systems, relevant_competencies, difficulty, industry, publication
) VALUES (
    '0c000000-0000-4000-8007-700000000001',
    '0c000000-0000-4000-8007-000000000001',
    'Where should patient consent be enforced?',
    'SECURITY',
    'An external privacy review in eight weeks will sample record accesses and ask Medora to show that each was consented and logged. Clinic chains also want to share records between their branches with the patient''s permission, which the current clinic-scoped checks cannot express.',
    'Consent checks exist today but live in three places: the clinic BFF hides UI elements, the records service checks clinic membership in some endpoints, and a nightly report flags suspicious access. New endpoints regularly forget the check. Records, notes, prescriptions and lab results are stored in separate tables of the records service database.',
    'Choose one enforcement point for consent that every read path, including support tooling, analytics exports and future services, cannot bypass, without making record reads too slow for clinicians during a consultation.',
    'Clinician web / clinic app → Clinic BFF (TypeScript) → Records service (Java) → PostgreSQL. Support tool and nightly analytics export read the database through their own service accounts.',
    'Deny by default. Every decision, allowed or denied, must produce an audit entry. Record read p95 must stay under 300 ms. Break-glass access must remain possible for emergencies. The team has five engineers and cannot rewrite the record model this quarter.',
    'Record reads per day: 210,000. Current read p95: 140 ms. Endpoints that read patient data: 37, of which 9 have no consent check. Support tool reads per day: 1,900, none audited. Consent grants: 2.3 million; median 3 per patient.',
    '[{"id":"bff","label":"Enforce in the clinic BFF","summary":"Check consent in the BFF before calling services; fast to ship but leaves direct service and database access unchecked."},{"id":"records_service","label":"Central policy in the records service","summary":"A single policy layer in the records service that every read goes through, with audit; other clients must call the service instead of the database."},{"id":"rls","label":"PostgreSQL row-level security","summary":"Enforce consent in the database with row-level security policies keyed on a session variable set per request."},{"id":"policy_service","label":"Separate policy decision service","summary":"A dedicated authorisation service that all services call for each decision, with its own audit log."}]',
    'Records Service, Clinic BFF, Clinical Database, Support Tool, Analytics Export',
    'SECURITY,SYSTEM_DESIGN,TRADE_OFF_REASONING,RELIABILITY',
    'SENIOR',
    'HEALTHCARE',
    'PUBLISHED'
);
