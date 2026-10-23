-- ============================================================
-- V48: Labelstack (Artificial Intelligence) — fictional company content
-- ML data platform: dataset versioning, human labelling workflows, feature store,
-- training-pipeline orchestration, lineage and drift detection. Ticket prefix LBS.
-- ============================================================

-- ------------------------------------------------------------
-- Company
-- ------------------------------------------------------------
INSERT INTO companies (
    id, name, industry, description, mission, engineering_culture, technical_philosophy,
    tagline, brand_color, headquarters, founded_year, employee_count, stage, customers,
    tech_stack, company_values, publication
) VALUES (
    '0c000000-0000-4000-8006-000000000001',
    'Labelstack',
    'Artificial Intelligence',
    'Labelstack is an ML data platform that versions datasets, runs human labelling workflows with a distributed annotator workforce, and serves features for training and online inference.',
    'Make the data behind every model traceable, well-labelled and fresh, so teams can trust what their models learned and why.',
    'We treat data like code: every dataset has a version, every label has an author and a score, and every pipeline run can be replayed. Labelling engineers spend a day each quarter annotating alongside our contractors, because the queue only works if it respects the people working it. Incidents end with a written postmortem and a ticket, never with blame.',
    'Reproducibility first: a training set that cannot be rebuilt byte for byte is a bug. Prefer content-addressed, append-only data and derive everything else from it. Measure label quality statistically instead of trusting any single annotator. Design for flaky mobile networks, because most of our annotators work on phones.',
    'Versioned data, trusted labels, features you can replay.',
    '#6D28D9',
    'Kigali, Rwanda',
    2019,
    '51-200',
    'Series A',
    'Machine-learning teams at product companies and research labs that need labelled datasets, a feature store and auditable training data.',
    'Python 3.12, FastAPI, Go, Kotlin, Ktor, PostgreSQL, Redis, Kafka, S3-compatible object storage, Kubernetes',
    E'Every label has an owner\nIf it cannot be replayed, it is not done\nRespect the annotator''s time',
    'PUBLISHED'
);

-- ------------------------------------------------------------
-- Products
-- ------------------------------------------------------------
INSERT INTO products (id, company_id, name, description, business_purpose, target_users, technical_context, architecture_overview) VALUES
('0c000000-0000-4000-8006-300000000001', '0c000000-0000-4000-8006-000000000001',
 'Labelstack Annotate',
 'Human labelling workflows: task queues, consensus and quality scoring, and the annotator mobile app.',
 'Turn raw images, text and audio into labelled training data with measurable quality. Customers pay per accepted label, so duplicate work and bad consensus cost money directly.',
 'Customer ML teams who define labelling projects, and about 3,000 remote contract annotators across Rwanda, Kenya, Uganda, Ghana and Nigeria who label on Android phones.',
 'A Go task-queue service leases tasks to annotators and computes consensus. A Kotlin/Ktor backend serves the annotator mobile app, which works offline and uploads batches when it reconnects. PostgreSQL is the source of truth for tasks and labels; Redis holds short-lived lease state.',
 'Mobile app → API gateway → Annotator backend (Ktor) → Task queue service (Go) → PostgreSQL. Consensus scorer workers consume submitted labels from Kafka. Raw assets live in S3-compatible object storage and are fetched through signed URLs.'),
('0c000000-0000-4000-8006-300000000002', '0c000000-0000-4000-8006-000000000001',
 'Labelstack Data Platform',
 'Dataset versioning, feature store, training-pipeline orchestration, lineage and drift detection.',
 'Let customers rebuild any training set exactly, serve the same features online that the model saw in training, and notice when live data drifts away from the training distribution.',
 'ML engineers and data scientists at customer companies, plus their on-call engineers when a model degrades in production.',
 'Python 3.12 services built on FastAPI. Dataset versions are manifests of content-addressed files. The offline feature store is Parquet on object storage; the online store is Redis keyed by entity. Pipelines emit lineage events to Kafka.',
 'Pipeline runner (Python) → dataset manifests on object storage → offline feature store → materialiser → online feature store (Redis) → feature-serving API (FastAPI). Lineage events flow through Kafka into a PostgreSQL lineage graph. A scheduled drift job compares live feature samples with training baselines.');

-- ------------------------------------------------------------
-- Repositories
-- ------------------------------------------------------------
INSERT INTO repositories (id, product_id, name, language, framework) VALUES
('0c000000-0000-4000-8006-400000000001', '0c000000-0000-4000-8006-300000000001', 'labelstack-task-queue', 'Go 1.23', 'net/http + pgx'),
('0c000000-0000-4000-8006-400000000002', '0c000000-0000-4000-8006-300000000001', 'labelstack-annotator-api', 'Kotlin 2.0', 'Ktor'),
('0c000000-0000-4000-8006-400000000003', '0c000000-0000-4000-8006-300000000002', 'labelstack-data-platform', 'Python 3.12', 'FastAPI');

-- ------------------------------------------------------------
-- Teams
-- ------------------------------------------------------------
INSERT INTO teams (id, company_id, name, description, responsibilities, current_initiative) VALUES
('0c000000-0000-4000-8006-100000000001', '0c000000-0000-4000-8006-000000000001',
 'Labelling Workflows',
 'Owns the task queue and everything that decides who labels what and whether a label is trusted.',
 'Task leasing and assignment, consensus and gold-question scoring, project scheduling across customers, label validation.',
 'Trusted consensus at scale'),
('0c000000-0000-4000-8006-100000000002', '0c000000-0000-4000-8006-000000000001',
 'Annotator Experience',
 'Owns the annotator mobile backend and the contractor side of the platform.',
 'Ktor backend for the Android app, offline batch upload, annotator earnings and payouts, low-bandwidth asset delivery.',
 'Offline-first annotation'),
('0c000000-0000-4000-8006-100000000003', '0c000000-0000-4000-8006-000000000001',
 'Data Platform',
 'Owns dataset versioning, the feature store, pipelines, lineage and drift detection.',
 'Dataset manifests, offline and online feature stores, point-in-time joins, lineage graph, drift monitoring.',
 'Training-serving parity');

-- ------------------------------------------------------------
-- Sprints
-- ------------------------------------------------------------
INSERT INTO sprints (id, team_id, title, goal, status, start_date, end_date) VALUES
('0c000000-0000-4000-8006-200000000001', '0c000000-0000-4000-8006-100000000001',
 'Consensus Quality Sprint 12',
 'Stop duplicate task assignment and raise the share of items that reach consensus on the first pass from 81% to 90%.',
 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8006-200000000002', '0c000000-0000-4000-8006-100000000002',
 'Offline Annotation Sprint 5',
 'Make batch uploads from phones safe to retry and make annotator earnings exactly match accepted work.',
 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8006-200000000003', '0c000000-0000-4000-8006-100000000003',
 'Feature Store Parity Sprint 9',
 'Guarantee that training sets and online serving read the same feature values for the same point in time.',
 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8006-200000000004', '0c000000-0000-4000-8006-100000000003',
 'Lineage and Drift Sprint 10',
 'Give every model a queryable lineage back to its dataset versions and alert customers within an hour of input drift.',
 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14);

-- ------------------------------------------------------------
-- Initiatives, constraints, history
-- ------------------------------------------------------------
INSERT INTO engineering_initiatives (id, company_id, team_id, title, description, status) VALUES
('0c000000-0000-4000-8006-900000000001', '0c000000-0000-4000-8006-000000000001', '0c000000-0000-4000-8006-100000000001',
 'Trusted consensus at scale',
 'A three-sprint effort to make every accepted label defensible: lease-based assignment so no task is labelled twice by accident, gold questions to measure annotator reliability, and reliability-weighted consensus.',
 'ACTIVE'),
('0c000000-0000-4000-8006-900000000002', '0c000000-0000-4000-8006-000000000001', '0c000000-0000-4000-8006-100000000003',
 'Training-serving parity',
 'Remove the gap between features seen in training and features served online: point-in-time joins, event-time ordering in the online store, and drift alerts against training baselines.',
 'ACTIVE');

INSERT INTO engineering_constraints (company_id, product_id, constraint_text, severity, sort_order) VALUES
('0c000000-0000-4000-8006-000000000001', NULL, 'Dataset versions are immutable. A change to any file produces a new version id; nothing rewrites a published manifest.', 'REQUIRED', 1),
('0c000000-0000-4000-8006-000000000001', '0c000000-0000-4000-8006-300000000001', 'Every endpoint the mobile app calls must be safe to retry. Annotators lose connectivity mid-request every day.', 'REQUIRED', 2),
('0c000000-0000-4000-8006-000000000001', '0c000000-0000-4000-8006-300000000002', 'Feature values are ordered by event time, never by arrival time. Late or replayed data must not overwrite newer values.', 'REQUIRED', 3);

INSERT INTO company_history_events (company_id, title, description, event_date, sort_order) VALUES
('0c000000-0000-4000-8006-000000000001', 'First labelling project', 'Labelstack started as a two-person labelling agency in Kigali running projects from spreadsheets, then built the first Go task queue when one project passed 200,000 images.', '2019', 1),
('0c000000-0000-4000-8006-000000000001', 'The unreproducible model', 'A customer could not rebuild the training set behind a model they had shipped because files had been overwritten in place. This led to content-addressed dataset manifests and the immutability rule.', '2021', 2),
('0c000000-0000-4000-8006-000000000001', 'Feature store launch', 'Labelstack added an offline and online feature store so customers could train and serve from one definition of each feature.', '2024', 3);

-- ------------------------------------------------------------
-- Architecture (Labelstack Annotate)
-- ------------------------------------------------------------
INSERT INTO architecture_components (id, product_id, name, component_type, description, technology, sort_order) VALUES
('0c000000-0000-4000-8006-800000000001', '0c000000-0000-4000-8006-300000000001', 'API Gateway', 'GATEWAY', 'Terminates TLS, authenticates annotator and customer tokens, rate limits per annotator.', 'Envoy', 1),
('0c000000-0000-4000-8006-800000000002', '0c000000-0000-4000-8006-300000000001', 'Annotator Backend', 'SERVICE', 'Serves the Android app: task fetch, offline batch upload, earnings.', 'Kotlin 2.0 / Ktor', 2),
('0c000000-0000-4000-8006-800000000003', '0c000000-0000-4000-8006-300000000001', 'Task Queue Service', 'SERVICE', 'Leases tasks to annotators, accepts submissions, schedules work across projects.', 'Go 1.23', 3),
('0c000000-0000-4000-8006-800000000004', '0c000000-0000-4000-8006-300000000001', 'Consensus Scorer', 'WORKER', 'Combines submissions per item into a consensus label and updates annotator reliability.', 'Go 1.23', 4),
('0c000000-0000-4000-8006-800000000005', '0c000000-0000-4000-8006-300000000001', 'Labelling Database', 'DATABASE', 'Projects, tasks, leases, submissions, consensus results.', 'PostgreSQL 16', 5),
('0c000000-0000-4000-8006-800000000006', '0c000000-0000-4000-8006-300000000001', 'Submission Stream', 'QUEUE', 'Submitted labels, partitioned by project.', 'Apache Kafka', 6),
('0c000000-0000-4000-8006-800000000007', '0c000000-0000-4000-8006-300000000001', 'Asset Store', 'STORAGE', 'Raw images, audio and text shards served through signed URLs.', 'S3-compatible object storage', 7);

INSERT INTO architecture_relationships (from_component_id, to_component_id, relationship_type, label) VALUES
('0c000000-0000-4000-8006-800000000001', '0c000000-0000-4000-8006-800000000002', 'CALLS', 'routes app requests'),
('0c000000-0000-4000-8006-800000000002', '0c000000-0000-4000-8006-800000000003', 'CALLS', 'lease and submit tasks'),
('0c000000-0000-4000-8006-800000000003', '0c000000-0000-4000-8006-800000000005', 'READS_WRITES', 'tasks and leases'),
('0c000000-0000-4000-8006-800000000003', '0c000000-0000-4000-8006-800000000006', 'PUBLISHES', 'label submitted'),
('0c000000-0000-4000-8006-800000000004', '0c000000-0000-4000-8006-800000000006', 'CONSUMES', 'submissions per item'),
('0c000000-0000-4000-8006-800000000004', '0c000000-0000-4000-8006-800000000005', 'READS_WRITES', 'consensus and reliability'),
('0c000000-0000-4000-8006-800000000002', '0c000000-0000-4000-8006-800000000007', 'READS_WRITES', 'signed asset URLs');

-- ------------------------------------------------------------
-- Tickets
-- ------------------------------------------------------------
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
-- 10 BEGINNER
('0c000000-0000-4000-8006-500000000001', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8006-200000000001', '0c000000-0000-4000-8006-400000000001',
 'LBS-101: Validate bounding-box annotations before they are accepted',
 'Reject malformed bounding-box submissions at the task-queue boundary with a clear error per box.',
 'About 2% of image submissions contain boxes with negative coordinates, zero area or labels that are not in the project taxonomy. They pass into consensus, drag agreement down and are paid for. Customers have asked why their exports contain boxes outside the image.',
 'Build a small Go HTTP service with POST /tasks/{taskId}/submissions. Stub the task store with an in-memory map that holds each task''s image width, height and allowed label set. A submission is a JSON list of boxes {label, x, y, width, height} in pixels.',
 E'1. Reject a submission if any box has width or height <= 0, starts outside the image, or extends past the image edge.\n2. Reject labels not in the task''s taxonomy (case-sensitive).\n3. Return 422 with one error object per invalid box: its index, a machine-readable code and a message.\n4. Accept an empty list only when the task allows "no objects present".\n5. Keep validation in a pure function that is unit tested without HTTP.',
 120, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 10),
-- 20 BEGINNER
('0c000000-0000-4000-8006-500000000002', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8006-200000000001', '0c000000-0000-4000-8006-400000000001',
 'LBS-104: Compute majority-vote consensus for classification tasks',
 'Add a consensus function that turns several annotators'' class labels for one item into a final label and an agreement score.',
 'Each classification item is labelled by three to five annotators. Today a project manager eyeballs disagreements in a spreadsheet. Customers want each exported label to carry an agreement score so they can filter low-confidence items before training.',
 'Work in the Go task-queue repo as a standalone package plus a small CLI that reads submissions as JSON lines {item_id, annotator_id, label} from stdin and prints one consensus row per item. No database is needed.',
 E'1. For each item, the consensus label is the most frequent label; agreement = votes for the winner / total votes.\n2. On a tie, mark the item status NEEDS_REVIEW with no label instead of picking arbitrarily.\n3. Ignore a second vote from the same annotator on the same item and count it in a duplicates counter.\n4. Items with fewer than the project minimum of 3 votes are INCOMPLETE.\n5. Output is deterministic: items sorted by id.',
 90, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 20),
-- 30 BEGINNER
('0c000000-0000-4000-8006-500000000003', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8006-200000000004', '0c000000-0000-4000-8006-400000000003',
 'LBS-108: Derive dataset version ids from a content hash of the manifest',
 'Give each dataset version an id computed from its contents, so the same files always produce the same version and any change produces a new one.',
 'Dataset versions are currently numbered v1, v2, v3 per dataset. Two customers uploaded identical data twice and trained on "different" versions that were the same, and one overwrote a file without bumping the number. Content-derived ids remove both mistakes.',
 'Build a Python 3.12 module and a FastAPI endpoint POST /datasets/{name}/versions that accepts a manifest: a list of {path, sha256, size_bytes}. Store versions in SQLite or an in-memory dict. Do not read the actual files; trust the hashes in the manifest.',
 E'1. Canonicalise the manifest: sort entries by path, normalise paths to forward slashes, reject duplicate paths.\n2. Version id = sha256 of the canonical JSON encoding (sorted keys, no whitespace), shown as "dsv_" + the first 16 hex characters.\n3. Re-posting an identical manifest returns 200 with the existing version; a new manifest returns 201.\n4. GET /datasets/{name}/versions/{id} returns the manifest exactly as stored.',
 120, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 30),
-- 40 INTERMEDIATE
('0c000000-0000-4000-8006-500000000004', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8006-200000000001', '0c000000-0000-4000-8006-400000000001',
 'LBS-112: Lease tasks to annotators with heartbeat-based expiry',
 'Replace "assign and forget" with leases that expire when an annotator goes quiet, so abandoned tasks return to the queue and no task is held by two people.',
 'Annotators on mobile data often drop off mid-task. Today such tasks stay assigned forever until an operator releases them by hand, while two annotators sometimes receive the same task under load. Both waste paid time.',
 'Go service backed by PostgreSQL (use a container in tests). Table tasks(id, project_id, status, leased_to, lease_expires_at). Endpoints: POST /leases (annotator asks for next task), POST /leases/{taskId}/heartbeat, POST /leases/{taskId}/submit. Lease TTL is configuration, default 10 minutes.',
 E'1. Lease the next available task with a single statement using SELECT ... FOR UPDATE SKIP LOCKED so concurrent callers never get the same task.\n2. Heartbeat extends the lease by the TTL only if the caller still holds it; otherwise return 409.\n3. A sweeper returns tasks with expired leases to AVAILABLE.\n4. Submitting after the lease expired returns 409 with code LEASE_EXPIRED.\n5. Parse the TTL as a Go duration string ("10m") and refuse to start if it is below 1 minute.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 40),
-- 50 INTERMEDIATE
('0c000000-0000-4000-8006-500000000005', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8006-200000000002', '0c000000-0000-4000-8006-400000000002',
 'LBS-117: Accept offline annotation batches idempotently',
 'Add a batch upload endpoint the Android app can retry safely after losing connectivity, with per-item results.',
 'Annotators label offline and upload when they get signal, often on a connection that drops mid-upload. The app retries, and today a retried batch creates duplicate submissions that are paid twice and counted twice in consensus.',
 'Build a Ktor service with POST /v1/batches. The body carries a client-generated batch_id (UUID) and up to 200 items, each with a client_submission_id, task_id and label payload. Stub the task-queue call behind an interface TaskQueueClient.submit(taskId, payload).',
 E'1. A batch_id seen before returns the stored result of the first attempt, without calling the task queue again.\n2. Each item is processed independently; the response lists ACCEPTED, DUPLICATE or REJECTED (with reason) per client_submission_id.\n3. Two concurrent requests with the same batch_id must not both call the task queue: use a unique constraint or lock, not a check-then-insert.\n4. Batches over 200 items or 5 MB return 413.\n5. Stored batch results expire after 7 days.',
 240, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 50),
-- 60 INTERMEDIATE
('0c000000-0000-4000-8006-500000000006', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8006-200000000001', '0c000000-0000-4000-8006-400000000001',
 'LBS-121: Weight consensus by annotator reliability from gold questions',
 'Score each annotator against hidden gold questions and use those scores to weight their votes in consensus.',
 'Plain majority vote lets three careless annotators outvote one expert. Projects already mix in items with known answers (gold questions); we record the answers but do not use them. Customers asked for consensus that reflects who is actually reliable.',
 'Extend the consensus package from LBS-104 (or write it fresh). Input: submissions plus a gold set {item_id: correct_label}. Keep everything in memory; expose a function and a CLI.',
 E'1. Reliability per annotator = (correct gold answers + 1) / (gold answered + 2), so new annotators start at 0.5.\n2. Gold items are scored but excluded from consensus output.\n3. Weighted consensus picks the label with the highest summed reliability; confidence = winning weight / total weight.\n4. Items with confidence below a configurable threshold (default 0.7) are NEEDS_REVIEW.\n5. Annotators below 0.4 reliability after at least 20 gold answers are reported in a separate list for retraining.',
 300, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 60),
-- 70 INTERMEDIATE
('0c000000-0000-4000-8006-500000000007', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8006-200000000003', '0c000000-0000-4000-8006-400000000003',
 'LBS-125: Build point-in-time correct training sets from the offline feature store',
 'Join feature values to labelled events as they were at each event''s timestamp, so training data never contains information from the future.',
 'A customer''s churn model scored 0.94 AUC offline and 0.71 in production. The training join used the latest feature values, leaking information that did not exist at prediction time. Point-in-time correctness is the core promise of a feature store.',
 'Python 3.12 with pandas or Polars. Inputs: an events table (entity_id, event_time, label) and one or more feature tables (entity_id, feature_time, value). Expose a function build_training_set(events, features, max_age) and a FastAPI endpoint that runs it on uploaded CSV files.',
 E'1. For each event, take the latest feature row with feature_time <= event_time for the same entity.\n2. If that row is older than max_age (per feature), emit null rather than a stale value.\n3. Never use a feature row with feature_time > event_time, even by one second.\n4. Output row count equals input event count, in the original order.\n5. Handle 1 million events and 5 million feature rows in under 30 seconds on a laptop (use an as-of join, not a Python loop).',
 300, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 70),
-- 80 INTERMEDIATE
('0c000000-0000-4000-8006-500000000008', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8006-200000000004', '0c000000-0000-4000-8006-400000000003',
 'LBS-129: Record lineage for pipeline runs and query a model''s upstream graph',
 'Capture which dataset versions, code commit and parameters produced every pipeline output, and answer "what went into this model?" with one API call.',
 'When a model misbehaves, customers ask which data and labels it was trained on. Today an engineer reconstructs this from job logs, which takes hours and is sometimes impossible. Auditors at two customers now require lineage for every production model.',
 'FastAPI service with PostgreSQL or SQLite. POST /lineage/runs records {run_id, step, inputs: [artifact ids], outputs: [artifact ids], code_commit, params}. GET /lineage/artifacts/{id}/upstream returns the graph. Artifacts are opaque ids like dsv_..., feat_..., model_....',
 E'1. Store runs and edges so the upstream query is a recursive query, not repeated round trips.\n2. Upstream returns every ancestor artifact and the run that produced it, with depth.\n3. Detect and reject a run whose outputs include one of its own ancestors (a cycle).\n4. Recording the same run_id twice with identical content is a no-op; with different content it returns 409.\n5. A 6-level graph with 500 nodes returns in under 200 ms.',
 270, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 80),
-- 90 ADVANCED
('0c000000-0000-4000-8006-500000000009', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8006-200000000004', '0c000000-0000-4000-8006-400000000003',
 'LBS-133: Detect feature drift against training baselines with PSI',
 'Add a scheduled job that compares live feature samples with the training baseline using the population stability index and raises alerts on drift.',
 'Models degrade silently when input data changes: a new app version, a new region, a broken upstream field. Customers learn about it from their own users days later. We want to alert within an hour of drift starting.',
 'Python job plus FastAPI endpoints. Baselines are stored per (model, feature) when a model is registered: decile bin edges from training data and the share of rows in each bin. Live samples arrive as batches of feature values. Stub the alert sink as an interface that records calls.',
 E'1. Compute bin edges from training quantiles once; live data is bucketed into the same edges, with open-ended first and last bins.\n2. PSI = sum over bins of (live - base) * ln(live / base); replace zero shares with 0.0001 so the result is finite.\n3. Categorical features use one bin per category plus an "unseen" bin.\n4. Alert at PSI >= 0.2, warn at >= 0.1, and do not re-alert the same feature within 6 hours unless the level rises.\n5. Skip a window with fewer than 500 live rows and report it as INSUFFICIENT_DATA.',
 360, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 90),
-- 100 ADVANCED
('0c000000-0000-4000-8006-500000000010', 'c0000000-0000-0000-0000-000000000004', '0c000000-0000-4000-8006-200000000003', '0c000000-0000-4000-8006-400000000003',
 'LBS-138: Order online feature writes by event time and reject stale values',
 'Make the online feature store writer keep the value with the newest event time per entity and feature, regardless of arrival order.',
 'A backfill replayed old events into the online store and overwrote current values with month-old ones, degrading every model reading them for hours. The writer applied whatever arrived last. Event-time ordering is one of our written constraints.',
 'Python service writing to Redis (run Redis in a container for tests). Each write is {entity_id, feature, value, event_time}. The current writer does a plain SET. Implement the new writer and a FastAPI read endpoint GET /features/{entity_id}.',
 E'1. Store value and event_time together; apply a write only if its event_time is newer than the stored one.\n2. The compare-and-set must be atomic in Redis (a Lua script or WATCH/MULTI), proven by a concurrency test with interleaved writers.\n3. Writes with equal event_time are resolved deterministically (for example by a sequence number) so replicas converge.\n4. Count rejected stale writes per feature as a metric.\n5. Provide a backfill mode flag that can only fill keys that are missing, never overwrite.',
 360, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 100),
-- 110 ADVANCED
('0c000000-0000-4000-8006-500000000011', 'c0000000-0000-0000-0000-000000000003', '0c000000-0000-4000-8006-200000000001', '0c000000-0000-4000-8006-400000000001',
 'LBS-142: Schedule tasks fairly across customer projects',
 'Replace first-in-first-out task selection with weighted fair scheduling so one large project cannot starve smaller ones.',
 'When a customer uploads 400,000 images at once, every annotator spends the next three days on that project and smaller customers'' deadlines slip. Contracts give each project a priority weight that we currently ignore.',
 'Go package used by the lease endpoint. Projects have a weight (1 to 10) and a backlog of tasks. Implement a scheduler with NextProject(annotatorSkills) that the lease path calls before picking a task. Keep state in memory; a simulation test drives it.',
 E'1. Over time, each active project receives leases in proportion to its weight (deficit round robin or similar), within 5% in a 100,000-lease simulation.\n2. Projects with an empty backlog do not accumulate credit while idle.\n3. Respect annotator skills: skip projects the annotator is not qualified for without breaking fairness for others.\n4. NextProject runs in O(log n) or better for 2,000 active projects; include a benchmark.\n5. Document the algorithm and its trade-offs in the PR description.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 110),
-- 120 ADVANCED
('0c000000-0000-4000-8006-500000000012', 'c0000000-0000-0000-0000-000000000005', '0c000000-0000-4000-8006-200000000002', '0c000000-0000-4000-8006-400000000002',
 'LBS-147: Rebuild annotator earnings as an append-only ledger',
 'Replace the mutable earnings balance with an append-only ledger so re-scored consensus produces reversals instead of silent edits.',
 'Annotators are paid weekly for accepted labels. When consensus is re-run, the current code edits an earnings_total column in place; some annotators have been paid twice for the same task and others lost earnings with no explanation. Contractors deserve a statement they can check line by line.',
 'Ktor service with PostgreSQL. Consume events {event_id, annotator_id, task_id, kind: ACCEPTED|REVOKED, amount_minor, currency} from a stubbed source (a list or an endpoint). Expose GET /annotators/{id}/statement?from=&to= and POST /payouts to close a period.',
 E'1. Ledger rows are insert-only; a revocation inserts a negative entry referencing the original.\n2. Processing the same event_id twice has no effect.\n3. An annotator can earn for a task at most once, enforced by the database.\n4. Balances are derived from the ledger and amounts are integer minor units per currency (RWF, KES, NGN, UGX, GHS), never floats.\n5. Closing a payout period is atomic: entries are marked with the payout id and later events land in the next period.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 120);

-- Acceptance criteria
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000001', 'Unit tests cover zero-area boxes, boxes past each edge, negative coordinates and unknown labels.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000001', 'A 422 response lists every invalid box with its index and code, not only the first.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000001', 'Valid submissions return 201 and are stored unchanged.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000002', 'Tests cover a clear majority, a tie, a duplicate vote and an item below the minimum vote count.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000002', 'Agreement score is a value between 0 and 1 and matches a hand-computed example in the tests.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000002', 'Running the CLI twice on the same input gives byte-identical output.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000003', 'Two manifests with the same entries in different order produce the same version id.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000003', 'Changing one sha256 produces a different version id.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000003', 'Duplicate paths are rejected with 400 and a message naming the path.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000004', 'A test with 20 concurrent lease requests against 10 tasks hands out each task exactly once.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000004', 'A task whose lease expires is leased again after the sweeper runs, and the first holder''s submit returns 409.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000004', 'The service refuses to start with a TTL such as "600" or "30s".', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000005', 'Replaying the same batch three times calls the task-queue stub once per item in total.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000005', 'A concurrency test sends the same batch_id twice in parallel and gets the same result both times.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000005', 'A batch with one bad item still accepts the others and reports the bad one as REJECTED.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000006', 'A test shows one reliable annotator outweighing two unreliable ones on the same item.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000006', 'Gold items never appear in consensus output.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000006', 'A new annotator with no gold answers has reliability 0.5.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000007', 'A test includes a feature row one second after the event and shows it is not used.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000007', 'Values older than max_age come back as null.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000007', 'A benchmark or timing note in the PR shows the 1M-event case within budget.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000008', 'The upstream query for a model returns its dataset versions through intermediate feature artifacts.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000008', 'A cyclic run is rejected with a clear error.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000008', 'Re-posting an identical run is idempotent; a conflicting re-post returns 409.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000009', 'PSI for identical distributions is 0 (within floating-point tolerance) and a hand-computed shifted example matches.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000009', 'A live bin with zero rows does not produce infinity or NaN.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000009', 'Alert suppression is tested: same level within 6 hours does not re-alert; a rise from warn to alert does.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000009', 'Unseen categories are counted in their own bin.', 'MANUAL', 4),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000010', 'Writing event_time T2 then T1 (T1 < T2) leaves the T2 value in place.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000010', 'A concurrency test with interleaved writers always ends with the newest event_time.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000010', 'Backfill mode fills missing keys and never overwrites existing ones.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000011', 'A simulation test shows lease shares within 5% of the configured weights.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000011', 'A project that was idle for an hour does not take a burst of leases when it gets new tasks.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000011', 'A Go benchmark for NextProject with 2,000 projects is included.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000012', 'No UPDATE or DELETE statements touch ledger amounts.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000012', 'Replaying the full event stream twice produces the same balances.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000012', 'A revoked task shows both the original and the reversal on the statement.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000012', 'Amounts are stored and returned as integers with an explicit currency.', 'MANUAL', 4);

-- Engineering notes
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000001', 'Return all errors at once. Annotators fix boxes on a small screen and a one-error-at-a-time loop is painful on a slow connection.', 'Product Manager', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000002', 'Ties are common with three annotators and three or more classes. Do not break them with map iteration order; Go randomises it.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000003', 'Hash the canonical bytes, not a Python dict repr. Write down the canonical form in the README so the Go and Kotlin services can compute the same id later.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000004', 'We once deployed a TTL of "600" meaning seconds. Be strict about the format and fail loudly at startup.', 'SRE', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000004', 'Keep the lease statement to one round trip. Under load the lease endpoint gets about 300 requests per second at shift start.', 'Staff Engineer', 2),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000005', 'The Android app already generates batch_id and client_submission_id and stores them until it sees a response. Do not change the request shape.', 'Mobile Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000006', 'Keep annotator reliability scores internal. They feed consensus and retraining, not public rankings.', 'Product Manager', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000007', 'Look at merge_asof in pandas or join_asof in Polars. Both need sorted inputs and a "by" key.', 'Data Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000008', 'A recursive CTE in PostgreSQL or SQLite is enough here. We do not need a graph database for this size.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000009', 'PSI thresholds of 0.1 and 0.2 are a convention, not a law. Make them configurable per feature.', 'ML Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000010', 'This is the permanent fix for the stale-features incident. The backfill job will keep existing, so the writer must defend itself.', 'SRE', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000011', 'Annotators are paid per task, so starving a project also means some annotators see no work they are qualified for. Watch the skill filter.', 'Engineering Manager', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000012', 'Contractors raise payout disputes through support. The statement endpoint is what support will show them, so make each line self-explanatory.', 'Support Lead', 1),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000012', 'Mobile money payouts are handled by another team; you only produce the closed period and its totals.', 'Staff Engineer', 2);

-- Completion requirements
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000001', 'PULL_REQUEST', 'Open a pull request with the validator, the endpoint and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000001', 'TESTS_PASSING', 'Validation unit tests pass in CI.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000002', 'PULL_REQUEST', 'Open a pull request with the consensus package and CLI.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000002', 'TESTS_PASSING', 'Table-driven tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000003', 'PULL_REQUEST', 'Open a pull request with the versioning module and endpoint.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000003', 'DOCUMENTATION', 'Document the canonical manifest format in the README.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000004', 'PULL_REQUEST', 'Open a pull request with the lease endpoints, sweeper and migration.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000004', 'TESTS_PASSING', 'Concurrency and expiry tests pass against a real PostgreSQL.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000005', 'PULL_REQUEST', 'Open a pull request with the batch endpoint and its storage.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000005', 'TESTS_PASSING', 'Replay and concurrency tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000006', 'PULL_REQUEST', 'Open a pull request with weighted consensus and reliability scoring.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000006', 'TESTS_PASSING', 'Consensus and reliability tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000007', 'PULL_REQUEST', 'Open a pull request with the point-in-time join and endpoint.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000007', 'TESTS_PASSING', 'Leakage and staleness tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000008', 'PULL_REQUEST', 'Open a pull request with the lineage service.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000008', 'TESTS_PASSING', 'Graph, cycle and idempotency tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000009', 'PULL_REQUEST', 'Open a pull request with the drift job, baselines and alert rules.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000009', 'TESTS_PASSING', 'PSI and suppression tests pass.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000009', 'DOCUMENTATION', 'Explain the binning and thresholds in the README.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000010', 'PULL_REQUEST', 'Open a pull request with the event-time writer and backfill mode.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000010', 'TESTS_PASSING', 'Ordering and concurrency tests pass against a real Redis.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000011', 'PULL_REQUEST', 'Open a pull request with the scheduler, simulation and benchmark.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000011', 'ARCHITECTURE_REVIEW', 'Describe the fairness algorithm and its trade-offs for review.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000012', 'PULL_REQUEST', 'Open a pull request with the ledger, statement and payout close.'),
(gen_random_uuid(), '0c000000-0000-4000-8006-500000000012', 'TESTS_PASSING', 'Replay, reversal and period-close tests pass.');

-- ------------------------------------------------------------
-- Incidents
-- ------------------------------------------------------------
INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication
) VALUES (
    '0c000000-0000-4000-8006-600000000001',
    '0c000000-0000-4000-8006-000000000001',
    '0c000000-0000-4000-8006-300000000001',
    'Annotators losing tasks mid-label after the task-queue release',
    'DEPLOYMENT_REGRESSION',
    'SEV_2',
    'From 07:40 annotators report that tasks vanish while they are labelling and that submits fail with "task no longer assigned to you". The same images are appearing for several annotators. Support has 140 tickets in an hour.',
    'About 60% of submissions are rejected, so annotators are doing unpaid work. Duplicate labelling is burning customer budget and the consensus scorer is seeing up to nine submissions per item. Two customer deadlines for the day are at risk.',
    'The 07:35 release of task-queue v3.14.0 changed the Helm value LEASE_TTL from "10m" to "600", intending 600 seconds. The service parses bare integers as milliseconds, so every lease expired after 0.6 seconds. The sweeper returned tasks to the queue almost immediately, they were leased to other annotators, and the original holders got LEASE_EXPIRED on submit.',
    'Roll back the LEASE_TTL value to "10m" (or roll back the release) and restart the task-queue pods. Then deduplicate submissions created during the window before consensus is published, and credit annotators for rejected work done in good faith.',
    '0c000000-0000-4000-8006-500000000004',
    'Reading config changes in a deploy diff, correlating a metric step change with a release, unit-ambiguous configuration, lease and heartbeat design.',
    'PUBLISHED'
);

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8006-600000000001', 'METRICS', 'Task-queue dashboard (5-minute buckets)',
E'time   leases_granted  lease_expired  submit_409  p95_lease_ms  submissions_per_item\n07:20       1,912            14            9           38              3.1\n07:30       1,980            11            7           41              3.0\n07:40       9,644         9,512        1,204           44              4.7\n07:50      14,207        14,061        2,377           47              6.9\n08:00      15,880        15,702        2,611           52              8.8\n\ndb_cpu: 31% -> 44%   redis_ops: flat   kafka_lag(submissions): 0-120 msgs', 1),
('0c000000-0000-4000-8006-600000000001', 'LOGS', 'task-queue pod logs',
E'07:35:52 INFO  config loaded lease_ttl=600ms sweep_interval=5s heartbeat_grace=0s\n07:41:03 INFO  lease granted task=t_88123 annotator=a_4410 expires_in=600ms\n07:41:05 INFO  sweeper released 212 expired leases\n07:41:06 INFO  lease granted task=t_88123 annotator=a_1907 expires_in=600ms\n07:41:39 WARN  submit rejected task=t_88123 annotator=a_4410 code=LEASE_EXPIRED held_for=36.2s\n07:41:40 WARN  heartbeat rejected task=t_90551 annotator=a_3032 code=NOT_LEASE_HOLDER\n07:42:11 WARN  slow query 212ms: SELECT ... FOR UPDATE SKIP LOCKED', 2),
('0c000000-0000-4000-8006-600000000001', 'DEPLOYMENT_HISTORY', 'Releases this morning',
E'07:05  annotator-android 5.22.0   staged rollout 10%   "New dark mode, image prefetch"\n07:35  task-queue v3.14.0          helm upgrade         "Move lease settings to values.yaml"\n         diff values.yaml:\n         -  LEASE_TTL: "10m"\n         +  LEASE_TTL: "600"   # 10 minutes\n         +  SWEEP_INTERVAL: "5s"\n07:58  consensus-scorer v2.8.1      helm upgrade         "Log item ids on low agreement"', 3),
('0c000000-0000-4000-8006-600000000001', 'QUEUE_INFO', 'Task backlog by project',
E'project            available  leased  completed_today  avg_lease_age\nprj_retail_shelf      42,118   3,904           1,022          0.3s\nprj_road_signs        18,550   1,277             418          0.4s\nprj_swahili_intent     6,031     612             190          0.3s\n\nNote: avg_lease_age before 07:35 was 4m10s across all projects.', 4);

INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication
) VALUES (
    '0c000000-0000-4000-8006-600000000002',
    '0c000000-0000-4000-8006-000000000001',
    '0c000000-0000-4000-8006-300000000002',
    'Online features regress to month-old values for one customer',
    'DATA_INCONSISTENCY',
    'SEV_2',
    'A customer reports that their recommendation model started returning the same generic results for most users at about 02:15. The feature-serving API is healthy: no errors, latency normal. Online/offline skew checks for that customer turned red.',
    'Model quality for the affected customer dropped sharply for about six hours. Features for 1.8 million entities were wrong. No other customer is reporting problems yet, but the same writer serves everyone.',
    'A backfill job for the customer''s new feature group replayed events from the previous 30 days through the normal online writer. The writer applies whatever arrives last (plain SET), so old values with event times in September overwrote current values for existing features in the same group. Nothing checked event time on write.',
    'Stop the backfill job, then re-materialise the online store for the affected feature group from the offline store at the current time. Afterwards change the writer to compare event time before writing, and run backfills in fill-missing-only mode.',
    '0c000000-0000-4000-8006-500000000010',
    'Event time versus arrival time, recognising silent data corruption when every service looks healthy, using a database sample to confirm a hypothesis, discounting a red herring.',
    'PUBLISHED'
);

INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8006-600000000002', 'METRICS', 'Feature store health (customer cus_nimba)',
E'time    serve_p95_ms  serve_errors  online_writes/s  skew_check_failed  avg_feature_age\n01:30        11             0             140             0.2%              4m\n02:00        12             0             150             0.3%              5m\n02:15        12             0          38,900            41.0%             27d\n03:00        13             0          41,200            67.5%             29d\n05:00        12             0          40,700            88.1%             30d', 1),
('0c000000-0000-4000-8006-600000000002', 'LOGS', 'Pipeline runner and online writer logs',
E'02:09:58 INFO  runner  job=backfill_user_engagement_v2 customer=cus_nimba range=2026-09-01..2026-10-01 sink=online+offline\n02:10:02 INFO  writer  batch=1 rows=5000 mode=upsert\n02:10:02 DEBUG writer  SET feat:cus_nimba:user:u_19982:sessions_7d value=3 event_time=2026-09-02T11:00:00Z\n02:10:02 DEBUG writer  (previous value=14 event_time=2026-10-22T23:58:10Z)\n02:14:40 WARN  objstore read latency p99=1.9s bucket=offline-eu (retrying)\n02:15:11 INFO  writer  batch=318 rows=5000 mode=upsert', 2),
('0c000000-0000-4000-8006-600000000002', 'DATABASE_INFO', 'Online store sample (Redis HGETALL)',
E'key                                         value  event_time             written_at\nfeat:cus_nimba:user:u_19982:sessions_7d       3   2026-09-02T11:00:00Z   2026-10-23T02:10:02Z\nfeat:cus_nimba:user:u_20410:sessions_7d       0   2026-09-03T08:12:44Z   2026-10-23T02:31:19Z\nfeat:cus_nimba:user:u_77310:sessions_7d       9   2026-10-23T01:59:41Z   2026-10-23T01:59:42Z\nfeat:cus_nimba:user:u_77310:days_active_30d  21   2026-09-14T00:00:00Z   2026-10-23T03:02:55Z', 3),
('0c000000-0000-4000-8006-600000000002', 'PROVIDER_STATUS', 'Object storage provider status',
E'offline-eu: Degraded read latency 02:05-02:40 UTC, resolved. No data loss.\nonline cache cluster: Operational.\nKafka cluster: Operational.', 4);

-- ------------------------------------------------------------
-- Architecture decision
-- ------------------------------------------------------------
INSERT INTO decision_scenarios (
    id, company_id, title, category, business_context, engineering_context, problem,
    current_architecture, constraints, available_evidence, decision_options,
    affected_systems, relevant_competencies, difficulty, industry, publication
) VALUES (
    '0c000000-0000-4000-8006-700000000001',
    '0c000000-0000-4000-8006-000000000001',
    'Where should consensus be computed: at submit time or in batches?',
    'TRADE_OFF',
    'Customers want labels as soon as they are agreed, and two of them now stream accepted labels into active-learning loops that retrain every hour. At the same time, reliability-weighted consensus means a late gold answer can change past results, and annotator pay depends on whether their labels were accepted.',
    'The consensus scorer is a Kafka consumer that recomputes an item each time a submission arrives. Reliability scores are recomputed nightly. Consensus results are mutable rows; exports read the latest row. Earnings are derived from consensus outcomes.',
    'Streaming consensus gives low latency but results change as reliability scores move, which confuses customers and triggers pay reversals. Nightly batch consensus is stable and cheaper but too slow for the active-learning customers. Decide how and when consensus becomes final.',
    'Task queue (Go) → Kafka submissions → Consensus scorer (Go, per-item recompute) → PostgreSQL consensus table → exports and earnings ledger.',
    'Annotator pay must not swing back and forth; at most one reversal per task. Exports must be reproducible for a given dataset version. Two customers need labels within 15 minutes of the last submission. The team is four engineers; no new datastore this quarter.',
    'Items per day: 1.2M. Median time from last submission to stable label: 3 minutes (streaming) or 14 hours (nightly). 6.5% of items change consensus label at least once after first result; 0.9% change twice or more. Pay reversals last month: 41,000. Scorer CPU: 2 cores average, 9 at shift start.',
    '[{"id":"stream","label":"Keep streaming consensus, version every result","summary":"Recompute on each submission and store each result as a new version; exports pin a version."},{"id":"batch","label":"Move to hourly batch consensus","summary":"Compute consensus for all complete items once an hour with frozen reliability scores."},{"id":"provisional","label":"Provisional then final","summary":"Stream provisional labels immediately; finalise after a quiet period with reliability frozen at finalisation, and pay only on final."},{"id":"customer_choice","label":"Per-project policy","summary":"Let each project choose streaming or batch consensus and accept two code paths."}]',
    'Consensus Scorer, Task Queue Service, Labelling Database, Earnings Ledger, Dataset Export',
    'SYSTEM_DESIGN,TRADE_OFF_REASONING,DATA_MODELING,RELIABILITY',
    'SENIOR',
    'ARTIFICIAL_INTELLIGENCE',
    'PUBLISHED'
);
