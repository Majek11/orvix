-- Migrate PayFlow Tasks to Work Assignments
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status) VALUES
('b1000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 
'TASK-241: Implement Idempotency Protection', 
'Ensure payment API handles duplicate requests gracefully.',
'Merchants are reporting duplicate charges when their point-of-sale systems experience network drops and retry the same checkout request.', 
'The /api/v1/charge endpoint currently inserts a new record into the transactions table on every request. It does not inspect the incoming Idempotency-Key header.', 
'1. Requests with a previously seen Idempotency-Key within 24 hours return the original response without double charging. 2. Concurrent identical requests must not create race conditions.', 
60, 'Intermediate', 'AVAILABLE'),
('b1000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 
'TASK-242: Improve Transaction State Handling', 
'Fix bug where interrupted transactions stay in PENDING state indefinitely.',
'Transactions that get interrupted midway (e.g. server crash) are stuck in a PENDING state indefinitely, locking up merchant funds.', 
'We rely on synchronous HTTP calls to banking partners. If the JVM dies while waiting, the DB transaction rolls back but the logical state remains PENDING.', 
'1. Build a reconciliation cron job that sweeps PENDING transactions older than 15 minutes. 2. Query the banking partner API to verify true status. 3. Update local DB safely.', 
60, 'Advanced', 'AVAILABLE');
