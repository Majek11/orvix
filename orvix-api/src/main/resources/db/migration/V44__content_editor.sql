-- Admin content editor: a publication lifecycle for authored content, ticket ordering, and a
-- sequence of tickets per engineer (previously an engineer only ever received one ticket).
--
-- publication: DRAFT (admins only), PUBLISHED (engineers see it), ARCHIVED (hidden from lists and
-- never assigned again, but engineers who already started it can finish). Existing rows are live,
-- so they default to PUBLISHED. Content with per-user progress is archived, never deleted.

ALTER TABLE work_assignments
    ADD COLUMN publication VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED',
    ADD COLUMN sequence INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN updated_at TIMESTAMP,
    ADD CONSTRAINT work_assignments_publication_check CHECK (publication IN ('DRAFT', 'PUBLISHED', 'ARCHIVED'));

-- Keep today's order: new engineers got tickets in id order.
UPDATE work_assignments wa SET sequence = ordered.rn * 10
FROM (SELECT id, row_number() OVER (ORDER BY id) AS rn FROM work_assignments) ordered
WHERE wa.id = ordered.id;

-- Seeds mixed 'HARD', 'Intermediate' and 'Advanced'; the editor offers these three levels.
UPDATE work_assignments SET difficulty = 'ADVANCED' WHERE upper(difficulty) IN ('HARD', 'ADVANCED');
UPDATE work_assignments SET difficulty = 'INTERMEDIATE' WHERE upper(difficulty) IN ('MEDIUM', 'INTERMEDIATE');
UPDATE work_assignments SET difficulty = 'BEGINNER' WHERE upper(difficulty) IN ('EASY', 'BEGINNER');

ALTER TABLE experiences
    ADD COLUMN publication VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED',
    ADD COLUMN updated_at TIMESTAMP,
    ADD CONSTRAINT experiences_publication_check CHECK (publication IN ('DRAFT', 'PUBLISHED', 'ARCHIVED'));

ALTER TABLE incident_scenarios
    ADD COLUMN publication VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED',
    ADD COLUMN updated_at TIMESTAMPTZ,
    ADD CONSTRAINT incident_scenarios_publication_check CHECK (publication IN ('DRAFT', 'PUBLISHED', 'ARCHIVED'));

ALTER TABLE decision_scenarios
    ADD COLUMN publication VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED',
    ADD COLUMN updated_at TIMESTAMPTZ,
    ADD CONSTRAINT decision_scenarios_publication_check CHECK (publication IN ('DRAFT', 'PUBLISHED', 'ARCHIVED'));

-- Engineers now move through several tickets: finished ones become COMPLETED, exactly one is ACTIVE.
ALTER TABLE engineer_assignments ADD COLUMN completed_at TIMESTAMP;

-- Code always assumed one assignment per user but nothing enforced it; keep the newest as ACTIVE.
UPDATE engineer_assignments ea SET status = 'COMPLETED', completed_at = CURRENT_TIMESTAMP
WHERE ea.status = 'ACTIVE' AND EXISTS (
    SELECT 1 FROM engineer_assignments newer
    WHERE newer.user_id = ea.user_id AND newer.status = 'ACTIVE'
      AND (newer.assigned_at > ea.assigned_at OR (newer.assigned_at = ea.assigned_at AND newer.id > ea.id)));

CREATE UNIQUE INDEX engineer_assignments_one_active ON engineer_assignments (user_id) WHERE status = 'ACTIVE';
CREATE INDEX work_assignments_sequence ON work_assignments (publication, sequence);
