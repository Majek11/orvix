# ADR 0001 — Curated mentors (approval required)

- **Status:** Accepted (product decision, 2026-10-18)
- **Implemented in:** V37, `MentorApprovalService`, `MentorApprovalController`, `HumanMentorshipService`

## Context

Mentors see what engineers share in a booked session: the challenge, the submission, its reviews.
Until now any account could publish a mentor profile and be booked.

## Decision

A mentor profile is discoverable and bookable only when the mentor has published it **and** an
administrator has approved it.

| State | Set by | Discoverable / bookable |
|---|---|---|
| `PENDING` | default for new profiles; re-review after material edits | no (owner and admins only) |
| `APPROVED` | admin | yes, if published and a scheduling link is connected |
| `REJECTED` | admin, with a reason shown to the mentor | no; editing resubmits it (→ PENDING) |
| `SUSPENDED` | admin, with a reason | no; only an admin can reinstate it |

- **Authority:** only users whose **database** role is `ADMIN` can list, approve, reject or suspend
  (`/api/v1/admin/mentors/**`). The rule is checked in the service as well as by `@PreAuthorize`.
  Admins may approve their own profile. That is audited, and admins hold the authority anyway.
- **No bypass:** the approval fields are never read from a request body, so extra JSON fields are
  ignored. Role changes need an admin, and admins cannot change their own role. Tests:
  `MentorApprovalIntegrationTest`.
- **Re-approval policy:** an approved profile returns to `PENDING` when a claim an admin vetted
  changes: headline, company, role, years of experience, or the scheduling link (engineers are sent
  there). Bio, topics and the publish toggle do not trigger review.
- **Existing data:** V37 sets **every existing profile to PENDING**. Nothing is auto-approved,
  because before this change any account could publish itself. Existing booked sessions continue
  to work; only new discovery and new bookings require approval.

## Approving the first real mentors (after deployment)

1. Make sure at least one trusted account has the `ADMIN` role. Until an admin UI exists, set it
   once in the Neon SQL editor:
   `UPDATE users SET role = 'ADMIN', token_version = token_version + 1 WHERE email = '<you>';`
2. Each mentor creates their profile under **Mentor and reviewer tools → Scheduling**, publishes
   it and connects their scheduling link. It shows "Pending review".
3. The admin opens **Mentor and reviewer tools → Mentor approvals** (`/admin/mentors`), checks each
   profile (identity, company, link), then approves it or rejects it with a reason.

## Local development

`scripts/dev/make-admin.sh <email>` promotes an account in the **local docker** database only (it
refuses any other target). `scripts/e2e/seed.py` uses it to create an approved test mentor.

## Consequences

- Booking volume is limited by admin throughput, which is intended at this stage.
- There is no admin notification for new pending profiles yet; admins check the queue.
