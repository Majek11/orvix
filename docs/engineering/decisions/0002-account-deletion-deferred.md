# ADR 0002 — Account deletion is deferred

- **Status:** Accepted (product decision, 2026-10-18)

## Decision

No account-deletion feature in this release: no endpoint, no UI, and no migration that changes
deletion behaviour. Deletion requests are handled by email (as the privacy policy says) and
processed manually, following the strategy below, once it is implemented.

## Why it cannot be done casually

The foreign keys (inspected on a fresh PostgreSQL 16 with V1–V38 applied, 2026-10-18) cascade from
`users` into data that belongs to **other** people:

| FK | On delete | Effect on other users |
|---|---|---|
| `reviews.reviewer_id` | CASCADE | Deleting a reviewer erases feedback on other engineers' submissions |
| `decision_reviews.reviewer_id` | CASCADE | Same, for ADR reviews |
| `session_discussion_points / session_technical_decisions / session_action_items.created_by` | CASCADE | Erases one participant's contributions to a workspace shared with the other |
| `mentor_profiles.user_id` → `booked_mentor_sessions.mentor_id` | CASCADE → CASCADE | Deleting a mentor erases engineers' sessions, workspaces and Meet state |
| `booked_mentor_sessions.engineer_id` | CASCADE | Erases the mentor's private notes for that session |
| `session_mentor_private_notes.mentor_id` | CASCADE | (mentor's own notes) |

Already safe (SET NULL): `audit_logs`, `engineering_reviews.reviewer_id`,
`mentor_profiles.reviewed_by`, `session_action_items.assignee_id`, `work_repository_links.claimed_by`.

The other 25 CASCADE references point at the user's own data (submissions, tokens, progress,
incidents, GitHub connection...), which deletion should remove.

## Guard in place

- No application code deletes users (checked: no `userRepository.delete*` in production code;
  `AdminController` can list users and change roles only).
- **Operators must not run `DELETE FROM users`** on production. The runbook says so. A DB trigger
  that blocks it was considered, but not added yet: the test suite cleans up through repository
  deletes, and the trigger belongs in the deletion design below.

## Future strategy (to design and review before building)

1. **Anonymise, don't delete, shared authorship.** Replace the user row with a tombstone
   (`deleted_at`, email → random `deleted-<id>@invalid`, names → null, password and tokens
   cleared, `token_version` bumped). Reviews, ADR reviews and workspace items stay, attributed to
   "Former member".
2. **Change the shared-content FKs to `SET NULL` or keep them pointing at the tombstone.** The
   shared-content rows in the table above must not cascade.
3. **Delete truly personal data:** submissions and their reviews (they are about the user's own
   work), reflections, progress, GitHub connection and tokens, incidents, analytics, timeline.
4. **Mentor sessions:** keep the engineer's copy of past sessions (anonymised mentor). Future
   sessions are cancelled and both parties notified.
5. **Audit:** keep `audit_logs` with `user_id` set to null and a deletion event.
6. **Privacy:** state the retention of backups (Neon point-in-time history) in the privacy policy;
   deleted data disappears from backups when the retention window expires.
7. Add a DB guard (trigger) that refuses hard deletes of `users` outside the deletion procedure,
   and integration tests proving other users' content survives.
