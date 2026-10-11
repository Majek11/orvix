-- V24__add_id_to_prerequisites.sql
-- Adds a surrogate UUID primary key to experience_scenario_prerequisites.
-- The table was created in V23 with a composite PK (scenario_id, competency_key),
-- but the JPA entity declares a single @Id UUID field. This migration reconciles
-- the schema with the entity model without altering existing data or constraints.

ALTER TABLE experience_scenario_prerequisites
    ADD COLUMN id UUID NOT NULL DEFAULT gen_random_uuid();
