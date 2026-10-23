-- ============================================================
-- V53: Learnloop (Education) — fictional company content
-- Learning platform for low-bandwidth networks and shared devices, HQ Dakar.
-- KK = 11. Ticket prefix LRN.
-- ============================================================

-- ------------------------------------------------------------
-- Company
-- ------------------------------------------------------------
INSERT INTO companies (
    id, name, industry, description, mission, engineering_culture, technical_philosophy,
    tagline, brand_color, headquarters, founded_year, employee_count, stage, customers,
    tech_stack, company_values, publication
) VALUES (
    '0c000000-0000-4000-8011-000000000001',
    'Learnloop',
    'Education',
    'Learnloop is a learning platform built for slow networks and shared phones. Learners download courses once, study and take quizzes offline, and sync their progress when they reconnect.',
    'Make a full course usable on a low-cost Android phone shared by a family, with a weak 3G signal and a small data bundle. If it works there, it works everywhere.',
    'Every engineer tests on a 2 GB RAM Android phone throttled to 2G speeds before calling a feature done. We visit partner schools each term and treat teacher feedback as bug reports. Offline sync and exams have named owners who are on call during national exam weeks.',
    'The device is offline by default and the server is where truth is settled, so every write from a phone must be safe to replay. We count bytes: every API response and media file has a size budget. We prefer append-only records and explicit merge rules over clever conflict resolution, because a teacher must be able to understand why a mark changed.',
    'Courses that keep working when the signal drops.',
    '#5B21B6',
    'Dakar, Senegal',
    2020,
    '51-200',
    'Series A',
    'Schools, teachers and families whose learners study on shared Android phones and feature phones with limited data.',
    'TypeScript, Node.js, NestJS, Kotlin, Ktor, Python, PostgreSQL, Redis, S3-compatible storage',
    E'Design for the weakest connection\nA learner''s work is never lost\nTeachers must be able to explain every mark',
    'PUBLISHED'
);

-- ------------------------------------------------------------
-- Products
-- ------------------------------------------------------------
INSERT INTO products (id, company_id, name, description, business_purpose, target_users, technical_context, architecture_overview) VALUES
('0c000000-0000-4000-8011-300000000001', '0c000000-0000-4000-8011-000000000001',
 'Learnloop Classroom',
 'Courses, offline course packs, adaptive video, quizzes and timed exams, progress tracking, teacher dashboards and verifiable certificates.',
 'Let a learner finish a course and sit an exam with only occasional connectivity, and give teachers an accurate view of progress across a class.',
 'Learners aged 10 to 25 on shared Android phones, teachers in partner schools, and school administrators.',
 'A NestJS API serves courses, exams, dashboards and certificates. A Kotlin (Ktor) sync service exchanges change logs with the Android app, which keeps a local SQLite store per learner profile. Course packs and video renditions live in S3-compatible storage behind a CDN. Python jobs compute analytics, at-risk flags and exam integrity signals.',
 'Android app ↔ Sync Service (Kotlin) ↔ PostgreSQL change log. Web and app ↔ Learnloop API (NestJS) ↔ PostgreSQL. Course packs and video from object storage via CDN. Analytics jobs (Python) read a replica and write teacher dashboard read models.'),
('0c000000-0000-4000-8011-300000000002', '0c000000-0000-4000-8011-000000000001',
 'Learnloop Reach',
 'SMS lesson nudges and a USSD lesson menu for learners and parents on feature phones, plus family account management.',
 'Bring learners back to their course when they go quiet, and let families without smartphones follow progress and take short lessons by USSD.',
 'Parents and guardians with feature phones, and learners who share a family phone.',
 'Python jobs select learners to nudge and hand messages to an SMS aggregator. USSD sessions arrive as HTTP callbacks from a telecom gateway into the NestJS API. Family accounts link several learner profiles to one guardian phone number.',
 'Insights jobs (Python) → nudge queue → SMS aggregator. Telecom USSD gateway → Learnloop API USSD handler → Redis session store and PostgreSQL.');

-- ------------------------------------------------------------
-- Repositories
-- ------------------------------------------------------------
INSERT INTO repositories (id, product_id, name, language, framework) VALUES
('0c000000-0000-4000-8011-400000000001', '0c000000-0000-4000-8011-300000000001', 'learnloop-api', 'TypeScript 5.5', 'NestJS (Node.js)'),
('0c000000-0000-4000-8011-400000000002', '0c000000-0000-4000-8011-300000000001', 'learnloop-sync', 'Kotlin 2.0', 'Ktor'),
('0c000000-0000-4000-8011-400000000003', '0c000000-0000-4000-8011-300000000002', 'learnloop-insights', 'Python 3.12', 'FastAPI');

-- ------------------------------------------------------------
-- Teams
-- ------------------------------------------------------------
INSERT INTO teams (id, company_id, name, description, responsibilities, current_initiative) VALUES
('0c000000-0000-4000-8011-100000000001', '0c000000-0000-4000-8011-000000000001',
 'Learning Experience',
 'Owns what learners and teachers do online: courses, exams, dashboards, certificates and the USSD menu.',
 'Course and lesson APIs, quizzes and timed exams, progress tracking, teacher dashboards, certificate issuing and verification, USSD sessions.',
 'Exams teachers can trust'),
('0c000000-0000-4000-8011-100000000002', '0c000000-0000-4000-8011-000000000001',
 'Offline and Delivery',
 'Owns everything that has to work without a connection: course packs, sync and video delivery.',
 'The sync service and change log, course pack building and resumable downloads, video renditions and starting-quality selection, shared-device learner profiles.',
 'Sync without surprises'),
('0c000000-0000-4000-8011-100000000003', '0c000000-0000-4000-8011-000000000001',
 'Learning Insights',
 'Turns learning activity into nudges, at-risk signals and exam integrity checks.',
 'SMS nudge targeting, at-risk learner signals for teachers, recommendations for the next lesson, answer-sharing detection in exams.',
 'Fewer, better nudges');

-- ------------------------------------------------------------
-- Sprints
-- ------------------------------------------------------------
INSERT INTO sprints (id, team_id, title, goal, status, start_date, end_date) VALUES
('0c000000-0000-4000-8011-200000000001', '0c000000-0000-4000-8011-100000000001',
 'Exams and Certificates Sprint 9', 'Enforce exam time limits on the server before the national mock exam week and let employers verify a certificate without logging in.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8011-200000000002', '0c000000-0000-4000-8011-100000000002',
 'Offline Sync Sprint 14', 'No lost or duplicated quiz attempts from shared devices, and course pack downloads that resume after a dropped connection.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8011-200000000003', '0c000000-0000-4000-8011-100000000003',
 'Insights Sprint 5', 'Cut SMS nudge spend by a third without losing returning learners, and give teachers a review queue for suspicious exam answers.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14);

-- ------------------------------------------------------------
-- Initiatives, constraints, history
-- ------------------------------------------------------------
INSERT INTO engineering_initiatives (id, company_id, team_id, title, description, status) VALUES
('0c000000-0000-4000-8011-900000000001', '0c000000-0000-4000-8011-000000000001', '0c000000-0000-4000-8011-100000000001',
 'Exams teachers can trust',
 'Server-enforced exam windows, signed certificates that can be verified offline, and integrity signals that go to teachers for review rather than failing learners automatically.',
 'ACTIVE'),
('0c000000-0000-4000-8011-900000000002', '0c000000-0000-4000-8011-000000000001', '0c000000-0000-4000-8011-100000000002',
 'Sync without surprises',
 'A sync protocol where every change is delivered exactly once per device, quiz attempts from shared phones land on the right learner, and large downloads resume instead of restarting.',
 'ACTIVE');

INSERT INTO engineering_constraints (company_id, product_id, constraint_text, severity, sort_order) VALUES
('0c000000-0000-4000-8011-000000000001', '0c000000-0000-4000-8011-300000000001', 'Every write the Android app sends must be idempotent: replaying the same upload any number of times leaves the same result.', 'REQUIRED', 1),
('0c000000-0000-4000-8011-000000000001', '0c000000-0000-4000-8011-300000000001', 'API responses used by the app must stay under 50 KB compressed; anything larger is paginated or moved to a downloadable pack.', 'REQUIRED', 2),
('0c000000-0000-4000-8011-000000000001', NULL, 'Learners are often minors: never expose full names, phone numbers or exam answers outside the learner''s school and family account, and never log them.', 'REQUIRED', 3);

INSERT INTO company_history_events (company_id, title, description, event_date, sort_order) VALUES
('0c000000-0000-4000-8011-000000000001', 'First pilot in 12 schools', 'Learnloop started as a web app; the pilot showed most learners shared one phone per family and had connectivity a few hours a day, which led to the offline-first Android app.', '2020', 1),
('0c000000-0000-4000-8011-000000000001', 'Shared-device profiles', 'After siblings overwrote each other''s progress on shared phones, the app gained per-learner profiles with a PIN, and the server started keying every upload by learner and device.', '2022', 2),
('0c000000-0000-4000-8011-000000000001', 'USSD and SMS for families', 'Learnloop Reach launched so parents with feature phones could follow progress and learners could take five-minute lessons over USSD.', '2024', 3);

-- ------------------------------------------------------------
-- Architecture (Learnloop Classroom)
-- ------------------------------------------------------------
INSERT INTO architecture_components (id, product_id, name, component_type, description, technology, sort_order) VALUES
('0c000000-0000-4000-8011-800000000001', '0c000000-0000-4000-8011-300000000001', 'API Gateway', 'GATEWAY', 'TLS termination, auth token checks, compression and per-device rate limits.', 'NGINX', 1),
('0c000000-0000-4000-8011-800000000002', '0c000000-0000-4000-8011-300000000001', 'Learnloop API', 'SERVICE', 'Courses, exams, progress, teacher dashboards, certificates and USSD.', 'TypeScript / NestJS', 2),
('0c000000-0000-4000-8011-800000000003', '0c000000-0000-4000-8011-300000000001', 'Sync Service', 'SERVICE', 'Exchanges change logs and uploads with the Android app per device and learner profile.', 'Kotlin / Ktor', 3),
('0c000000-0000-4000-8011-800000000004', '0c000000-0000-4000-8011-300000000001', 'Primary DB', 'DATABASE', 'Courses, learners, attempts, the change log and certificates.', 'PostgreSQL 16', 4),
('0c000000-0000-4000-8011-800000000005', '0c000000-0000-4000-8011-300000000001', 'Media Storage', 'STORAGE', 'Course packs and video renditions served through a CDN.', 'S3-compatible storage', 5),
('0c000000-0000-4000-8011-800000000006', '0c000000-0000-4000-8011-300000000001', 'Session Cache', 'CACHE', 'Exam sessions, USSD sessions and rate-limit counters.', 'Redis 7', 6),
('0c000000-0000-4000-8011-800000000007', '0c000000-0000-4000-8011-300000000001', 'Insights Jobs', 'WORKER', 'Analytics, at-risk flags, nudges and exam integrity scoring.', 'Python 3.12', 7);

INSERT INTO architecture_relationships (from_component_id, to_component_id, relationship_type, label) VALUES
('0c000000-0000-4000-8011-800000000001', '0c000000-0000-4000-8011-800000000002', 'CALLS', 'app and web requests'),
('0c000000-0000-4000-8011-800000000001', '0c000000-0000-4000-8011-800000000003', 'CALLS', 'sync requests'),
('0c000000-0000-4000-8011-800000000002', '0c000000-0000-4000-8011-800000000004', 'READS_WRITES', 'courses, exams, certificates'),
('0c000000-0000-4000-8011-800000000002', '0c000000-0000-4000-8011-800000000006', 'READS_WRITES', 'exam sessions'),
('0c000000-0000-4000-8011-800000000003', '0c000000-0000-4000-8011-800000000004', 'READS_WRITES', 'change log and attempts'),
('0c000000-0000-4000-8011-800000000003', '0c000000-0000-4000-8011-800000000005', 'READS_WRITES', 'course packs'),
('0c000000-0000-4000-8011-800000000007', '0c000000-0000-4000-8011-800000000004', 'READS_WRITES', 'read replica, read models');

-- ------------------------------------------------------------
-- Tickets
-- ------------------------------------------------------------
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES

('0c000000-0000-4000-8011-500000000001', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8011-200000000001', '0c000000-0000-4000-8011-400000000001',
 'LRN-301: Add a public certificate verification endpoint',
 'Let anyone with a certificate code check that it is genuine, without logging in and without exposing the learner''s personal data.',
 'Employers and secondary schools receive printed Learnloop certificates and today have to email support to confirm them, which takes days. Some forged certificates have been reported.',
 'Build a NestJS module with GET /v1/certificates/{code}/verify. Certificates live in a repository interface (in-memory or PostgreSQL) with code, learner first and last name, course title, issued_at and revoked_at. Codes are 10 characters of Crockford base32, the last one a check character.',
 E'1. Normalise the code (uppercase, strip spaces and dashes, map O to 0 and I or L to 1) and validate its check character before any lookup.\n2. Return 400 for a malformed code or bad check character, 404 for an unknown code.\n3. Return {status: VALID | REVOKED, course_title, issued_on, holder: "Awa D."}: first name and last initial only.\n4. Apply a per-IP limit of 30 requests per minute, returning 429.',
 120, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 10),

('0c000000-0000-4000-8011-500000000002', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8011-200000000001', '0c000000-0000-4000-8011-400000000001',
 'LRN-304: Compute course progress from lesson completion events',
 'Calculate a learner''s course progress from lesson completion events, weighted by lesson length, and make repeated events harmless.',
 'Teachers see progress jump above 100% or drop when a course is edited, because progress is a counter incremented on every completion event, and offline phones send the same event more than once.',
 'Build a NestJS service with POST /v1/learners/{learnerId}/completions taking {lesson_id, completed_at, device_id} and GET /v1/learners/{learnerId}/courses/{courseId}/progress. Course structure (lessons with duration_s) comes from a CourseCatalog interface you stub.',
 E'1. Store completions keyed by (learner_id, lesson_id); a repeated completion is accepted and changes nothing.\n2. Progress = completed lesson seconds / total lesson seconds in the current course version, as a whole percentage.\n3. Completions for lessons no longer in the course are kept but not counted.\n4. Return {percent, completed_lessons, total_lessons, last_activity_at}.',
 150, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 20),

('0c000000-0000-4000-8011-500000000003', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8011-200000000002', '0c000000-0000-4000-8011-400000000002',
 'LRN-307: Choose the starting video rendition from a bandwidth sample',
 'Return a video manifest that tells the app which rendition to start with, based on measured throughput and the learner''s data-saver setting.',
 'Videos start at 480p for everyone, so learners on 2G wait 20 seconds before playback and spend their data bundle on quality they cannot use.',
 'Build a Ktor endpoint GET /v1/lessons/{lessonId}/video-manifest?throughput_kbps=&data_saver=. Renditions per lesson come from a RenditionCatalog interface (stub it): 144p at 110 kbps, 240p at 240 kbps, 360p at 480 kbps, 480p at 850 kbps.',
 E'1. Start with the highest rendition whose bitrate is at most 70% of throughput_kbps; fall back to the lowest when nothing fits or throughput is missing.\n2. With data_saver=true, never start above 240p.\n3. Return all renditions sorted by bitrate, the chosen start rendition and an estimated size in MB for the whole lesson at each rendition.\n4. Reject negative throughput with 400.',
 120, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 30),

('0c000000-0000-4000-8011-500000000004', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8011-200000000002', '0c000000-0000-4000-8011-400000000002',
 'LRN-312: Build the sync changes feed with per-device cursors',
 'Serve course and progress changes to each device as a paged feed with an opaque cursor, so every change arrives exactly once even when pages are interrupted.',
 'Phones that sync over a 2G connection lose the connection mid-sync. Learners then miss lessons that a teacher published, or the app downloads everything again and uses up their data.',
 'Build a Ktor endpoint GET /v1/sync/changes?cursor=&limit= backed by a change_log table (seq BIGSERIAL, entity_type, entity_id, op UPSERT or DELETE, payload JSON, created_at). Use PostgreSQL via Testcontainers or an embedded database. A device id comes from a header.',
 E'1. Paginate by seq, never by timestamp; the cursor encodes the last seq returned and is opaque to the client (base64 is fine).\n2. Default limit 200, maximum 500; return has_more and next_cursor.\n3. Deletes are delivered as tombstones so the device can remove local rows.\n4. Store the last acknowledged cursor per device when the client calls POST /v1/sync/ack.\n5. Requesting the same cursor twice returns the same page.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 40),

('0c000000-0000-4000-8011-500000000005', 'c0000000-0000-0000-0000-000000000004', '0c000000-0000-4000-8011-200000000002', '0c000000-0000-4000-8011-400000000002',
 'LRN-315: Fix quiz attempts landing on the wrong learner from shared devices',
 'Make quiz attempt uploads from shared phones safe: each attempt belongs to the learner who took it, duplicates are ignored, and late uploads are accepted.',
 'On shared family phones, siblings switch profiles. Attempts taken offline are sometimes uploaded after the profile has switched and are credited to the wrong child, and retried uploads create duplicate attempts that skew quiz averages.',
 'Build a Ktor endpoint POST /v1/sync/attempts accepting a batch of {attempt_id (client UUID), learner_id, profile_session_id, quiz_id, answers, started_at, submitted_at}. A DeviceProfiles interface (stub it) says which learner profiles exist on the device and which session ids belong to which learner.',
 E'1. Attribute an attempt to the learner_id recorded with it on the device, and reject it (per item, not the whole batch) when profile_session_id does not belong to that learner.\n2. Attempts are immutable: the same attempt_id uploaded again returns ALREADY_RECORDED; the same attempt_id with different answers returns CONFLICT.\n3. Accept attempts submitted up to 30 days ago, and order them by submitted_at, not upload time.\n4. Return a per-item result list so the app knows which local rows to clear.',
 210, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 50),

('0c000000-0000-4000-8011-500000000006', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8011-200000000001', '0c000000-0000-4000-8011-400000000001',
 'LRN-318: Enforce timed exam windows on the server',
 'Move the exam clock to the server so a learner cannot extend a timed exam by changing the phone''s clock or reconnecting.',
 'Teachers found learners submitting 45-minute exams after 90 minutes by setting the phone clock back. The national mock exam week starts soon and schools want results they can trust.',
 'Build NestJS endpoints POST /v1/exams/{examId}/start, PUT /v1/exam-sessions/{sessionId}/answers and POST /v1/exam-sessions/{sessionId}/submit. Exam definitions come from a stub. Store sessions in Redis or PostgreSQL behind an interface, with an injectable clock.',
 E'1. start creates one session per (learner, exam) with server started_at and deadline = started_at + duration; calling start again returns the same session and deadline.\n2. Answers saved after the deadline are rejected with 409; a submit up to 120 seconds after the deadline is accepted as LATE_GRACE to allow for slow networks, after that it is rejected.\n3. Ignore any client-supplied timestamps for timing decisions, but store them for review.\n4. Return remaining_seconds on every response so the app can show the server clock.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 60),

('0c000000-0000-4000-8011-500000000007', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8011-200000000003', '0c000000-0000-4000-8011-400000000003',
 'LRN-321: Select learners for SMS nudges with caps and quiet hours',
 'Build the daily job that picks which learners and guardians receive an SMS lesson nudge, respecting frequency caps, quiet hours and shared family numbers.',
 'Nudges bring inactive learners back, but SMS costs money and parents complain when one phone receives three messages a day for three children, or a message at 23:00.',
 'Build a Python job that reads learners from a CSV or SQLite fixture (learner_id, guardian_phone, timezone, last_active_at, course_id, next_lesson_title, opted_out) and nudge history, and writes a send list. The SMS aggregator is not called; output the list.',
 E'1. Nudge learners inactive for 3 to 21 days who have not opted out.\n2. At most 2 nudges per learner per 7 days, and at most 1 SMS per guardian phone per day: combine siblings into one message naming each child''s next lesson.\n3. Schedule sends between 07:00 and 20:00 in the learner''s timezone; anything else moves to the next window.\n4. Keep each message within 160 GSM-7 characters, truncating lesson titles if needed.',
 210, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 70),

('0c000000-0000-4000-8011-500000000008', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8011-200000000001', '0c000000-0000-4000-8011-400000000001',
 'LRN-324: Serve a class summary for the teacher dashboard from a read model',
 'Add a class summary endpoint that returns every learner''s progress and an at-risk flag in one fast call, from a read model updated by events.',
 'The teacher dashboard computes progress for every learner on page load, which takes 6 seconds for a 60-learner class on school Wi-Fi and times out on mobile data.',
 'Build a NestJS endpoint GET /v1/classes/{classId}/summary and an event handler that updates a class_learner_summary table from completion and attempt events (emit them from a test helper). Use PostgreSQL or an in-memory repository behind an interface.',
 E'1. Return per learner: display name, progress percent, average quiz score, last_active_at and at_risk.\n2. at_risk is true when a learner has been inactive for 7 days or their last three quiz scores average below 40%.\n3. Only a teacher assigned to the class may read it; others get 403.\n4. The handler is idempotent per event id, and the response for 60 learners stays under 50 KB.',
 270, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 80),

('0c000000-0000-4000-8011-500000000009', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8011-200000000003', '0c000000-0000-4000-8011-400000000003',
 'LRN-330: Detect answer sharing in timed exams',
 'Score pairs of learners in the same exam for answer sharing and give teachers a ranked review queue with the evidence for each pair.',
 'During mock exams, groups of learners share answers over messaging apps. Teachers want to find it, but an automatic fail would punish learners who simply studied together, so the output must be evidence for a human.',
 'Build a Python job (pandas or polars) that reads exam answers from a fixture (session_id, learner_id, class_id, question_id, answer, answered_at, device_id) and writes a review queue as JSON. A FastAPI endpoint to fetch the queue for a class is optional.',
 E'1. For each pair in the same exam, compute: shared wrong answers (weighted much more than shared right answers), how often their answers to the same question were saved within 30 seconds of each other, and whether they used the same device.\n2. Compare against a baseline: how likely the shared wrong answers are given how popular each wrong option was.\n3. Output pairs above a documented threshold with their score and evidence; never mark a learner as cheating.\n4. Handle 400 learners in one exam in under a minute on a laptop.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 90),

('0c000000-0000-4000-8011-500000000010', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8011-200000000002', '0c000000-0000-4000-8011-400000000002',
 'LRN-333: Serve resumable, verifiable course pack downloads',
 'Let the app download large course packs in chunks it can verify and resume, and never mix chunks from two versions of a pack.',
 'Course packs are 40 to 200 MB. On a connection that drops every few minutes, a download that restarts from zero never finishes, and learners burn their data trying.',
 'Build Ktor endpoints GET /v1/packs/{courseId}/manifest and GET /v1/packs/{courseId}/{version}/content supporting HTTP Range. Packs are files in local storage behind a PackStore interface (S3-compatible in production). Build the manifest when a pack is published.',
 E'1. The manifest lists version, total size and a SHA-256 per 1 MiB chunk; the app can verify each chunk independently.\n2. The content endpoint supports single Range requests with 206 responses, ETag equal to the version, and 416 for invalid ranges.\n3. A request with If-Range for an older version returns the full new version with 200, so the client restarts instead of mixing versions.\n4. Old pack versions stay downloadable for 72 hours after a new one is published.\n5. Stream from storage; never load a whole pack into memory.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 100),

('0c000000-0000-4000-8011-500000000011', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8011-200000000001', '0c000000-0000-4000-8011-400000000001',
 'LRN-336: Sign certificates with rotating keys for offline verification',
 'Issue certificates with an Ed25519 signature and a key id so a school can verify a certificate QR code offline, and support key rotation.',
 'Many secondary schools that receive Learnloop certificates have no reliable internet. They need to scan a QR code and know it is genuine without calling our API.',
 'Build a NestJS module that issues certificates as a compact signed payload (course, holder initials, issued date, certificate code, kid) and a verification library function that works with only a cached public key set. Keys come from a KeyStore interface; generate test keys in tests.',
 E'1. Sign a canonical encoding of the payload with Ed25519, include kid, and render the result as a QR-friendly string under 300 characters.\n2. Expose GET /v1/certificates/keys returning active and retired public keys with valid_from and valid_until.\n3. Rotation: new certificates use the newest key, certificates signed by a retired key still verify, and a key marked compromised fails verification.\n4. Verification rejects a tampered payload, an unknown kid and a signature from the wrong key.',
 360, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 110),

('0c000000-0000-4000-8011-500000000012', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8011-200000000003', '0c000000-0000-4000-8011-400000000001',
 'LRN-340: Handle USSD lesson sessions with resumable state',
 'Build the USSD handler that lets a learner on a feature phone take a five-minute lesson and quiz, and resume where they left off when the session drops.',
 'Families without smartphones use USSD, but telecom sessions time out after about 180 seconds and drop on weak signal. Learners lose their place and have to start the lesson again.',
 'Build a NestJS endpoint POST /v1/ussd/callback receiving {session_id, msisdn, service_code, text} where text is the full input history joined by *, as the gateway sends it. Keep session state in Redis or an in-memory store behind an interface; lessons come from a stub.',
 E'1. Model the menu as a state machine: language choice (French or Wolof), lesson list, lesson screens, quiz questions, result.\n2. Every screen fits in 182 characters, with paging for longer lesson text; prefix replies with CON or END as the gateway expects.\n3. Recompute state from text and stored progress so a replayed callback for the same session and text returns the same screen.\n4. When a new session starts within 30 minutes of a dropped one for the same msisdn and lesson, offer to resume at the last screen.\n5. Store quiz answers per learner profile linked to the msisdn, never the raw msisdn in logs.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 120);

-- Acceptance criteria
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000001', 'Tests cover a valid code, a revoked code, an unknown code and a code with a wrong check character.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000001', 'Normalisation is tested: lowercase input, dashes and the letters O, I and L.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000001', 'The response never includes the full last name or any learner id.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8011-500000000002', 'Sending the same completion three times leaves progress unchanged after the first.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000002', 'A test removes a lesson from the course and progress is recalculated without exceeding 100%.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000002', 'Progress is weighted by lesson duration, shown by a test with lessons of different lengths.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8011-500000000003', 'Tests cover throughput of 0 or missing, a 2G sample (about 150 kbps) and a fast sample.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000003', 'Data-saver mode never starts above 240p.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000003', 'Size estimates are computed from bitrate and lesson duration and are included for every rendition.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8011-500000000004', 'A test inserts 1,000 changes with the same created_at and pages through all of them with no gaps or repeats.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000004', 'Deletes appear as tombstones in the feed.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000004', 'Repeating a request with the same cursor returns an identical page.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000004', 'The acknowledged cursor is stored per device.', 'MANUAL', 4),

(gen_random_uuid(), '0c000000-0000-4000-8011-500000000005', 'A test uploads two siblings'' attempts from one device in one batch and each lands on the right learner.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000005', 'A retried upload returns ALREADY_RECORDED and creates no new row; changed answers return CONFLICT.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000005', 'One bad item in a batch does not reject the others.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8011-500000000006', 'Calling start twice returns the same deadline.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000006', 'Tests with the injected clock cover saving before the deadline, submitting inside the 120 s grace and submitting after it.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000006', 'A client timestamp far in the past does not change the outcome of any timing check.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8011-500000000007', 'Three siblings sharing one guardian phone produce one combined SMS per day.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000007', 'No send is scheduled outside 07:00 to 20:00 local time, tested across two timezones.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000007', 'Opted-out learners and learners at their weekly cap are excluded, and every message is 160 characters or fewer.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8011-500000000008', 'The endpoint reads only the read model; no progress is computed on request.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000008', 'A teacher from another class receives 403.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000008', 'Replaying the same event does not change the summary, and the at-risk rules are covered by tests.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8011-500000000009', 'A fixture with one sharing pair and one pair that studied together (same right answers, different wrong answers) ranks the sharing pair higher and does not flag the other.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000009', 'Shared wrong answers on a popular wrong option count less than on a rare one.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000009', 'Each queue entry lists its evidence, and no output field labels a learner as a cheater.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8011-500000000010', 'Tests cover a full download, a resumed range, an invalid range (416) and an If-Range for an old version.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000010', 'Chunk hashes in the manifest match the served bytes in a test.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000010', 'The content endpoint streams; a test or code review shows no full-file buffering.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8011-500000000011', 'Tests verify a fresh certificate, one signed by a retired key, and reject one signed by a compromised key.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000011', 'A tampered payload and an unknown kid both fail verification.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000011', 'The encoded certificate string is under 300 characters.', 'MANUAL', 3),

(gen_random_uuid(), '0c000000-0000-4000-8011-500000000012', 'Tests walk a full lesson and quiz in French and in Wolof using gateway-style text histories.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000012', 'No screen exceeds 182 characters, checked by a test over all screens.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000012', 'A dropped session followed by a new one within 30 minutes offers to resume at the last screen.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000012', 'Replaying the same callback returns the same screen and records answers once.', 'MANUAL', 4);

-- Engineering notes
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000001', 'Verification pages get scraped. Keep the response tiny and never return anything that helps someone enumerate learners.', 'Security Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000002', 'Teachers reorder and trim lessons mid-term. Progress has to follow the current course, but we must not throw away the completions.', 'Product Manager', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000003', 'The 70% headroom is deliberate: measured throughput on shared cell towers is optimistic.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000004', 'Timestamps are not unique. Bulk publishing a course writes hundreds of rows in the same millisecond. Use the sequence.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000004', 'Keep the payload compact. A page of 200 changes should be well under 50 KB compressed.', 'SRE', 2),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000005', 'Phone clocks on shared devices are often wrong by days. Use submitted_at only for ordering one learner''s attempts, never for deciding ownership.', 'Senior Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000006', 'The grace period exists because the submit request can take a minute on 2G. Record which submissions used it so teachers can see them.', 'Product Manager', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000007', 'Wolof and French names often contain characters outside GSM-7. Count characters with the encoding the message will actually use.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000008', 'Teachers open the dashboard on phones at the start of class. Measure the payload size, not just latency.', 'Product Manager', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000009', 'Studying together is encouraged. Shared correct answers are expected; it is identical rare wrong answers that tell the story.', 'Head of Learning', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000009', 'Exam answers are sensitive data about minors. Keep fixtures synthetic and the output limited to the class teacher.', 'Security Engineer', 2),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000010', 'Most failed downloads in the field are on 5 to 15 MB boundaries when the phone hands over between towers. Chunks of 1 MiB lose at most a few seconds.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000011', 'Use a well-known library for Ed25519; do not implement the curve. The interesting part is canonical encoding and rotation.', 'Security Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000012', 'The gateway resends the same callback when our reply is slow. The handler must be a pure function of session state and text.', 'Senior Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000012', 'Wolof copy will come from the curriculum team. Keep strings in a translation file from the start.', 'Product Manager', 2);

-- Completion requirements
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000001', 'PULL_REQUEST', 'Open a pull request with the module, code validation and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000001', 'TESTS_PASSING', 'npm test passes.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000002', 'PULL_REQUEST', 'Open a pull request with the endpoints and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000002', 'TESTS_PASSING', 'npm test passes.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000003', 'PULL_REQUEST', 'Open a pull request with the manifest endpoint and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000003', 'TESTS_PASSING', 'The Gradle test task passes.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000004', 'PULL_REQUEST', 'Open a pull request with the changes feed, ack endpoint and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000004', 'TESTS_PASSING', 'Integration tests against PostgreSQL pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000004', 'DOCUMENTATION', 'Document the cursor contract the Android app relies on.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000005', 'PULL_REQUEST', 'Open a pull request with the upload endpoint and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000005', 'TESTS_PASSING', 'The Gradle test task passes.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000006', 'PULL_REQUEST', 'Open a pull request with the exam session endpoints and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000006', 'TESTS_PASSING', 'npm test passes.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000007', 'PULL_REQUEST', 'Open a pull request with the selection job, fixtures and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000007', 'TESTS_PASSING', 'pytest passes.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000008', 'PULL_REQUEST', 'Open a pull request with the read model, handler, endpoint and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000008', 'TESTS_PASSING', 'npm test passes.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000009', 'PULL_REQUEST', 'Open a pull request with the scoring job, fixtures and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000009', 'ARCHITECTURE_REVIEW', 'Explain the scoring model, the baseline and why the threshold avoids flagging study groups.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000010', 'PULL_REQUEST', 'Open a pull request with the manifest builder, content endpoint and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000010', 'TESTS_PASSING', 'The Gradle test task passes.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000011', 'PULL_REQUEST', 'Open a pull request with issuing, the key endpoint, the verifier and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000011', 'ARCHITECTURE_REVIEW', 'Describe the rotation and compromise procedure in the PR description.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000012', 'PULL_REQUEST', 'Open a pull request with the USSD handler, state machine and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000012', 'TESTS_PASSING', 'npm test passes.'),
(gen_random_uuid(), '0c000000-0000-4000-8011-500000000012', 'DOCUMENTATION', 'Include a diagram of the menu states in the README.');

-- ------------------------------------------------------------
-- Incidents
-- ------------------------------------------------------------
INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication
) VALUES (
    '0c000000-0000-4000-8011-600000000001',
    '0c000000-0000-4000-8011-000000000001',
    '0c000000-0000-4000-8011-300000000001',
    'Learners missing lessons after a course was bulk-published',
    'DATA_INCONSISTENCY',
    'SEV_2',
    'Teachers at 14 schools report that learners cannot see most of the lessons in the newly published "Mathématiques 5e" course, while the web view shows all of them. Affected phones report "Sync complete". Uninstalling and reinstalling the app sometimes shows a different subset of lessons.',
    'About 3,100 learners were missing between 40 and 90% of the course for two days at the start of term. Teachers ran lessons from the board instead of the app, and some learners used extra data trying to resync.',
    'Sync Service v2.7.0 replaced the seq-based cursor with an updated_at timestamp cursor and a query of the form WHERE updated_at > cursor ORDER BY updated_at LIMIT 200. The bulk publish wrote 1,240 change rows with the same updated_at. A device received the first 200 of them, got a cursor equal to that timestamp, and the next request with > returned nothing, so the app marked sync complete. Every page boundary inside a group of rows that share a timestamp silently drops the rest of the group.',
    'Roll back Sync Service to v2.6.4 (seq cursor). Reset the cursors of devices that synced since the v2.7.0 deploy to their last cursor before the publish, so they fetch the missing changes on next sync. Then make cursors depend on a unique, monotonic sequence and add a test for many rows sharing one timestamp.',
    '0c000000-0000-4000-8011-500000000004',
    'Spotting a pagination bug from query shape and data distribution, separating a server bug from a coincident client release, and planning a recovery that repairs devices that already believe they are in sync.',
    'PUBLISHED'
);

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8011-600000000001', 'DEPLOYMENT_HISTORY', 'Deploys in the last 3 days',
E'Mon 10:12  sync-service    v2.7.0  "Use updated_at cursor instead of seq to simplify replica reads"\nMon 16:40  android-app     4.2.0   staged rollout 20% -> 50%  "New quiz review screen"\nTue 07:58  content-admin   bulk publish course math-5e (1,240 changes) by curriculum team\nTue 09:30  learnloop-api   v5.18.1  "Fix French plural in teacher dashboard"', 1),
('0c000000-0000-4000-8011-600000000001', 'DATABASE_INFO', 'change_log rows for course math-5e and the sync query',
E'SELECT updated_at, count(*) FROM change_log WHERE course_id = ''math-5e'' GROUP BY 1 ORDER BY 1;\n        updated_at          | count\n----------------------------+-------\n 2026-10-20 07:58:14.331+00 |  1240\n\nsync query (pg_stat_statements, v2.7.0):\nSELECT seq, entity_type, entity_id, op, payload, updated_at FROM change_log\n WHERE course_id = ANY($1) AND updated_at > $2 ORDER BY updated_at LIMIT 200', 2),
('0c000000-0000-4000-8011-600000000001', 'LOGS', 'sync-service request log for one affected device',
E'07:59:40 device=dv_8f21 GET /v1/sync/changes cursor=2026-10-20T07:12:03.004Z rows=200 has_more=true next_cursor=2026-10-20T07:58:14.331Z\n07:59:52 device=dv_8f21 GET /v1/sync/changes cursor=2026-10-20T07:58:14.331Z rows=0 has_more=false next_cursor=2026-10-20T07:58:14.331Z\n07:59:52 device=dv_8f21 POST /v1/sync/ack cursor=2026-10-20T07:58:14.331Z status=200\n08:03:17 device=dv_8f21 app_version=4.1.3 POST /v1/sync/attempts items=3 status=200', 3),
('0c000000-0000-4000-8011-600000000001', 'METRICS', 'Sync service overview',
E'                         Mon (before)   Tue    Wed\nsync requests / min           1,820   2,950  3,410\nrows per sync session (p50)      38      200    0\nerror rate (5xx)              0.2%    0.2%   0.3%\np95 latency                  410ms   430ms  450ms\nandroid 4.2.0 crash-free      99.4%   99.3%  99.4%', 4);

INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication
) VALUES (
    '0c000000-0000-4000-8011-600000000002',
    '0c000000-0000-4000-8011-000000000001',
    '0c000000-0000-4000-8011-300000000001',
    'Exam saves failing at the start of the national mock exam',
    'RESOURCE_EXHAUSTION',
    'SEV_1',
    'At 09:00 the national mock exam opened for about 38,000 learners. By 09:04 most exam answer saves return 503 after a 10-second wait, learners see "Could not save your answer", and some exam start requests also fail. API pods have normal CPU and memory.',
    'Learners lost minutes of exam time and many stopped trying. Teachers in about 400 schools had to decide whether to rerun the exam. Trust in the exam feature dropped just before term assessments.',
    'The exam_integrity_audit_v2 flag, enabled the evening before, made every answer autosave (every 5 seconds per learner) write an integrity event and update a per-session audit row inside the same transaction as the answer save. The audit row update takes a row lock, and with several autosaves per session in flight the transactions queue on that lock while holding pool connections. Each API pod has 20 connections; the pool is exhausted and every request waiting for a connection times out at 10 seconds, including exam starts.',
    'Turn off exam_integrity_audit_v2 to return autosaves to a single insert; the pool recovers within a minute. Extend the deadline server-side for learners whose sessions were active between 09:00 and 09:20 by the time lost. Later, move integrity events out of the request transaction (append to a queue or table without the session-row update) and load test exam traffic before enabling exam flags.',
    NULL,
    'Linking a feature flag change to connection pool exhaustion, reading lock waits as the cause rather than CPU or traffic volume, and choosing a mitigation that is also fair to learners.',
    'PUBLISHED'
);

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8011-600000000002', 'METRICS', 'Learnloop API during exam start',
E'time   rps    5xx    db_pool_active  db_pool_waiting  pod_cpu  autosave_p95\n08:55    420   0.1%   6 / 20          0                22%      35 ms\n09:00  6,900   0.4%  20 / 20          41               31%      1.9 s\n09:02  8,100  23.0%  20 / 20         180               28%      10.0 s (timeout)\n09:04  8,300  61.0%  20 / 20         212               26%      10.0 s (timeout)\n(per pod, 24 pods)', 1),
('0c000000-0000-4000-8011-600000000002', 'LOGS', 'learnloop-api errors',
E'09:02:11.402 ERROR ExamAnswersController PUT /v1/exam-sessions/es_7741/answers - TimeoutError: timeout exceeded when trying to connect (pool acquire 10000ms)\n09:02:11.588 ERROR ExamsController POST /v1/exams/mock-nat-3e/start - TimeoutError: timeout exceeded when trying to connect (pool acquire 10000ms)\n09:02:12.003 WARN  pg: process 48812 still waiting for ShareLock on transaction 99120331 after 1000.112 ms\n        DETAIL: UPDATE exam_session_audit SET event_count = event_count + 1, last_event_at = now() WHERE session_id = $1\n09:02:12.950 WARN  sms: nudge batch delayed, aggregator responded 429', 2),
('0c000000-0000-4000-8011-600000000002', 'DEPLOYMENT_HISTORY', 'Deploys and flag changes',
E'Yesterday 18:20  flag exam_integrity_audit_v2: OFF -> ON (all schools)  "Record integrity event on every autosave"\nYesterday 14:05  learnloop-api v5.19.0  "Exam start returns remaining_seconds"\nToday 06:30      insights-jobs nightly nudges sent (12,400 SMS)', 3),
('0c000000-0000-4000-8011-600000000002', 'PROVIDER_STATUS', 'External providers',
E'SMS aggregator: DEGRADED 08:50-09:30. Throttling bulk sends with 429.\nCDN: OPERATIONAL. Video and pack delivery normal.\nManaged PostgreSQL: OPERATIONAL. Primary CPU 41%, no failover.', 4);

-- ------------------------------------------------------------
-- Architecture decision
-- ------------------------------------------------------------
INSERT INTO decision_scenarios (
    id, company_id, title, category, business_context, engineering_context, problem,
    current_architecture, constraints, available_evidence, decision_options,
    affected_systems, relevant_competencies, difficulty, industry, publication
) VALUES (
    '0c000000-0000-4000-8011-700000000001',
    '0c000000-0000-4000-8011-000000000001',
    'How offline progress from shared devices should be merged on the server',
    'TRADE_OFF',
    'Learnloop is signing a contract with a group of 300 schools where most learners share family phones and sync only a few times a week. Schools will use Learnloop progress and quiz scores in term reports, so a mark that changes unexpectedly, or work that disappears, is a serious problem.',
    'Today the Android app keeps a local SQLite record per learner profile and uploads whole progress records. The Sync Service stores them with last-write-wins by the device''s updated_at. A learner can use two devices (a family phone and a school tablet), and phone clocks are frequently wrong by hours or days.',
    'Choose the merge model for learner progress and quiz results arriving from several offline devices: keep last-write-wins and fix clocks, switch to an append-only event log merged on the server, adopt CRDT-style records, or make the server authoritative with per-learner checkout.',
    'Android app (SQLite per profile) → Sync Service (Kotlin) → PostgreSQL progress table (one row per learner per course, last-write-wins on device updated_at). Teacher dashboard reads the progress table.',
    'Uploads must stay idempotent and small on 2G. Teachers must be able to see why a mark changed. Sync Service is owned by a team of four. Existing app versions 4.0 and later must keep working for at least one school term. No learner work may be lost.',
    E'Last term: 2.4% of learners had progress go backwards after a sync; 71% of those had a device clock more than 1 hour off.\n18% of learners synced from more than one device.\nMedian upload today: 3.1 KB; an event-based upload of the same work in a prototype: 4.4 KB.\nQuiz attempts are already immutable with client UUIDs since LRN-315.\nTeacher support tickets about "lost progress": 210 last term.',
    '[{"id":"lww-fix-clocks","label":"Keep last-write-wins, correct clocks","summary":"Estimate device clock offset at each sync and adjust timestamps; smallest change, still loses concurrent edits."},{"id":"event-log","label":"Append-only events merged on the server","summary":"Devices upload completion and attempt events; the server derives progress, so nothing is overwritten and every change is explainable."},{"id":"crdt","label":"CRDT records per learner","summary":"Use grow-only and max-register types so devices and server merge without coordination; strong convergence, harder to explain and migrate."},{"id":"checkout","label":"Server-authoritative checkout","summary":"A learner checks out a course on one device at a time; simple merge, but blocks study when a device is offline with the checkout."}]',
    'Android app, Sync Service, Progress store, Teacher dashboard, Insights jobs',
    'SYSTEM_DESIGN,TRADE_OFF_REASONING,DATA_MODELING,RELIABILITY',
    'SENIOR',
    'EDUCATION',
    'PUBLISHED'
);
