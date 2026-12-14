# Orvix

<img src="orvix-web/public/icon-192.png" alt="Orvix logo" width="56" height="56">

**Practical software engineering experience through simulated workplaces.**

Join a fictional engineering team, work through sprint tickets, submit pull requests for review, and build a record of the work you’ve done. Orvix also offers incident investigations, architecture exercises, and mentorship.

[Live application](https://useorvix.site/) · [Local development guide](docs/engineering/LOCAL_DEVELOPMENT.md) · [Meet engineering notes](docs/engineering/ORVIX_MEET.md) · [Deployment runbook](docs/engineering/DEPLOYMENT_RUNBOOK.md)

![Next.js 16.4.2](https://img.shields.io/badge/Next.js-16.4.2-171717) ![Java 21](https://img.shields.io/badge/Java-21-3b4759) ![PostgreSQL 16 local](https://img.shields.io/badge/PostgreSQL-16%20local-35648a)

## Contents

- [About Orvix](#about-orvix) and [why I built it](#why-i-built-orvix)
- [Core capabilities](#core-capabilities) and [how Orvix works](#how-orvix-works)
- [System architecture](#system-architecture) and [technology stack](#technology-stack)
- [Engineering highlights](#engineering-highlights) and [Orvix Meet](#orvix-meet)
- [Repository navigation](#repository-navigation) and [where to start reading the code](#where-to-start-reading-the-code)
- [Local development](#local-development), [configuration](#configuration), and [API and integrations](#api-and-integrations)
- [Security and reliability](#security-and-reliability), [testing](#testing-and-quality-assurance), and [deployment](#deployment-and-infrastructure)
- [Engineering decisions](#engineering-decisions-and-trade-offs), [project status](#project-status-and-roadmap), [contributing](#contributing), and [author](#author)

## About Orvix

Orvix is for developers who can write software and want practice working within an engineering team. A course can teach a language or framework while leaving little room to read an unfamiliar codebase, interpret a ticket, trade off competing requirements, or revise a change after review.

Orvix puts those activities in the context of fictional companies. Each company gives work a product, team, and technical setting. Tickets establish what a change needs to accomplish, GitHub hosts the implementation, and reviews and competency evidence give engineers a way to see how their work develops over time.

## Why I built Orvix

As a software engineer and software engineering educator, I saw a gap between learning to program and understanding what engineers do on a team. I built Orvix to give developers repeated practice reading context, making changes under constraints, responding to feedback, and explaining engineering decisions.

## Core capabilities

| Area | What engineers and operators can do |
| --- | --- |
| Accounts and onboarding | Sign up, verify an email address, recover a password, or sign in with GitHub. Onboarding uses the engineer’s profile to recommend a simulated company and provision initial work. |
| Company and sprint work | Explore tracks and fictional companies, including their products, teams, and architecture. Work through assigned sprint tickets with acceptance criteria and a workspace that tracks the linked repository, pull request, and review state. |
| GitHub and code review | Connect a GitHub account, create a starter repository where supported, inspect check results, and submit a pull request. Authorized reviewers can approve work or request changes. Eligible peers can give advisory feedback on pull requests whose authors opt in. |
| Engineering judgment | Work through engineering experiences, investigate simulated incidents with supplied artifacts, and record architectural decisions. |
| Progress and portfolio | See competency evidence, progression, recommendations, timelines, and outcomes. Engineers can opt in to a public record of verified platform work. |
| Mentorship | Discover approved mentors, book sessions, and use Orvix Meet when LiveKit is enabled. The optional Claude mentor uses assignment and review context to give hints and ask questions. |
| Billing and operations | Paystack adapters support Pro subscriptions and paid mentor bookings. Administrators can review mentor applications, manage users and sessions, inspect audit and funnel data, and publish company, ticket, scenario, incident, and decision content. |

GitHub, LiveKit, Anthropic, and Paystack depend on provider configuration. See [project status](#project-status-and-roadmap) for the evidence behind each integration.

## How Orvix works

```mermaid
flowchart TD
    A["Verify an email account or sign in with GitHub"] --> B["Complete onboarding"]
    B --> C["Join a simulated company and receive a ticket"]
    C --> D["Read the brief and implement in GitHub"]
    D --> E["Link a pull request in the workspace"]
    E --> F["Check acceptance criteria and request review"]
    F --> G{"Reviewer decision"}
    G -->|Changes requested| D
    G -->|Approved| H["Ticket eligible for completion"]
    E -->|Merge recorded| H
    H --> I["Start the next available ticket"]
    G -->|Competency evaluation| J["Add evidence and assess progression"]
```

Onboarding gives each engineer an assignment tied to shared catalogue content. A failed starter check gives the engineer a criterion to investigate before review. Reviewers can return work for revision, and peers can leave advisory comments when the author requests them. The next-ticket service accepts an approved review or a recorded merge, retains the completed assignment and its history, and gives the engineer the next available published ticket in the company. Competency evidence and progression have their own rules. [Onboarding](orvix-api/src/main/java/com/orvix/api/simulation/onboarding/service/OnboardingService.java) · [Next ticket](orvix-api/src/main/java/com/orvix/api/simulation/assignment/service/NextTicketService.java) · [Progression](orvix-api/src/main/java/com/orvix/api/competency/service/ProgressionService.java)

## System architecture

Orvix has two application runtimes. Next.js renders the web application and provides a backend-for-frontend (BFF). A single Spring Boot API is organized by domain, with controllers, services, and Spring Data repositories. PostgreSQL stores accounts, catalogue content, assignments, reviews, competency evidence, bookings, and billing state. Flyway manages schema and catalogue migrations.

```mermaid
flowchart LR
    Browser["Browser"]
    subgraph Orvix["Orvix application boundary"]
        Web["Next.js web app and BFF"]
        API["Spring Boot REST API and scheduled jobs"]
        DB[("PostgreSQL")]
        Web -->|"HTTPS REST"| API
        API -->|"JDBC and Flyway"| DB
    end
    subgraph Providers["External services"]
        GitHub["GitHub"]
        Media["LiveKit"]
        Billing["Paystack"]
        Scheduling["Calendly"]
        AI["Anthropic"]
        Mail["SMTP provider"]
    end
    Browser -->|"HTTPS and cookies"| Web
    Browser <-->|"WebRTC and signaling"| Media
    API <-->|"OAuth, REST and hooks"| GitHub
    API <-->|"Room API and hooks"| Media
    API <-->|"Payment API and hooks"| Billing
    Scheduling -->|"Signed events"| API
    API -->|"HTTPS"| AI
    API -->|"SMTP"| Mail
```

The BFF keeps browser sessions in HTTP-only cookies and exchanges them for API credentials server-side. The API decides access to domain resources and handles provider callbacks. The browser connects directly to LiveKit once the API grants room access. Spring scheduling runs meeting reconciliation and unpaid-booking expiry inside the API process. The domain-oriented monolith keeps related changes within one database transaction and keeps service deployment simple. Provider calls still need their own retry, timeout, and recovery logic.

## Technology stack

| Area | Technologies and purpose |
| --- | --- |
| Frontend | Next.js 16.4.2 App Router, React 19.2.4, TypeScript 5.9.3, and Tailwind CSS 4.3.3 for product routes, interactive UI, and the server-side BFF. |
| Backend | Java 21 and Spring Boot 3.4.13 for REST, validation, domain services, and scheduled jobs. |
| Database | PostgreSQL 16 in the local stack, Spring Data JPA for persistence, and Flyway for versioned migrations. |
| Authentication and security | Spring Security and BCrypt, JJWT 0.12.5 for JWTs, and Bucket4j for API rate limiting. |
| Real-time communication | LiveKit JS client 2.22.3, Java server SDK 0.16.0, and a local LiveKit 1.13.7 SFU for WebRTC media and room data. |
| External integrations | GitHub OAuth, REST APIs and Actions, Calendly webhooks, Paystack, Anthropic Java SDK 2.69.0, SMTP, and optional Sentry. |
| Testing | JUnit, Spring Boot Test, Testcontainers, and Python Playwright browser journeys. |
| Infrastructure | Docker and Compose, Vercel web hosting, and a Render Blueprint for the API with Neon PostgreSQL specified in the runbook. |
| Developer tooling | Maven Wrapper 3.9.16, npm with a checked-in lockfile, TypeScript, and ESLint. |

[Web manifest](orvix-web/package.json) · [Resolved web versions](orvix-web/package-lock.json) · [Maven configuration](orvix-api/pom.xml) · [Local services](orvix-api/docker-compose.yml)

## Engineering highlights

### Session lifecycle across a browser and an API

A single page can make several authenticated requests as its access token expires, and separate tabs can refresh concurrently. The BFF renews the session server-side and retries the upstream request once. The API persists refresh-token digests, rotates tokens, tolerates a short concurrency window, and revokes the token family on later replay. The grace window reduces accidental logouts during ordinary concurrent browsing. The backend lifecycle suite and BFF browser script cover rotation, revocation, cookie handling, and expiry. [BFF route](orvix-web/src/app/api/backend/%5B...path%5D/route.ts) · [Identity service](orvix-api/src/main/java/com/orvix/api/identity/service/IdentityService.java) · [Auth lifecycle tests](orvix-api/src/test/java/com/orvix/api/identity/controller/AuthLifecycleIntegrationTest.java) · [BFF browser checks](scripts/e2e/bff_auth.py)

### Ticket progression and review authority

Shared ticket definitions, individual progress, and reviewer decisions change on different timelines. The next-ticket service checks the finish state in a transaction, preserves prior assignments, and relies on a database uniqueness rule for the active assignment. Opt-in peer feedback helps engineers practice review while the authorized reviewer retains control of approval and competency evidence. The editor and peer-review integration suites exercise these boundaries. [Next-ticket service](orvix-api/src/main/java/com/orvix/api/simulation/assignment/service/NextTicketService.java) · [Peer review service](orvix-api/src/main/java/com/orvix/api/peerreview/PeerReviewService.java) · [Ticket tests](orvix-api/src/test/java/com/orvix/api/content/AdminTicketEditorIntegrationTest.java) · [Peer review tests](orvix-api/src/test/java/com/orvix/api/peerreview/PeerReviewIntegrationTest.java)

### Per-criterion checks in engineer-owned repositories

A single build result gives little guidance on what remains to implement. Starter generation creates a language-specific repository with a passing health test, an initially failing test per criterion, and named GitHub Actions steps. The workspace reads results on demand. This gives each engineer a normal GitHub workflow and actionable feedback, with the trade-off of OAuth workflow permission and check data that updates when requested. The generator and integration tests cover the generated repository and check-result mapping. [Starter generator](orvix-api/src/main/java/com/orvix/api/starter/StarterGenerator.java) · [Starter service](orvix-api/src/main/java/com/orvix/api/starter/StarterService.java) · [Starter integration tests](orvix-api/src/test/java/com/orvix/api/starter/StarterIntegrationTest.java)

### Durable meeting decisions with real-time enforcement

A host action can be accepted by Orvix while the media provider is temporarily unavailable. The API persists changes to admission or moderation state before calling LiveKit, reports whether the provider applied them, and uses signed webhook events and scheduled reconciliation to converge room state. The UI can show a saved decision and a provider warning together. This design favors durable domain state and allows a recovery interval if the provider cannot be reached. [Meet service](orvix-api/src/main/java/com/orvix/api/mentorship/service/OrvixMeetService.java) · [Reconciler](orvix-api/src/main/java/com/orvix/api/mentorship/service/MeetReconciler.java) · [Provider failure test](scripts/e2e/meet_failures.py)

### Payment confirmation across independent callbacks

A checkout return and a webhook can report the same charge, and payment can arrive after a booking hold expires. The API verifies the charge with Paystack, checks the expected amount and currency, and uses transactional state transitions and stable references to avoid applying a charge twice. A scheduled sweep checks unpaid holds before releasing them. Refunds after cancellation run after the commit and have a recorded outcome. This preserves booking state independently of provider response time while surfacing failed refunds for follow-up. The billing suites use a fake Paystack API to exercise these paths. [Session payment service](orvix-api/src/main/java/com/orvix/api/billing/service/SessionPaymentService.java) · [Webhook service](orvix-api/src/main/java/com/orvix/api/billing/service/PaystackWebhookService.java) · [Payment tests](orvix-api/src/test/java/com/orvix/api/billing/SessionPaymentIntegrationTest.java)

## Orvix Meet

Meet is a two-person room for a booked mentor and engineer. The route coordinates the prejoin lobby, device preview, waiting room, active meeting, and exit screens. `useLiveKitRoom` manages a LiveKit room instance, participant and track snapshots, media controls, connection state, and teardown. `useMeetDataChannel` handles chat, reactions, hand state, and UI updates. React state and refs keep SDK callbacks coordinated with the page lifecycle. [Meeting page](orvix-web/src/app/meet/%5BsessionId%5D/page.tsx) · [Room hook](orvix-web/src/app/meet/%5BsessionId%5D/hooks/useLiveKitRoom.ts) · [Data channel hook](orvix-web/src/app/meet/%5BsessionId%5D/hooks/useMeetDataChannel.ts) · [Track view](orvix-web/src/app/meet/%5BsessionId%5D/components/TrackView.tsx)

```mermaid
sequenceDiagram
    participant B as Participant browser
    participant W as Next.js BFF
    participant A as Spring API
    participant L as LiveKit
    B->>W: Load meeting details
    W->>A: Read booked session and admission state
    B->>W: Request token at join
    W->>A: Check participant and join policy
    alt Waiting for mentor approval
        A-->>B: Waiting state via BFF
        Note over B,A: Browser polls through BFF until admitted
    else Admission granted
        A->>L: Ensure room exists
        A-->>B: Scoped room token via BFF
        B->>L: Connect and negotiate media
        L-->>A: Signed participant events
    end
```

The API checks booking membership, join timing, and saved restrictions when issuing a room token. Only the assigned mentor can admit, reject, lock, moderate media, remove the engineer, or end the meeting. The mentor’s UI polls server state, and the waiting engineer polls for admission before connecting. LiveKit transports media, screen sharing, and data events. UI state and data messages are interaction signals. Permission changes are enforced through API decisions and LiveKit room permissions.

The hooks expose reconnecting and terminal disconnect states, unsubscribe listeners, and disconnect the room when disposed. The page distinguishes a local leave from host removal or an ended meeting, clears polling intervals, and stops preview tracks. The local test record covers two Chrome clients with synthetic media and real local LiveKit, provider interruption, and reconciliation with webhooks disabled. [Meet integration tests](orvix-api/src/test/java/com/orvix/api/mentorship/controller/OrvixMeetIntegrationTest.java) · [Two-browser test](scripts/e2e/meet_two_clients.py) · [Reconciliation test](scripts/e2e/meet_reconcile_without_webhooks.py) · [Meet engineering notes](docs/engineering/ORVIX_MEET.md)

## Repository navigation

```text
orvix/
├── orvix-web/
│   ├── src/app/                     App Router pages and BFF handlers
│   ├── src/components/              Shared product UI
│   ├── src/lib/                     API, session, and client utilities
│   └── public/                      Brand assets and public files
├── orvix-api/
│   ├── src/main/java/com/orvix/api/   Domain packages and infrastructure
│   ├── src/main/resources/          Spring profiles and Flyway migrations
│   ├── src/test/                    Backend tests
│   └── docker-compose.yml           Local PostgreSQL, Mailpit, and LiveKit
├── docs/engineering/                Development, release, and decision records
├── scripts/                         Verification, browser journeys, and smoke checks
├── film/                            Launch film and motion design system
├── Dockerfile                       API image
└── render.yaml                      API deployment blueprint
```

### Where to Start Reading the Code

| Engineering area | Implementation | What to look for |
| --- | --- | --- |
| TypeScript and real-time media | [useLiveKitRoom.ts](orvix-web/src/app/meet/%5BsessionId%5D/hooks/useLiveKitRoom.ts) | SDK lifecycle, track snapshots, connection state, and cleanup. |
| Browser session boundary | [BFF route](orvix-web/src/app/api/backend/%5B...path%5D/route.ts) | Same-origin requests, HTTP-only cookies, renewal, and upstream forwarding. |
| Engineering workflow | [OnboardingService.java](orvix-api/src/main/java/com/orvix/api/simulation/onboarding/service/OnboardingService.java) · [NextTicketService.java](orvix-api/src/main/java/com/orvix/api/simulation/assignment/service/NextTicketService.java) | How catalogue definitions become assignments and how engineers move to the next ticket. |
| Review and competency | [EngineeringReviewService.java](orvix-api/src/main/java/com/orvix/api/engineering/review/service/EngineeringReviewService.java) | Reviewer claims, review decisions, and competency evidence attached to work. |
| GitHub integration | [GitHubWebhookService.java](orvix-api/src/main/java/com/orvix/api/github/service/GitHubWebhookService.java) · [StarterService.java](orvix-api/src/main/java/com/orvix/api/starter/StarterService.java) | Pull-request events and GitHub Actions check mapping. |
| Real-time authorization | [OrvixMeetService.java](orvix-api/src/main/java/com/orvix/api/mentorship/service/OrvixMeetService.java) | Join policy, host actions, and synchronization with the provider. |
| Payment consistency | [SessionPaymentService.java](orvix-api/src/main/java/com/orvix/api/billing/service/SessionPaymentService.java) | Booking holds, confirmation, expiry, and post-commit refunds. |
| Evidence and public records | [EngineerRecordService.java](orvix-api/src/main/java/com/orvix/api/record/service/EngineerRecordService.java) · [PublicProfileService.java](orvix-api/src/main/java/com/orvix/api/record/service/PublicProfileService.java) | How evidence is assembled and which fields the public projection exposes. |

## Local development

Use Git, JDK 21, Node.js **20.9.0 or newer**, npm, and Docker with Compose v2. The commands use Bash. On Windows, use a Bash environment with Java, Node, and Docker available on the same PATH. The frontend’s `predev` script uses `rm`.

Clone the repository using an account with access, then start the local services:

```bash
git clone https://github.com/Majek11/orvix.git
cd orvix
cd orvix-api
docker compose up -d
cd ..
```

In the first terminal, from the repository root:

```bash
cp orvix-api/.env.example orvix-api/.env.local
set -a
source orvix-api/.env.local
set +a
cd orvix-api
./mvnw spring-boot:run
```

In a second terminal, from the repository root:

```bash
cp orvix-web/.env.example orvix-web/.env.local
cd orvix-web
npm ci
npm run dev
```

Compose starts PostgreSQL on `5432`, Mailpit SMTP on `1025`, and LiveKit signaling on `7880`. Flyway applies migrations at API startup. Visit [the local app](http://localhost:3000), check [API health](http://localhost:8080/actuator/health), and use [Mailpit](http://localhost:8025) to open the signup verification message. Sign in and finish onboarding to see the initial company and ticket.

PostgreSQL is required. Mailpit lets you use email verification and recovery without delivering email to real inboxes. To skip local media, start `docker compose up -d db mailpit` and set `ORVIX_MEET_PROVIDER=none` in the API environment. External GitHub, Anthropic, Calendly, and Paystack credentials are optional for the base local stack.

If the API fails to connect, check `docker compose ps` from `orvix-api` and keep the database port in `PGHOST` aligned with the Compose mapping. Copy the same `ORVIX_BFF_SHARED_SECRET` to both apps. For production-mode local Meet testing, add the local LiveKit origin to the build-time CSP. Use the isolated setup above for local work, since the repository’s `run-dev.sh` loads a different environment intended for a remote database. [Local troubleshooting and test journeys](docs/engineering/LOCAL_DEVELOPMENT.md)

To stop local services and keep database data, run `docker compose down` from `orvix-api`.

## Configuration

Use the checked-in [API example](orvix-api/.env.example) and [web example](orvix-web/.env.example). Load the API file into the shell before starting Maven. Next.js loads the web app’s `.env.local`.

| Area | Keys | Local expectation |
| --- | --- | --- |
| Core application | `ORVIX_API_URL`, `APP_FRONTEND_URL`, `CORS_ALLOWED_ORIGINS` | Use the example URL settings for the BFF upstream and browser origin. The API base includes `/api/v1`. |
| Database | `PGHOST`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`, `PGSSLMODE` | Required service. Example values match the local Compose database. |
| Authentication | `ORVIX_BFF_SHARED_SECRET`, `JWT_SECRET`, `ORVIX_RATE_LIMIT_AUTH_PER_MINUTE` | Match the BFF secret in both apps. Signing and rate-limit defaults cover local work. Supply a private JWT key for production. |
| GitHub | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_ENCRYPTION_KEY`, `GITHUB_WEBHOOK_SECRET` | Optional. Configure OAuth for sign-in and repo access, encryption for stored credentials, and a signing secret for webhook processing. |
| Real-time and scheduling | `ORVIX_MEET_PROVIDER`, `ORVIX_MEET_SERVER_URL`, `ORVIX_MEET_API_KEY`, `ORVIX_MEET_API_SECRET`, `ORVIX_MEET_ENABLED`, `ORVIX_CSP_CONNECT_SRC`, `CALENDLY_WEBHOOK_SIGNING_KEY` | Optional. The API example configures local LiveKit. CSP additions are relevant to the production web build. Calendly signing is required for Calendly callbacks. |
| Payments | `ORVIX_BILLING_PROVIDER`, `PAYSTACK_SECRET_KEY`, `PAYSTACK_PLAN_PRO_NGN`, `PAYSTACK_PLAN_PRO_USD`, `ORVIX_PAID_PLANS_START` | Optional. Configure Paystack credentials and plans to exercise provider checkout. The start date controls plan-limit enforcement. |
| AI mentor | `ORVIX_MENTOR_PROVIDER`, `ANTHROPIC_API_KEY`, `ORVIX_MENTOR_MODEL`, `ORVIX_MENTOR_MONTHLY_LIMIT` | Optional. Local development can use mock mode. The Claude adapter requires an Anthropic key. |
| Email | `SPRING_MAIL_HOST`, `SPRING_MAIL_PORT`, `SPRING_MAIL_USERNAME`, `SPRING_MAIL_PASSWORD`, `APP_MAIL_FROM` | Mailpit SMTP is configured in the local example. Provider authentication and a verified sender are relevant to external delivery. |
| Deployment and monitoring | `SPRING_PROFILES_ACTIVE`, `PORT`, `ORVIX_ENABLE_HSTS`, `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` | Production profile and port are host settings. Local HTTP checks can use the HSTS override. Monitoring is optional. |

[Production credentials checklist](docs/engineering/CREDENTIALS_CHECKLIST.md) · [Production profile](orvix-api/src/main/resources/application-prod.yml)

## API and integrations

Spring MVC exposes JSON APIs under `/api/v1`. The web UI uses same-origin `/api/backend/*` routes for browser requests. The controller packages serve as the entry point for the API contract.

| Domain | Representative namespace |
| --- | --- |
| Identity | `/api/v1/auth` for signup, login, verification, and recovery |
| Engineering work | `/api/v1/journey/onboarding`, `/api/v1/journey/workspace`, and `/api/v1/experiences` |
| Submissions and feedback | `/api/v1/github`, `/api/v1/reviews`, and `/api/v1/peer-reviews` |
| Progress | `/api/v1/engineer/journey` and `/api/v1/engineer/record` |
| Mentorship | `/api/v1/mentors`, `/api/v1/mentor`, and `/api/v1/sessions/{sessionId}/meet` |
| Administration | Role-restricted APIs under `/api/v1/admin` |

GitHub owns repositories, pull requests, and Actions results. LiveKit owns media transport and room presence. Paystack owns checkout and payment settlement. Calendly can report scheduling events, SMTP delivers account and review mail, and Anthropic provides the optional coaching model. These integrations enter through provider-specific adapters and applicable webhook verification. Orvix holds the assignment, review, admission, and booking records.

## Security and reliability

- Passwords use BCrypt. Email verification, password recovery, and refresh secrets are stored as digests. Session rotation and revocation live in the API, and the web app uses HTTP-only cookies and origin checks for unsafe browser requests.
- Spring Security and domain services enforce roles and resource ownership. Review queues, private assignments, booked sessions, and opted-in public records apply domain-specific access checks.
- Provider callbacks use signature verification where supported, including GitHub, LiveKit, Paystack, and Calendly. Payment references and database constraints protect state transitions when callbacks are repeated.
- Bean validation, rate limits, PostgreSQL constraints, and transactions enforce request and persistence invariants. API rate limiting is process-local.
- Bounded SMTP timeouts, explicit provider errors, meeting reconciliation, and booking expiry keep external failures visible. Optional Sentry monitoring has redaction paths, and integration status is restricted to admins.

[Spring Security configuration](orvix-api/src/main/java/com/orvix/api/config/SecurityConfig.java) · [Migrations](orvix-api/src/main/resources/db/migration) · [Launch verification record](docs/engineering/LAUNCH_READINESS.md)

## Testing and quality assurance

Run from the repository root in Bash:

```bash
bash scripts/verify.sh backend
bash scripts/verify.sh frontend
bash scripts/verify.sh e2e
```

| Suite | What it checks |
| --- | --- |
| Backend | JUnit unit tests and Spring Boot integration tests exercise API contracts, auth lifecycle, submission uniqueness, payments, reviewer permissions, and real PostgreSQL and LiveKit container integrations. Docker must be available for Testcontainers. |
| Frontend | TypeScript, ESLint with zero warnings permitted, a production build, and an npm production-dependency audit. |
| Browser and API journeys | Python and Playwright scripts cover account mail, BFF auth, engineer and mentor flows, two-client Meet, and provider interruption. Additional individual scripts exercise admin, AI, and fake Paystack flows. |

The browser suite expects the running local stack, Python with Playwright, and Chrome. Start the API with `ORVIX_RATE_LIMIT_AUTH_PER_MINUTE=500` for the disposable browser stack, where many test accounts share a loopback IP. Start the API with local LiveKit enabled for the Meet journeys. The default verification script reports a skipped browser stage if the local stack is down. An exported `ANTHROPIC_API_KEY` opts the backend suite into live model calls.

[Submission uniqueness test](orvix-api/src/test/java/com/orvix/api/experience/repository/SubmissionUniquenessIntegrationTest.java) · [LiveKit adapter test](orvix-api/src/test/java/com/orvix/api/mentorship/service/LiveKitServerRoomServiceIntegrationTest.java) · [Payment browser journey](scripts/e2e/paid_session_ui.py) · [Verification script](scripts/verify.sh)

## Deployment and infrastructure

The public homepage returned HTTP 200 from Vercel on December 14, 2026. The repository configures the API as a Docker web service on Render, with Neon PostgreSQL specified in the runbook. That configuration describes the intended backend deployment. The live database, migration history, and enabled provider integrations were outside the homepage check.

The API Dockerfile builds a Java 21 JAR and packages it in a separate runtime image. The Render Blueprint sets the production profile, enables auto-deploy, and checks `/actuator/health`. This checkout uses local verification scripts and has no checked-in project CI workflow. Generated starter workflows run in the engineers’ repositories. For releases, review pending Flyway migration behavior, apply the database preflight in the runbook, and use the smoke scripts and integration status checks to verify the deployed environment. Older readouts cover migrations through V39. This checkout includes migrations through V59.

[Dockerfile](Dockerfile) · [Render Blueprint](render.yaml) · [Deployment runbook](docs/engineering/DEPLOYMENT_RUNBOOK.md) · [Rollback runbook](docs/engineering/ROLLBACK_RUNBOOK.md)

## Engineering decisions and trade-offs

- **Domain modules in one API.** Relational transactions protect assignment, review, identity, and billing state across service calls. A single deployment keeps those boundaries simple and means domains share a release cadence.
- **Explicit schema history.** Flyway owns schema and catalogue changes, and Hibernate validates mappings at startup. Existing-data migrations need preflight checks against the intended target database.
- **Separate media and product control.** LiveKit handles real-time transport while Orvix owns admission, booking state, and moderation policy. Webhooks reduce synchronization delay and the reconciler provides eventual recovery.
- **Provider feature switches.** Mock and disabled modes keep routine work possible without provider credentials. Real integrations still need explicit checks with the target provider and environment.
- **Written product policies.** Mentor discovery uses admin approval, and self-service account deletion is deferred. [Mentor approval ADR](docs/engineering/decisions/0001-mentor-approval.md) · [Account deletion ADR](docs/engineering/decisions/0002-account-deletion-deferred.md)

## Project status and roadmap

This README describes checkout `66c208c` and the documentation added on top of it. Recent commits add content editors, per-criterion starter checks, public engineering records, and opt-in peer review. The October 18 launch record predates those changes and provides historical evidence for the local account, engineering, and real-LiveKit journeys. Later billing commits record fake-Paystack integration and browser testing.

The release records list external checks for real SMTP delivery, GitHub OAuth and webhook delivery, LiveKit Cloud with real devices and additional browsers, production migration preflight, and end-to-end payment and settlement checks in Paystack. The Claude adapter has mocked tests and an opt-in live test. Current live model availability and deployment feature settings require provider verification. The roadmap evidence in the checkout consists of release gates and documented decisions such as deferred self-service deletion. [Launch readiness](docs/engineering/LAUNCH_READINESS.md) · [Provider verification checklist](docs/engineering/CREDENTIALS_CHECKLIST.md) · [Opt-in Claude test](orvix-api/src/test/java/com/orvix/api/mentor/provider/ClaudeMentorProviderLiveTest.java)

## Contributing

Contact the maintainer with a reproducible bug report or a short proposal before starting a substantial change. Include the expected behavior, what happened, and the affected workflow or integration. Use local or test-provider credentials, and run the relevant backend, frontend, and browser checks for the proposed change. For private security reports, use the contact published in [security.txt](orvix-web/public/.well-known/security.txt).

The repository has no root software license or contribution agreement. Discuss permissions and contribution terms with the maintainer before distributing or reusing repository code.

## Author

**Majek** · [GitHub](https://github.com/Majek11) · [LinkedIn](https://www.linkedin.com/in/majek-olamilekan/) · [Portfolio](https://majek.live) · [Orvix](https://useorvix.site/)
