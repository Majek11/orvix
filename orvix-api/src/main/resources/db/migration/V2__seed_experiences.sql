INSERT INTO experiences (id, title, prompt, created_at) VALUES 
('a83d47d4-07e3-4f91-8eb7-91a03e670d9a', 'Database CPU Maxed Out', 'The database CPU is hitting 100% capacity. After an initial investigation, you discover that multiple upstream microservices are attempting to write unstructured logs directly to the main transactional Postgres database using an un-indexed JSONB column.

The business needs the system online immediately to process incoming registrations. You have 1 hour to design a mitigation strategy to stabilize the CPU, and 1 week to architect a permanent fix for the logging infrastructure.', CURRENT_TIMESTAMP),
('c728cf0c-f3c4-4b52-b131-7bc9f1c75b8a', 'Distributed Transaction Failure', 'A user just paid for an order, but the inventory service failed to deduct the item. The user’s credit card was charged, but the order is stuck in a "pending" state. 

Design a saga pattern or outbox pattern to resolve this inconsistency and ensure it doesn’t happen again.', CURRENT_TIMESTAMP);
