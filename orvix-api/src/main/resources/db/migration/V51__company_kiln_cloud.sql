-- Kiln Cloud: a fictional developer platform (PaaS) headquartered in Cairo, Egypt.
-- Content: company profile, products, repositories, architecture, teams, sprints, initiatives,
-- constraints, history, 12 sprint tickets (KLN-), 2 production incidents and 1 architecture decision.
-- All names, people and numbers are invented.

-- ---------------------------------------------------------------------------------------------
-- Company
-- ---------------------------------------------------------------------------------------------
INSERT INTO companies (id, name, description, industry, mission, engineering_culture, technical_philosophy,
    tagline, brand_color, headquarters, founded_year, employee_count, stage, customers, tech_stack,
    company_values, publication)
VALUES ('0c000000-0000-4000-8009-000000000001', 'Kiln Cloud',
 'Kiln Cloud is a developer platform where teams deploy an app with a git push and Kiln builds, schedules, scales and routes it across regions in Africa and Europe. It also runs managed PostgreSQL and bills every running second.',
 'Cloud Infrastructure',
 'Give every developer in Africa a production platform that is as close to their users as their competitors'' is. Shipping an app should take one push, and running it should not need an operations team.',
 'We run our own platform on our own platform, so every customer pain reaches us first. The team that builds a component is on call for it. Design reviews are written, short and argued in comments; the person closest to the data wins the argument.',
 'The control plane may go down; customer apps must keep serving. Every action the platform takes on a customer''s behalf is idempotent and reconciled against desired state. Isolation between tenants is a correctness property, not a performance setting.',
 'Push to deploy, close to your users.',
 '#7E22CE',
 'Cairo, Egypt',
 2020,
 '51-200',
 'Series A',
 'Startups and product teams across Africa and Europe who deploy web apps, APIs and workers without running their own infrastructure.',
 'Go 1.23, Rust 1.80, TypeScript, Node.js, Fastify, PostgreSQL, NATS JetStream, S3-compatible storage, Linux containers',
 E'Customer apps first, control plane second\nIdempotent or it does not ship\nNo tenant can see another',
 'PUBLISHED');

-- ---------------------------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------------------------
INSERT INTO products (id, company_id, name, description, business_purpose, target_users, technical_context, architecture_overview) VALUES
('0c000000-0000-4000-8009-300000000001', '0c000000-0000-4000-8009-000000000001', 'Kiln Platform',
 'Git-push deploys, container builds, scheduling, autoscaling and edge routing for customer apps.',
 'Turn a git push into a running, routed, autoscaled app in under two minutes, and bill only for the seconds instances run. About 9,000 apps from 3,200 teams run on it.',
 'Developers deploying web apps, APIs and background workers, and the team leads who watch their bills and logs in the dashboard.',
 'Regions in Cairo, Lagos, Nairobi, Johannesburg, Frankfurt and Amsterdam, each with its own scheduler and a pool of worker nodes. Builds run in rootless containers with a shared, content-addressed layer cache. The control plane is Go, the edge proxy and build cache are Rust, and the dashboard API is TypeScript.',
 'An edge router in each region terminates TLS and routes by hostname to app instances. A git push reaches the control plane, which queues a build on a build worker; the image goes to object storage. The scheduler places instances on worker nodes and the autoscaler adjusts replica counts from request concurrency. Every state change is an event on NATS JetStream, consumed by metering and the dashboard.'),
('0c000000-0000-4000-8009-300000000002', '0c000000-0000-4000-8009-000000000001', 'Kiln Postgres',
 'Managed PostgreSQL with daily base backups, continuous WAL archiving and point-in-time restore.',
 'Give apps on Kiln a database in the same region with backups and restores that a developer can trust without a DBA.',
 'Developers who need a relational database next to their app and want restores to any second in the last 7 to 30 days.',
 'Each database is a PostgreSQL 16 primary with an optional standby, managed by an operator in the control plane. WAL segments are archived to S3-compatible storage every 60 seconds or 16 MB.',
 'The control plane provisions databases on dedicated storage nodes, schedules base backups, archives WAL and drives restores from the backup catalogue.');

-- ---------------------------------------------------------------------------------------------
-- Repositories
-- ---------------------------------------------------------------------------------------------
INSERT INTO repositories (id, product_id, name, language, framework) VALUES
('0c000000-0000-4000-8009-400000000001', '0c000000-0000-4000-8009-300000000001', 'kiln-control-plane', 'Go 1.23', 'gRPC and chi'),
('0c000000-0000-4000-8009-400000000002', '0c000000-0000-4000-8009-300000000001', 'kiln-edge', 'Rust 1.80', 'Tokio and hyper'),
('0c000000-0000-4000-8009-400000000003', '0c000000-0000-4000-8009-300000000001', 'kiln-dashboard-api', 'TypeScript 5.5', 'Fastify (Node.js)');

-- ---------------------------------------------------------------------------------------------
-- Architecture (Kiln Platform)
-- ---------------------------------------------------------------------------------------------
INSERT INTO architecture_components (id, product_id, name, component_type, description, technology, sort_order) VALUES
('0c000000-0000-4000-8009-800000000001', '0c000000-0000-4000-8009-300000000001', 'Edge Router', 'GATEWAY', 'Terminates TLS, routes requests by hostname to app instances and enforces per-tenant limits.', 'Rust 1.80, Tokio, hyper', 1),
('0c000000-0000-4000-8009-800000000002', '0c000000-0000-4000-8009-300000000001', 'Control Plane API', 'SERVICE', 'Accepts deploys, stores desired state for apps and drives reconciliation.', 'Go 1.23, gRPC', 2),
('0c000000-0000-4000-8009-800000000003', '0c000000-0000-4000-8009-300000000001', 'Scheduler', 'SERVICE', 'Places app instances on worker nodes and drains nodes for maintenance.', 'Go 1.23', 3),
('0c000000-0000-4000-8009-800000000004', '0c000000-0000-4000-8009-300000000001', 'Build Workers', 'WORKER', 'Run customer builds in rootless containers and push images.', 'Go 1.23, rootless container builder', 4),
('0c000000-0000-4000-8009-800000000005', '0c000000-0000-4000-8009-300000000001', 'Layer Cache', 'STORAGE', 'Content-addressed build layers and images shared across builds in a region.', 'Rust 1.80, S3-compatible storage', 5),
('0c000000-0000-4000-8009-800000000006', '0c000000-0000-4000-8009-300000000001', 'State Store', 'DATABASE', 'Apps, deploys, instances, nodes and usage records.', 'PostgreSQL 16', 6),
('0c000000-0000-4000-8009-800000000007', '0c000000-0000-4000-8009-300000000001', 'Event Bus', 'QUEUE', 'Instance lifecycle, deploy and metering events.', 'NATS JetStream', 7);

INSERT INTO architecture_relationships (from_component_id, to_component_id, relationship_type, label) VALUES
('0c000000-0000-4000-8009-800000000002', '0c000000-0000-4000-8009-800000000006', 'READS_WRITES', 'desired state'),
('0c000000-0000-4000-8009-800000000002', '0c000000-0000-4000-8009-800000000004', 'CALLS', 'start build'),
('0c000000-0000-4000-8009-800000000004', '0c000000-0000-4000-8009-800000000005', 'READS_WRITES', 'layers and images'),
('0c000000-0000-4000-8009-800000000002', '0c000000-0000-4000-8009-800000000003', 'CALLS', 'place instances'),
('0c000000-0000-4000-8009-800000000003', '0c000000-0000-4000-8009-800000000007', 'PUBLISHES', 'instance lifecycle'),
('0c000000-0000-4000-8009-800000000001', '0c000000-0000-4000-8009-800000000007', 'CONSUMES', 'route table updates'),
('0c000000-0000-4000-8009-800000000003', '0c000000-0000-4000-8009-800000000006', 'READS_WRITES', 'nodes and placements');

-- ---------------------------------------------------------------------------------------------
-- Teams and sprints
-- ---------------------------------------------------------------------------------------------
INSERT INTO teams (id, company_id, name, description, responsibilities, current_initiative) VALUES
('0c000000-0000-4000-8009-100000000001', '0c000000-0000-4000-8009-000000000001', 'Compute',
 'Owns where and how customer apps run.',
 'Control plane API, scheduler, autoscaler, rolling deploys, usage metering, Kiln Postgres operator.',
 'Raise worker node utilisation from 38% to 60% without hurting tail latency for customer apps.'),
('0c000000-0000-4000-8009-100000000002', '0c000000-0000-4000-8009-000000000001', 'Build and Deploy',
 'Owns the path from git push to a runnable image.',
 'Build workers, layer cache, manifest parsing, deploy logs, the dashboard API.',
 'Bring the median warm build from 74 seconds to under 30.'),
('0c000000-0000-4000-8009-100000000003', '0c000000-0000-4000-8009-000000000001', 'Edge',
 'Owns how traffic reaches customer apps.',
 'Edge router, TLS, route tables, per-tenant limits, regional failover.',
 'Make one tenant''s traffic spike invisible to every other tenant on the same edge.');

INSERT INTO sprints (id, team_id, title, goal, status, start_date, end_date) VALUES
('0c000000-0000-4000-8009-200000000001', '0c000000-0000-4000-8009-100000000001', 'Scheduler Sprint 15',
 'Ship constraint-aware bin packing, safe rolling deploys and the new autoscaler policy.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8009-200000000002', '0c000000-0000-4000-8009-100000000002', 'Build Cache Sprint 8',
 'Make warm builds fast and correct, and stream deploy logs live to the dashboard.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8009-200000000003', '0c000000-0000-4000-8009-100000000003', 'Edge Routing Sprint 11',
 'Hot-reload route tables without dropped requests and cap per-tenant concurrency at the edge.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14),
('0c000000-0000-4000-8009-200000000004', '0c000000-0000-4000-8009-100000000001', 'Metering Sprint 3',
 'Bill per second from lifecycle events with exactly-once aggregation into invoice lines.', 'ACTIVE', CURRENT_DATE, CURRENT_DATE + 14);

-- ---------------------------------------------------------------------------------------------
-- Initiatives, constraints, history
-- ---------------------------------------------------------------------------------------------
INSERT INTO engineering_initiatives (id, company_id, team_id, title, description, status) VALUES
('0c000000-0000-4000-8009-900000000001', '0c000000-0000-4000-8009-000000000001', '0c000000-0000-4000-8009-100000000001',
 'Denser, Safer Scheduling',
 'A three-sprint initiative to pack more instances per worker node while keeping replicas spread across zones, respecting every per-node limit (CPU, memory, network addresses), and draining nodes without breaking customer availability.',
 'ACTIVE'),
('0c000000-0000-4000-8009-900000000002', '0c000000-0000-4000-8009-000000000001', '0c000000-0000-4000-8009-100000000001',
 'Per-second Billing',
 'Replace hourly rounding with per-second billing computed from instance lifecycle events, with an audit trail from every invoice line back to the events that produced it.',
 'ACTIVE');

INSERT INTO engineering_constraints (company_id, product_id, constraint_text, severity, sort_order) VALUES
('0c000000-0000-4000-8009-000000000001', '0c000000-0000-4000-8009-300000000001', 'Running customer instances and the edge must keep serving traffic when the control plane is unavailable.', 'REQUIRED', 1),
('0c000000-0000-4000-8009-000000000001', '0c000000-0000-4000-8009-300000000001', 'Every query and cache key that touches customer data must be scoped by tenant id; cross-tenant access is a SEV_1.', 'REQUIRED', 2),
('0c000000-0000-4000-8009-000000000001', '0c000000-0000-4000-8009-300000000001', 'Usage events are at-least-once; billing must deduplicate by event id and never charge a second twice.', 'REQUIRED', 3);

INSERT INTO company_history_events (company_id, title, description, event_date, sort_order) VALUES
('0c000000-0000-4000-8009-000000000001', 'One region, one rack', 'Kiln Cloud launched with a single region in Cairo and a scheduler that placed apps round-robin. The first 200 customers were teams the founders had worked with.', '2020', 1),
('0c000000-0000-4000-8009-000000000001', 'The noisy neighbour week', 'One tenant''s load test saturated the shared edge in Lagos and slowed every other app in the region for three days. Per-tenant limits at the edge became a launch requirement for every new region.', '2022', 2),
('0c000000-0000-4000-8009-000000000001', 'Europe and managed Postgres', 'Kiln opened Frankfurt and Amsterdam for teams serving users on both continents and launched Kiln Postgres with point-in-time restore.', '2024', 3);

-- ---------------------------------------------------------------------------------------------
-- Tickets
-- ---------------------------------------------------------------------------------------------

-- KLN-201 (seq 10)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8009-500000000001', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8009-200000000002', '0c000000-0000-4000-8009-400000000001',
 'KLN-201: Validate the kiln.toml app manifest with line-numbered errors',
 'Write the manifest parser and validator that runs on every push, so a bad kiln.toml fails in one second instead of after a full build.',
 'About 14% of failed deploys fail because of a manifest mistake, such as a misspelled region or a port the app does not listen on, and the developer only finds out after a three-minute build. Support tickets about these errors are the largest single category.',
 'Go package in the control plane. The manifest declares app name, regions (cai1, lag1, nbo1, jnb1, fra1, ams1), instance size (micro, small, medium, large), internal port, min and max instances, and an HTTP health check path. Parse TOML with any Go TOML library; expose a CLI kiln-validate <file> so it runs without the control plane.',
 E'1. Parse the manifest into a typed struct and validate: known regions, known size, port in 1024..65535, 0 <= min <= max <= 50, health check path starts with "/".\n2. Report all errors at once, each with the line number and a suggestion where possible (for example "unknown region lag2, did you mean lag1?").\n3. Unknown top-level keys are warnings, not errors.\n4. The CLI exits 0 when valid, 1 when invalid, and prints machine-readable JSON with --json.',
 120, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 10);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000001', 'Golden-file tests cover a valid manifest and one invalid manifest per rule, with expected messages and line numbers.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000001', 'A manifest with three mistakes reports all three in one run.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000001', 'The did-you-mean suggestion is tested and only offered for close matches.', 'MANUAL', 3);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000001', 'Error messages are product copy. Write them for a developer at 1 a.m. who has never read our docs.', 'Developer Experience Lead', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000001', 'PULL_REQUEST', 'Open a pull request with the validator, CLI and golden files.'),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000001', 'TESTS_PASSING', 'go test ./... passes.');

-- KLN-204 (seq 20)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8009-500000000002', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8009-200000000004', '0c000000-0000-4000-8009-400000000001',
 'KLN-204: Compute billable seconds from instance lifecycle events',
 'Write the function that turns instance start and stop events into billable seconds per app, size and hour.',
 'Kiln rounds every instance up to a full hour today. Teams running short-lived preview deploys pay for 60 minutes of a 4-minute app, and it is the most common reason given when customers leave. Per-second billing starts with counting seconds correctly.',
 'Go package in the control plane. Input is a list of events {"event_id","instance_id","app_id","size","type":"STARTED"|"STOPPED","at"}. Read them from a JSON fixture; no event bus needed. Output is usage rows {"app_id","size","hour","seconds"}.',
 E'1. Pair STARTED and STOPPED events per instance and split each running interval across hour boundaries.\n2. Bill a minimum of 60 seconds per instance run, then per second.\n3. An instance with STARTED and no STOPPED is billed up to a supplied "as of" time and reported as still running.\n4. Ignore duplicate events by event_id, and report a STOPPED without a STARTED as an anomaly instead of crashing.',
 150, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 20);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000002', 'A run from 10:59:30 to 11:00:45 yields 30 seconds in hour 10 and 45 seconds in hour 11.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000002', 'A 20-second run is billed 60 seconds; the test shows which hour the minimum is attributed to.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000002', 'Duplicated and orphan events are covered by tests.', 'MANUAL', 3);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000002', 'Use UTC everywhere and integer seconds. Floating-point seconds have already produced a one-cent dispute that took a week to explain.', 'Senior Engineer', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000002', 'PULL_REQUEST', 'Open a pull request with the package and fixtures.'),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000002', 'TESTS_PASSING', 'go test ./... passes.');

-- KLN-207 (seq 30)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8009-500000000003', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8009-200000000002', '0c000000-0000-4000-8009-400000000003',
 'KLN-207: Stream deploy logs to the dashboard with resumable Server-Sent Events',
 'Add GET /deploys/{id}/logs to the dashboard API that streams build and deploy log lines live and resumes after a dropped connection.',
 'Developers watch builds in the dashboard. On mobile networks the connection drops every few minutes, the page reloads from the top, and developers lose their place in a 4,000-line build log, so they open support tickets asking whether the build is stuck.',
 'TypeScript on Fastify. In production log lines come from the event bus; here, write a stub log source that appends numbered lines from a fixture file at a configurable rate and marks the deploy finished at the end. Lines are {"seq","ts","stream":"build"|"deploy","text"}.',
 E'1. Stream lines as Server-Sent Events with id set to seq.\n2. Honour the Last-Event-ID header: resume from the next line without duplicates or gaps.\n3. Send a comment heartbeat every 15 seconds and close with an "end" event when the deploy finishes.\n4. Only members of the deploy''s team may read the stream; stub authentication with a header and return 404 (not 403) for other teams.\n5. Cap slow clients: if a client falls more than 10,000 lines behind, close the stream with a "resync" event.',
 180, 'BEGINNER', 'AVAILABLE', 'PUBLISHED', 30);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000003', 'An integration test disconnects mid-stream, reconnects with Last-Event-ID and receives every remaining line exactly once.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000003', 'A request from another team gets 404.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000003', 'The end event is sent and the connection closes when the deploy finishes.', 'MANUAL', 3);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000003', 'Returning 404 for other tenants is deliberate: a 403 confirms the deploy id exists.', 'Security Engineer', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000003', 'PULL_REQUEST', 'Open a pull request with the endpoint, stub source and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000003', 'TESTS_PASSING', 'The test suite passes.');

-- KLN-211 (seq 40)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8009-500000000004', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8009-200000000001', '0c000000-0000-4000-8009-400000000001',
 'KLN-211: Place instances with constraint-aware bin packing',
 'Replace round-robin placement with a scheduler that packs instances onto nodes while respecting every per-node limit and spreading replicas across zones.',
 'Worker nodes average 38% utilisation because round-robin spreads small apps thinly. Each region runs about 40 more nodes than it needs. Packing must not concentrate an app''s replicas, or a single node failure takes the app down.',
 'Go package in the control plane with a simulator, no real nodes. Nodes have {"id","zone","cpu_millis","memory_mib","max_instances"}; max_instances comes from the size of the node''s network address range. Instances have {"app_id","cpu_millis","memory_mib"}. Load a cluster of fake nodes from JSON and feed placement requests from a file.',
 E'1. Filter nodes that can fit the instance on all three dimensions: CPU, memory and instance slots (max_instances).\n2. Prefer the node with the least remaining capacity after placement (best fit), weighting CPU and memory by their scarcity across the cluster.\n3. Never place two replicas of one app on the same node while another node fits, and spread replicas across zones as evenly as possible.\n4. When nothing fits, return a structured reason per node counted by rule (for example "cpu: 12 nodes, instance slots: 4 nodes").\n5. The simulator reports utilisation per dimension before and after.',
 300, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 40);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000004', 'Tests show a node at max_instances is skipped even with spare CPU and memory.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000004', 'For an app with 3 replicas and 3 zones, replicas land in 3 different zones.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000004', 'Unschedulable responses include per-rule counts.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000004', 'The PR shows simulated node count needed for the fixture workload under round-robin versus the new scheduler.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000004', 'Every resource a node can run out of is a scheduling dimension. If the scheduler does not know about it, the node agent will discover it at start time, which is the worst moment.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000004', 'Keep the scoring function pure and separate from the filters so we can tune weights without touching correctness.', 'Senior Engineer', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000004', 'PULL_REQUEST', 'Open a pull request with the scheduler, simulator and fixtures.'),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000004', 'TESTS_PASSING', 'go test ./... passes.');

-- KLN-215 (seq 50)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8009-500000000005', 'c0000000-0000-0000-0000-000000000004', '0c000000-0000-4000-8009-200000000002', '0c000000-0000-4000-8009-400000000002',
 'KLN-215: Derive build cache keys from instruction inputs, not just instruction text',
 'Rewrite the layer cache key derivation in Rust so a cached layer is reused only when everything that produced it is identical, and add size-bounded eviction.',
 'Warm builds are Kiln''s main speed promise, but a cache hit on stale input deploys old code, which is worse than a slow build. The cache must be fast and provably correct.',
 'Rust crate in kiln-edge''s workspace (the build cache shares the repo). A build is a list of steps: FROM <digest>, RUN <command>, COPY <src> <dst>, ENV <k>=<v>. Use a local directory as the cache store in place of S3-compatible storage. Model layers as directories or tarballs; no container runtime is needed.',
 E'1. The cache key of a step is SHA-256 over: the parent layer key, the step kind and text, the ENV in effect, and for COPY the sorted relative paths, modes and content hashes of every source file after applying an ignore file.\n2. Changing any input file of a COPY changes its key and the key of every later step; changing a file outside the COPY sources changes nothing.\n3. Implement lookup and insert with a total size budget and least-recently-used eviction; eviction never removes a layer that an in-progress build has pinned.\n4. Expose a CLI that runs a build plan against a source directory and prints HIT or MISS per step with the key.',
 330, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 50);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000005', 'Tests change one byte in a copied file and assert a MISS from that step onward.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000005', 'Tests show identical keys when only file order on disk or modification time differs.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000005', 'Eviction keeps the store under budget and skips pinned layers, with a test for each.', 'MANUAL', 3);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000005', 'Hash file contents, not modification times. Git checkouts set every mtime to the checkout time.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000005', 'Write the key derivation so a reviewer can list every input from reading one function.', 'Senior Engineer', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000005', 'PULL_REQUEST', 'Open a pull request with the cache crate, CLI and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000005', 'TESTS_PASSING', 'cargo test passes.');

-- KLN-218 (seq 60)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8009-500000000006', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8009-200000000001', '0c000000-0000-4000-8009-400000000001',
 'KLN-218: Roll out deploys in health-checked batches with automatic rollback',
 'Implement the rolling deploy controller that replaces instances in batches, waits for health checks and rolls back on failure.',
 'Today a deploy replaces all instances at once. A release that crashes on start takes the customer''s app fully down until they push a fix. Customers on paid plans have asked for zero-downtime deploys more than any other feature.',
 'Go package in the control plane. Write a fake instance runtime: starting an instance returns an id, and its health check passes or fails after a configurable delay according to the version being deployed. The controller works against an interface so the fake can be swapped for the scheduler later.',
 E'1. Given current replicas N, max_surge and max_unavailable, start new-version instances in batches and stop old ones only after new ones pass health checks.\n2. Mark a new instance failed if it is not healthy within its start timeout (default 60 s) or restarts more than twice.\n3. If any batch fails, stop new instances and restore the old version to N replicas, then mark the deploy ROLLED_BACK with the reason.\n4. Capacity serving traffic never drops below N minus max_unavailable at any point.\n5. Emit a deploy event for each step so the dashboard log stream can show it.',
 330, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 60);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000006', 'A test records healthy instance count at every step and asserts it never drops below N minus max_unavailable.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000006', 'A crashing version triggers rollback, and the test ends with N healthy old-version instances.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000006', 'Tests run with a fake clock and complete in under a second.', 'MANUAL', 3);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000006', 'Make the controller resumable from stored state. The control plane restarts during deploys, and a half-finished rollout must continue, not start over.', 'SRE', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000006', 'PULL_REQUEST', 'Open a pull request with the controller, fake runtime and tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000006', 'TESTS_PASSING', 'go test ./... passes.');

-- KLN-222 (seq 70)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8009-500000000007', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8009-200000000003', '0c000000-0000-4000-8009-400000000002',
 'KLN-222: Hot-reload the edge route table without dropping requests',
 'Make the Rust edge proxy load its hostname-to-upstream route table from a file and swap it atomically when it changes, without affecting requests in flight.',
 'Every deploy changes upstream addresses. The edge currently restarts to pick up routes, dropping about 0.2% of requests in each region several hundred times a day. Customers see these as random 502s.',
 'Rust with Tokio and hyper. Routes are JSON: {"version", "routes": [{"host","upstreams":[{"addr","weight"}]}]}. Write two tiny upstream HTTP servers for tests. Watch the file, or reload on SIGHUP; the production version will subscribe to the event bus instead.',
 E'1. Proxy requests by Host header to an upstream picked by weighted random selection; unknown hosts get 404 with a Kiln error page.\n2. Load a new table, validate it fully, and swap it atomically; requests already in flight finish against the table they started with.\n3. Reject an invalid table (bad address, zero total weight, duplicate host) and keep serving the old one, logging why.\n4. Ignore a table whose version is not greater than the current one.\n5. Expose the active version at /__kiln/routes/version.',
 300, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 70);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000007', 'A load test sends requests continuously through 20 reloads and reports zero failed requests.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000007', 'An invalid table leaves the previous version active, proven by test.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000007', 'Weighted selection is tested statistically within a stated tolerance.', 'MANUAL', 3);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000007', 'Readers should never take a lock on the hot path. An atomically swapped Arc is the usual shape.', 'Staff Engineer', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000007', 'PULL_REQUEST', 'Open a pull request with the proxy changes and the reload load test.'),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000007', 'TESTS_PASSING', 'cargo test passes.');

-- KLN-226 (seq 80)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8009-500000000008', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8009-200000000001', '0c000000-0000-4000-8009-400000000001',
 'KLN-226: Autoscale on request concurrency with a stabilisation window',
 'Write the autoscaler decision function that sets replica counts from request concurrency, scaling up quickly and down slowly.',
 'The current autoscaler uses CPU, which lags for I/O-bound apps and flaps for bursty ones. One customer''s app scaled between 2 and 9 replicas 40 times in an hour, and per-second billing makes that flapping visible on their invoice.',
 'Go package in the control plane plus a simulator. Input each 10 seconds: in-flight requests per instance (from the edge), current replicas, and the app''s target concurrency, min and max. Replay concurrency series from CSV fixtures (steady, spike, sawtooth, slow ramp).',
 E'1. Desired replicas = ceil(total in-flight / target concurrency), clamped to min and max.\n2. Scale up immediately, by at most double the current replicas per step.\n3. Scale down only to the highest desired value seen over the last 5 minutes, and by at most 2 replicas per minute.\n4. If metrics are missing for more than 30 seconds, hold the current count.\n5. The simulator prints replicas over time and counts scale events and seconds over target for each fixture.',
 270, 'INTERMEDIATE', 'AVAILABLE', 'PUBLISHED', 80);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000008', 'On the sawtooth fixture the new policy makes fewer than a quarter of the scale events of the naive formula, shown in the PR.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000008', 'On the spike fixture replicas reach the needed count within two decision intervals.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000008', 'Missing metrics hold the replica count, covered by a test.', 'MANUAL', 3);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000008', 'Never scale to zero on missing data. An app that went quiet because the edge lost its metrics feed is not an idle app.', 'SRE', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000008', 'PULL_REQUEST', 'Open a pull request with the autoscaler, simulator and fixture results.'),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000008', 'TESTS_PASSING', 'go test ./... passes.');

-- KLN-231 (seq 90)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8009-500000000009', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8009-200000000003', '0c000000-0000-4000-8009-400000000002',
 'KLN-231: Cap per-tenant concurrency at the edge to contain noisy neighbours',
 'Add per-tenant concurrency limits and a short fair queue to the Rust edge proxy so one tenant''s spike cannot slow every other tenant.',
 'In 2022 one tenant''s load test slowed a whole region for three days. Every region now needs a guarantee that a tenant using its full limit cannot raise another tenant''s p99 latency by more than 10%.',
 'Rust edge proxy from KLN-222 or a fresh minimal proxy. Each route maps to a tenant id and plan (hobby: 50 concurrent requests, pro: 500, business: 2,000). Write a load generator with two tenants: one aggressive, one steady. The upstream is a stub server with a configurable delay.',
 E'1. Track in-flight requests per tenant with low-contention counters (sharded or atomic); no global mutex on the request path.\n2. When a tenant is at its limit, queue up to 100 requests for at most 2 seconds, then reject with 429 and a Retry-After header.\n3. Serve queued requests across tenants fairly, so a tenant with a deep queue cannot starve another tenant''s single waiting request.\n4. Export per-tenant metrics: in-flight, queued, rejected, queue wait.\n5. Limits are read from the route table and change on reload without resetting in-flight counts.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 90);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000009', 'The load test shows the steady tenant''s p99 within 10% of its solo baseline while the aggressive tenant is at its limit, with numbers in the PR.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000009', 'Counters return to zero after every request, including cancelled and timed-out ones, proven by a test.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000009', '429 responses include Retry-After and are counted in metrics.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000009', 'A limit change on reload applies to new requests without dropping in-flight ones.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000009', 'Decrement in a Drop guard. Every leaked permit we have had came from a client disconnecting mid-request.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000009', 'Hobby plans are where abuse comes from, but business plans are where a false 429 costs us a customer. Test both ends.', 'Product Manager', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000009', 'PULL_REQUEST', 'Open a pull request with the limiter, load generator and results.'),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000009', 'TESTS_PASSING', 'cargo test passes.');

-- KLN-235 (seq 100)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8009-500000000010', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8009-200000000004', '0c000000-0000-4000-8009-400000000001',
 'KLN-235: Aggregate metering events into invoice lines exactly once',
 'Build the metering consumer that aggregates usage from at-least-once, out-of-order events into invoice lines, with a watermark for closing hours and adjustments for late data.',
 'Billing errors are trust errors. With per-second billing, the stream carries about 40 million events a day, and the event bus redelivers some of them after every consumer restart. A customer must never be charged twice and every invoice line must trace back to its events.',
 'Go service in the control plane using KLN-204''s billable-seconds logic. Use PostgreSQL in Docker Compose. Replace the event bus with a file-backed fake that delivers events in shuffled order, redelivers a configurable share, and can crash the consumer at random points.',
 E'1. Store processed event ids and the aggregate update in the same transaction so a redelivered event is a no-op.\n2. Keep an hourly bucket open until a watermark (latest event time minus 15 minutes) passes it, then close it into an invoice line.\n3. Events arriving after their hour is closed produce an adjustment line linked to the original, never a change to a closed line.\n4. Commit the bus offset only after the database commit.\n5. Provide a reconciliation query that recomputes totals from raw events and compares them with invoice lines.',
 450, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 100);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000010', 'A chaos test with 20% redelivery and random crashes ends with invoice totals equal to the reconciliation query.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000010', 'A late event creates an adjustment line and leaves the closed line unchanged.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000010', 'The processed-ids table has a retention plan described in the PR.', 'MANUAL', 3);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000010', 'Exactly-once is at-least-once delivery plus idempotent effects. Put the proof in the transaction boundary, not in the bus.', 'Staff Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000010', 'Finance closes the month on the 2nd. Adjustments after that go to next month''s invoice, so model the line''s billing period separately from its usage hour.', 'Finance Lead', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000010', 'PULL_REQUEST', 'Open a pull request with the consumer, fake bus and chaos test.'),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000010', 'TESTS_PASSING', 'The test suite, including the chaos test, passes.');

-- KLN-238 (seq 110)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8009-500000000011', 'c0000000-0000-0000-0000-000000000001', '0c000000-0000-4000-8009-200000000001', '0c000000-0000-4000-8009-400000000001',
 'KLN-238: Plan point-in-time restores for Kiln Postgres and detect WAL gaps',
 'Write the restore planner that, given a target time, picks a base backup and the WAL segments to replay, and refuses when the WAL chain has a gap.',
 'A restore is the moment a customer trusts Kiln Postgres or leaves. Restores today are planned by hand by an on-call engineer, and twice a restore was started from a backup whose WAL chain had a gap, which was only discovered an hour into replay.',
 'Go package and CLI in the control plane. Input is a backup catalogue as JSON: base backups {"id","timeline","start_lsn","end_lsn","finished_at"} and archived WAL segments {"timeline","segment_name","start_lsn","end_lsn","archived_at"}, plus timeline history entries recording where each timeline branched. No PostgreSQL instance is needed; LSNs are 64-bit positions written as X/Y.',
 E'1. Parse and compare LSNs correctly, including across the 32-bit boundary.\n2. For a target time, choose the latest base backup finished before it on the target''s timeline ancestry, then the contiguous WAL segments from the backup''s start LSN to a segment archived after the target.\n3. Follow timeline switches using the history entries.\n4. If any segment is missing in the chain, return an error naming the first missing segment and the latest restorable time.\n5. Report an estimate of bytes to replay so the dashboard can show restore duration.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 110);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000011', 'Tests cover a simple restore, a restore across a timeline switch, and a gap that names the missing segment.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000011', 'LSN parsing and comparison have table-driven tests including values above 0/FFFFFFFF.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000011', 'The latest restorable time is reported when the requested time is not reachable.', 'MANUAL', 3);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000011', 'Refuse early and precisely. An hour of replay that fails at the end is worse than an immediate "you can restore to 14:02:11 at the latest".', 'Database Engineer', 1);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000011', 'PULL_REQUEST', 'Open a pull request with the planner, CLI and catalogue fixtures.'),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000011', 'TESTS_PASSING', 'go test ./... passes.');

-- KLN-242 (seq 120)
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status, publication, sequence) VALUES
('0c000000-0000-4000-8009-500000000012', 'c0000000-0000-0000-0000-000000000003', '0c000000-0000-4000-8009-200000000002', '0c000000-0000-4000-8009-400000000003',
 'KLN-242: Enforce tenant isolation in the dashboard API with row-level security',
 'Move tenant isolation in the dashboard API from application WHERE clauses into PostgreSQL row-level security, so a missed filter cannot leak another team''s data.',
 'The dashboard API has about 140 queries, each filtering by team_id by hand. A security review found one that did not, on an endpoint that was not yet released. Kiln''s constraints treat cross-tenant access as a SEV_1, so isolation must not depend on every engineer remembering a filter.',
 'TypeScript on Fastify with PostgreSQL in Docker Compose. Tables: teams, apps, deploys, env_vars (secret values encrypted), usage. Authentication is stubbed with a signed header carrying user and team id. The API connects as a role that is not the table owner.',
 E'1. Enable row-level security on every tenant table with policies based on a per-transaction setting (for example app.team_id), and force it for the API role.\n2. Set the setting with SET LOCAL at the start of each request''s transaction from the authenticated team; a request without one sees no rows.\n3. Make sure pooled connections never carry one request''s team into another.\n4. Add a test helper that runs every route as team A against data owned by team B and asserts nothing is returned or changed.\n5. Document how admin and background jobs bypass RLS, and keep that path separate from request handling.',
 420, 'ADVANCED', 'AVAILABLE', 'PUBLISHED', 120);
INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000012', 'A deliberately unfiltered query in a test still returns only the current team''s rows.', 'MANUAL', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000012', 'The cross-tenant test covers every route automatically, so new routes are covered without editing the test.', 'MANUAL', 2),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000012', 'A test runs two requests for different teams on one pooled connection and shows no leakage.', 'MANUAL', 3),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000012', 'Migrations create the policies, and the PR explains why the API role cannot bypass them.', 'MANUAL', 4);
INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000012', 'SET without LOCAL survives the transaction and follows the connection back into the pool. That is the bug to design against.', 'Security Engineer', 1),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000012', 'Check the query plans for the usage table; policies add a predicate, and we want it to use the team_id index.', 'Database Engineer', 2);
INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000012', 'PULL_REQUEST', 'Open a pull request with the migrations, request wiring and isolation tests.'),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000012', 'ARCHITECTURE_REVIEW', 'Include a short design note on the bypass path for admin and background jobs.'),
(gen_random_uuid(), '0c000000-0000-4000-8009-500000000012', 'TESTS_PASSING', 'The test suite passes.');

-- ---------------------------------------------------------------------------------------------
-- Incidents
-- ---------------------------------------------------------------------------------------------
INSERT INTO incident_scenarios (id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication) VALUES
('0c000000-0000-4000-8009-600000000001', '0c000000-0000-4000-8009-000000000001', '0c000000-0000-4000-8009-300000000001',
 'Successful deploys are serving old code',
 'DEPLOYMENT_REGRESSION', 'SEV_2',
 'Since mid-morning, customers report that deploys finish successfully and fast, but their apps still run the previous version. Redeploying does not help. Support has 47 tickets in two hours. Build success rate and build queue look normal.',
 'Customers in every region are shipping fixes that never reach production, including at least one security fix. Trust in deploys is the core product. About 1,900 deploys completed since 09:40 may be serving stale code.',
 'Build cache release v0.19.0 at 09:40 simplified cache key derivation to hash only the instruction text and parent layer. For COPY steps, the content of the copied files is no longer part of the key, so "COPY . /app" gets a cache hit whenever the instruction text is unchanged, and the previously built layer containing the old source is reused. Every later step is also a hit, so the image is identical to the previous one.',
 'Roll back the build cache to v0.18.4, or disable cache reads for COPY steps, then purge or re-key layers written by v0.19.0. Rebuild affected apps without cache: list deploys since 09:40 whose image digest equals the previous deploy''s digest despite a different commit, and trigger rebuilds for them, notifying those customers.',
 '0c000000-0000-4000-8009-500000000005',
 'Treat a sudden improvement in a metric as a possible symptom. Read build logs step by step to find where a cache hit should have been a miss. Correlate a cache change with identical image digests for different commits. Plan remediation for already-affected customers, not only the fix.',
 'PUBLISHED');
INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8009-600000000001', 'METRICS', 'Build pipeline dashboard (07:00 to 12:00 UTC+2)',
E'                     07:00-09:30   09:45-12:00\nBuild success rate   97.8%         98.4%\nLayer cache hit rate 71%           98%\nMedian build time    74 s          19 s\nBuild queue wait p95 6 s           4 s\nImage push bytes/min 3.1 GB        0.2 GB\nObject storage p99   41 ms         38 ms', 1),
('0c000000-0000-4000-8009-600000000001', 'LOGS', 'Build log for app quarry-api, deploy d-88f2 (commit 4e1a9c0)',
E'10:52:11 step 1/6 FROM base/node:20@sha256:9b1e...   CACHED key=7f30c1\n10:52:11 step 2/6 WORKDIR /app                        CACHED key=a2d94e\n10:52:11 step 3/6 COPY package.json package-lock.json ./   CACHED key=5c01aa\n10:52:11 step 4/6 RUN npm ci                          CACHED key=e8b712\n10:52:11 step 5/6 COPY . /app                          CACHED key=19fd03\n10:52:12 step 6/6 RUN npm run build                   CACHED key=c6a077\n10:52:12 image sha256:d41f0e... (unchanged from deploy d-88e7, commit 8b02f71)\n10:52:13 deploy d-88f2 rolled out 3/3 instances healthy\n\ngit diff 8b02f71..4e1a9c0 --stat:  src/routes/orders.ts | 14 +++++++---', 2),
('0c000000-0000-4000-8009-600000000001', 'DEPLOYMENT_HISTORY', 'Recent platform deployments',
E'09:40  build-cache      v0.19.0  "Simplify cache key derivation: hash step text and parent key; drop per-file walk to cut key time by 3 s"  SUCCESS\n09:05  edge-router      v4.12.1  "Route table hot reload: log version on swap"  SUCCESS\nYesterday 16:30  control-plane  v7.3.0  "Rolling deploy events in dashboard log stream"  SUCCESS\nYesterday 11:10  build-workers  v2.8.2  "Upgrade base images"  SUCCESS', 3),
('0c000000-0000-4000-8009-600000000001', 'QUEUE_INFO', 'Build job queue (JetStream stream builds.requested)',
E'Pending: 3    Ack pending: 11    Redelivered (last hour): 0\nConsumers: 24 build workers, all active\nOldest pending message age: 2.4 s', 4);

INSERT INTO incident_scenarios (id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives, publication) VALUES
('0c000000-0000-4000-8009-600000000002', '0c000000-0000-4000-8009-000000000001', '0c000000-0000-4000-8009-300000000001',
 'Instances stuck in starting state in the Cairo region',
 'RESOURCE_EXHAUSTION', 'SEV_2',
 'In cai1, about 30% of new instances stay in STARTING and fail after 5 minutes. Autoscaling cannot add capacity and deploys roll back. Node CPU and memory dashboards show plenty of headroom. Other regions are unaffected.',
 'Around 600 apps in cai1 cannot scale up or deploy. Several customers with traffic peaks are serving errors from overloaded existing instances. Rolling deploys are rolling back, so fixes are blocked.',
 'A scheduler configuration change raised max_instances_per_node in cai1 from 40 to 110 to pack small "micro" instances more densely. Each worker node has a /26 pod address range, which provides 62 usable addresses. The scheduler places instances on nodes that already have 62 instances because it only checks the new limit, CPU and memory, and the node agent then fails to allocate a network address, so the instance never becomes healthy.',
 'Revert max_instances_per_node in cai1 to 40 (or at most 60) so the scheduler stops placing onto full nodes, then reschedule the stuck instances; cordon nodes at 62 instances until they drain. Do not add nodes as the main fix: new nodes help only until they also fill to 62.',
 '0c000000-0000-4000-8009-500000000004',
 'Look beyond CPU and memory for exhausted resources. Connect a specific node agent error to a scheduling limit. Use per-node counts to confirm a hypothesis. Recognise that a config change can be a deployment regression.',
 'PUBLISHED');
INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('0c000000-0000-4000-8009-600000000002', 'METRICS', 'cai1 worker pool (last 3 hours)',
E'Nodes: 84 ready, 0 not ready\nCPU allocated (pool avg): 52%    CPU used: 31%\nMemory allocated (pool avg): 58%  Memory used: 44%\nInstances STARTING > 5 min: 0 -> 412 (from 13:20)\nInstance start failures by reason: start_timeout 97%, oom 1%, image_pull 2%\nImage pull p95: 3.2 s (normal)', 1),
('0c000000-0000-4000-8009-600000000002', 'LOGS', 'Node agent log, node cai1-w-0317',
E'13:41:07 INFO  start instance i-7d0a app=app_51c2 size=micro\n13:41:07 INFO  image present locally sha256:22c1...\n13:41:07 ERROR network setup failed for i-7d0a: failed to allocate address: range 10.42.17.0/26 exhausted (62/62 in use)\n13:41:07 WARN  instance i-7d0a will retry network setup in 10s\n13:41:17 ERROR network setup failed for i-7d0a: failed to allocate address: range 10.42.17.0/26 exhausted (62/62 in use)\n13:46:07 ERROR instance i-7d0a start_timeout after 300s, reporting FAILED', 2),
('0c000000-0000-4000-8009-600000000002', 'DEPLOYMENT_HISTORY', 'Recent changes in cai1',
E'13:15  scheduler-config  cai1  "max_instances_per_node: 40 -> 110 to improve packing for micro instances (Denser Scheduling initiative)"  APPLIED\n12:50  node-image        cai1  "Kernel security update, rolling restart of 6 nodes"  SUCCESS\nYesterday 09:00  autoscaler  all regions  "Concurrency-based policy enabled for 10% of apps"  SUCCESS', 3),
('0c000000-0000-4000-8009-600000000002', 'DATABASE_INFO', 'Instances per node in cai1 (state store)',
E'SELECT n.id, count(i.*) AS instances, n.max_instances\nFROM nodes n LEFT JOIN instances i ON i.node_id = n.id AND i.state IN (''RUNNING'',''STARTING'')\nWHERE n.region = ''cai1'' GROUP BY n.id, n.max_instances ORDER BY instances DESC LIMIT 6;\n\n id            | instances | max_instances\n---------------+-----------+--------------\n cai1-w-0317   |        71 |           110\n cai1-w-0322   |        69 |           110\n cai1-w-0298   |        66 |           110\n cai1-w-0340   |        64 |           110\n cai1-w-0301   |        62 |           110\n cai1-w-0277   |        58 |           110\n\nSELECT count(*) FROM instances WHERE state = ''STARTING'' AND node_id IN (nodes with >= 62 RUNNING)  -> 409 of 412', 4);

-- ---------------------------------------------------------------------------------------------
-- Architecture decision
-- ---------------------------------------------------------------------------------------------
INSERT INTO decision_scenarios (id, company_id, title, category, business_context, engineering_context, problem,
    current_architecture, constraints, available_evidence, decision_options, affected_systems, relevant_competencies,
    difficulty, industry, publication) VALUES
('0c000000-0000-4000-8009-700000000001', '0c000000-0000-4000-8009-000000000001',
 'How strongly to isolate untrusted customer workloads',
 'SECURITY',
 'Kiln runs code from 3,200 teams on shared worker nodes, and it has just signed its first customers in regulated industries who ask how their apps are isolated from other tenants. A free hobby tier is planned, which will bring anonymous sign-ups and with them crypto-mining and abuse attempts.',
 'Customer apps run as Linux containers on shared worker nodes with user namespaces, a seccomp profile, dropped capabilities and read-only root filesystems. The node kernel is shared by every tenant on the node. Builds already run in rootless containers on separate build nodes.',
 'A single kernel vulnerability exploitable from a container would expose every tenant on that node. The team must decide what isolation boundary customer workloads get before launching the free tier, balancing security against cold-start time, density and cost.',
 'Edge Router -> worker nodes (shared kernel, about 40 instances per node) running customer containers. Scheduler places instances by CPU, memory and instance slots. Node agent sets up namespaces, cgroups and networking.',
 'Cold start for a scaled-from-zero app must stay under 1 second at p95. Node count may grow by at most 20% for the same workload. The team has two engineers with kernel and virtualisation experience. The free tier launches in four months. Existing customer images must keep working unchanged.',
 'Current cold start p95: 420 ms. Average instances per node: 40, memory overhead per instance: 18 MiB. Kernel vulnerabilities rated container-escape in the last two years on our kernel line: 3. Measured on a test node: user-space kernel sandbox adds 190 ms cold start and 15 to 30% syscall-heavy overhead; lightweight microVM adds 280 ms cold start and about 35 MiB memory per instance. Share of instances on business plans: 12%.',
 '[{"id":"harden_containers","label":"Harden shared-kernel containers","summary":"Keep containers, tighten seccomp and LSM profiles, patch kernels faster, and isolate the free tier onto its own node pool."},{"id":"userspace_kernel","label":"User-space kernel sandbox","summary":"Run every instance under a sandbox that intercepts system calls, keeping container images and density close to today."},{"id":"microvm","label":"Lightweight microVM per instance","summary":"Give each instance its own guest kernel in a minimal virtual machine, accepting memory overhead and slower cold starts."},{"id":"tiered","label":"Isolation by plan tier","summary":"MicroVMs for free and hobby workloads, hardened containers on dedicated node pools for paid teams that opt in."}]',
 'Scheduler, Node Agent, Edge Router, Build Workers, Billing',
 'SYSTEM_DESIGN,SECURITY,TRADE_OFF_REASONING,RELIABILITY',
 'SENIOR',
 'CLOUD_INFRASTRUCTURE',
 'PUBLISHED');
