# Orvix Meet

Orvix Meet is the video room for a booked mentorship session between one engineer and their
assigned mentor. Media runs on **LiveKit**: LiveKit Cloud in production, or the same open-source
server locally in Docker. Orvix's API decides who may join and what they may publish. LiveKit
carries the audio, video, screen share and chat data.

## Architecture

```
Browser (Next.js /meet/[sessionId])            Orvix API (Spring Boot)                    LiveKit
───────────────────────────────────            ───────────────────────                    ───────
GET  /sessions/{id}/meet ──────────────────▶  join info: names, lock, admission,
                                               provider availability, presence ─────────▶ ListParticipants
POST /sessions/{id}/meet/token ────────────▶  checks DB state, then
                                               CreateRoom (idempotent) ─────────────────▶ CreateRoom
                                               signs a 10-minute token (SDK)
connect(wss url, token) ──────────────────────────────────────────────────────────────────▶ SFU
publish mic/camera/screen (LiveKit sources)   ◀── signed webhooks ── participant_joined/left, room_finished
POST /sessions/{id}/meet/{action} ─────────▶  persist decision, then ───────────────────▶ RemoveParticipant /
                                               (after commit)                              UpdateParticipant /
                                                                                           MutePublishedTrack /
                                                                                           UpdateRoomMetadata /
                                                                                           DeleteRoom
```

| Piece | Where |
|---|---|
| Provider seam | `orvix-api/.../mentorship/service/LiveKitRoomService.java` |
| Real provider (official SDK `io.livekit:livekit-server` 0.16.0) | `LiveKitServerRoomService.java` (`orvix.meet.provider=livekit`) |
| No provider: reports "unavailable", issues no tokens | `NoopLiveKitRoomService.java` (default, `provider=none`) |
| Domain rules, tokens, host controls, webhooks, context | `OrvixMeetService.java` |
| Endpoints | `OrvixMeetController.java`, `MeetWebhookController.java` |
| Persisted state | `booked_mentor_sessions` (status, `meet_locked`, timestamps, `version`), `meet_participant_states` (V31, V33) |
| Frontend | `orvix-web/src/app/meet/[sessionId]/` (`page.tsx`, `hooks/useLiveKitRoom.ts`, `hooks/useMeetDataChannel.ts`) |

### Identities and rooms

- The room name is server-derived: `orvix-meet-<sessionId>`.
- The participant identity is the user's UUID.
- Tokens are scoped to exactly that room and identity. Clients choose neither.
- Token metadata carries the server-assigned role (`MENTOR` / `ENGINEER`). Participants cannot
  change it (`canUpdateOwnMetadata=false`).
- Rooms are created with `maxParticipants=2`, a 10-minute empty timeout and a 2-minute departure
  timeout.

## Enforcement model

The database is authoritative. Each decision is enforced in up to three places:

| Layer | What it stops |
|---|---|
| **Token issuance** | No token for a non-participant, a removed participant, an ended/cancelled session, a locked meeting (unless admitted), or outside the join window (prod). Restrictions are baked into `canPublishSources`. |
| **Live provider call** (after commit) | Already-connected participants: removal disconnects them; mute/camera-off revokes the publish permission and server-mutes the track; end deletes the room. |
| **Webhook re-check on every join** | Someone joining with a *stale* token (issued before a removal, lock or end) is evicted as soon as LiveKit reports `participant_joined`. |
| **Reconciler** (every `orvix.meet.reconcile-interval`, default 60 s) | The same rules applied to every live room, without relying on webhooks. It evicts removed, un-admitted or foreign participants, deletes rooms of ended sessions and corrects presence. It bounds the damage when a webhook is lost, delayed or cannot reach the API. |

Tokens live for 10 minutes (`orvix.meet.token-ttl`). LiveKit refreshes the token of a connected
participant itself, so a call can run for any length. The TTL only bounds how long a token can be
used to *start* a connection. The client fetches a fresh token at the moment of joining, not on
page load.

Provider calls happen after the database commit. A slow or failing media server therefore never
rolls back a host decision. The response reports honestly what happened:

```json
{"action":"REMOVE","saved":true,"providerApplied":false,
 "message":"Removal saved: they cannot rejoin, but the meeting server could not be updated right now. It applies when they next connect."}
```

The UI shows `providerApplied=false` as a warning, never as success.

## Host controls (assigned mentor only)

Every control checks the **DB** relationship (`mentor_profiles.user_id` of the session's mentor),
not a client flag. Targets must be the session's engineer. The mentor cannot target themselves or
an identity from another session.

| Control | Persisted | Enforced by the provider | Notes |
|---|---|---|---|
| Lock / unlock | `meet_locked` | Room metadata `{"locked":…}`; webhook evicts un-admitted joins | Whoever is connected when locking stays admitted, so a reconnect is not kicked |
| Admit / reject | `admitted` / `removed`, `waiting_since` | Reject also disconnects | A waiting engineer polls `POST …/meet/token` every 4 s and sees `WAITING_FOR_HOST`; the host sees them via `GET …/meet/state` |
| Mute / allow microphone | `muted` | `UpdateParticipant` drops `microphone` from `canPublishSources` + `MutePublishedTrack` | The engineer cannot unmute until allowed. Survives reconnects (in the token). |
| Camera off / allow camera | `camera_disabled` | Same, for `camera` | |
| Remove | `removed` | `RemoveParticipant` (with `revokeTokenTs`), webhook eviction | No new token afterwards |
| End for everyone | session `COMPLETED`, `meeting_ended_at` | `DeleteRoom` | No tokens afterwards; stale tokens are evicted by the webhook |

**Limits of the provider:**

- LiveKit has no native "lobby", so admission is a server-side waiting state plus token gating.
- The lock flag in room metadata is informational. The lock is enforced by tokens and webhooks.
- `revokeTokenTs` is sent on removal, but LiveKit 1.13.7 still **accepted a stale token's
  connection** in both local runs. What closes the gap is the API: the webhook eviction (about 1 s)
  and the reconciler (at most one interval). Verified with webhooks disabled: the stale-token
  participant was evicted after 4.8 s with a 15 s interval (`meet_reconcile_without_webhooks.py`).
- Presence bookkeeping (first join, room opened) uses version-neutral UPDATEs, so a webhook
  arriving at the same moment can never make a host's lock or end fail. The two-browser test
  found this race; `OrvixMeetIntegrationTest.hostCanLockRightAfterJoining…` guards it.

## Chat, reactions, raised hands

These use LiveKit reliable data messages. The client accepts host notices only from a sender whose
signed metadata role is `MENTOR` (SECURITY_AUDIT F1). Host notices are a UX signal only. The
authoritative effect (disconnect, permission change, room deletion) comes from the server and is
detected through LiveKit disconnect reasons (`PARTICIPANT_REMOVED`, `ROOM_DELETED`,
`DUPLICATE_IDENTITY`).

## Engineering context in the call

`GET /sessions/{id}/context` returns only real, linked data:

- the experience linked at booking (title and prompt);
- the engineer's submission **for that experience** and its reviews;
- the engineer's enrolled company;
- the engineer's note from the booking.

Anything not linked is `null`, and the panel says so. The previous build returned hard-coded
PayFlow and "Retry-Safe Payment" content and fell back to an unrelated submission. Both are gone.

## Configuration

| Variable | Meaning |
|---|---|
| `ORVIX_MEET_PROVIDER` | `none` (default: live meetings unavailable) or `livekit` |
| `ORVIX_MEET_SERVER_URL` | URL browsers connect to: `wss://<project>.livekit.cloud`, locally `ws://localhost:7880` |
| `ORVIX_MEET_API_KEY` / `ORVIX_MEET_API_SECRET` | LiveKit API key pair (server only; never sent to the browser) |
| `ORVIX_MEET_API_URL` | Optional, if the server API URL differs from the client URL |
| `ORVIX_MEET_TOKEN_TTL` | Join-token lifetime (default `10m`) |
| `ORVIX_MEET_ENABLED` | Master switch (prod default `false`) |
| `ORVIX_MEET_ALLOW_ANYTIME` | `true` locally; prod default `false` (join window: 15 min before start to 15 min after end) |

Production refuses to start with `ORVIX_MEET_ENABLED=true` unless the provider is `livekit`, the key
and secret are real (secret ≥ 32 bytes), and the URL is `wss://` (`ProductionConfigValidator`).

### Getting LiveKit Cloud credentials

1. Create a project at https://cloud.livekit.io.
2. **Settings → Keys:** create an API key. Copy the key, the secret and the `wss://…livekit.cloud`
   URL into the API's environment (never into the frontend).
3. **Settings → Webhooks:** add `https://<api-host>/api/v1/meet/livekit/webhook`, signed with the
   same API key. LiveKit signs each webhook with that key's secret (JWT in `Authorization`,
   containing the body's SHA-256); the API rejects missing, forged, expired or tampered requests
   (401). Events used: **`participant_joined`** (re-check and evict), **`participant_left`**
   (presence), **`room_finished`** (presence). Others are accepted and ignored. Duplicate deliveries
   are harmless: every handler re-applies database state, so it is idempotent.
4. Set `ORVIX_MEET_PROVIDER=livekit` and the three variables above. On the web app, set
   `ORVIX_CSP_CONNECT_SRC="wss://<project>.livekit.cloud https://<project>.livekit.cloud"` at build
   time (the default already allows `*.livekit.cloud`). Turn `ORVIX_MEET_ENABLED=true`
   on only after the verification steps below pass on the deployed API.

### Rotating the LiveKit secret

1. In LiveKit Cloud, create a **second** API key (the old one keeps working).
2. Change `ORVIX_MEET_API_KEY` / `ORVIX_MEET_API_SECRET` on the API and redeploy. New tokens and
   server calls use the new key. Join tokens live 10 minutes, and connected clients are refreshed
   by LiveKit.
3. Point the webhook at the new key.
4. After about 15 minutes, delete the old key in LiveKit Cloud.

### Smoke test after deployment

1. With Meet enabled, two real accounts on two devices (one on a phone network) join a booked
   session: video and audio both ways, then screen share.
2. Host controls: mute and allow the mic, lock with a rejoin waiting and admitted, remove (the
   person cannot return, even after a reload), end (the session shows Completed).
3. In the API log, look for `[Meet] Evicting … removed by the host` after the removal (from the
   webhook). If it only appears up to a minute later, the webhook is not reaching the API (check
   the URL and key); the reconciler is covering for it.

## Local development

See [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md). `docker compose up -d` in `orvix-api/` starts a
real LiveKit server (`livekit/livekit-server:v1.13.7`) with credentials in `orvix-api/dev/livekit.yaml`
and webhooks to `http://host.docker.internal:8080`. It has `auto_create: false`: only rooms the API
created can be joined.

Using LiveKit Cloud from a laptop also works for media. Webhooks cannot reach `localhost`, though,
so stale-token eviction is not exercised in that setup.

## Tests

| Test | What it proves |
|---|---|
| `OrvixMeetServiceTest` (34) | Domain rules with a recording provider: authorization, lobby, restrictions, honest reporting of provider failures, webhook and reconciler eviction decisions, real context |
| `LiveKitServerRoomServiceIntegrationTest` (8) | The real adapter against a **real LiveKit server** (Testcontainers): room settings, metadata lock, absent participants, wrong credentials, unreachable server, token grants, webhook signatures |
| `OrvixMeetIntegrationTest` (9) | HTTP → security → service → PostgreSQL → real LiveKit, incl. the presence/lock race |
| `scripts/e2e/meet_two_clients.py` (23 checks) | **Two Chrome browsers** through a real LiveKit SFU, on the production web build with its CSP: media both ways, chat, screen share, mute and allow, removal and stale-token rejoin, outsider blocked, locked lobby, end for everyone |
| `scripts/e2e/meet_failures.py` (5 checks) | Permission denied, media server down at join then recovered, removed user reloads, meeting ended while away |
| `scripts/e2e/meet_reconcile_without_webhooks.py` | With webhooks **disabled**, the reconciler alone evicts a stale-token participant |

Last runs (2026-10-18, local LiveKit 1.13.7, Chrome's synthetic camera and microphone):
23/23, 5/5, and an eviction after 4.8 s. **Not tested:** LiveKit Cloud, real cameras and
microphones, Safari/Firefox/mobile, restrictive NATs (TURN).
