#!/usr/bin/env bash
# Runs Orvix's local verification checks and prints a summary.
#
#   scripts/verify.sh            # backend + frontend + e2e (e2e is SKIPPED if the local stack isn't running)
#   scripts/verify.sh backend    # unit + integration tests (Testcontainers PostgreSQL + real LiveKit)
#   scripts/verify.sh frontend   # typecheck, lint, production build, dependency audit
#   scripts/verify.sh e2e        # browser and API journeys against the running LOCAL stack
#
# Local and disposable only. Backend tests start their own throwaway containers. The e2e stage
# talks exclusively to http://localhost (API :8080, web :3000, Mailpit) and to local docker
# containers; there is no setting that points it anywhere else.
#
# e2e prerequisites (docs/engineering/LOCAL_DEVELOPMENT.md): docker compose stack, the API with
# ORVIX_MEET_PROVIDER=livekit and ORVIX_RATE_LIMIT_AUTH_PER_MINUTE raised (many signups/logins from one
# IP), the web app on :3000, Python 3 + Playwright and Chrome.
# Env: MAILPIT_URL (default http://localhost:8025), DB_CONTAINER (orvix-db), LIVEKIT_CONTAINER (orvix-livekit).
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WHAT="${1:-all}"
declare -a RESULTS=()
FAILED=0

run() {
  local name="$1"; shift
  echo
  echo "━━━ $name"
  if "$@"; then
    RESULTS+=("PASS     $name")
  else
    RESULTS+=("FAIL     $name")
    FAILED=1
  fi
}

skip() {
  RESULTS+=("SKIPPED  $1 — $2")
  echo
  echo "━━━ SKIPPED: $1 ($2)"
}

if [[ "$WHAT" == "all" || "$WHAT" == "backend" ]]; then
  if docker info >/dev/null 2>&1; then
    run "backend: all tests (JUnit + Testcontainers PostgreSQL + LiveKit)" bash -c "cd '$ROOT/orvix-api' && ./mvnw -B -q test"
  else
    skip "backend tests" "Docker is not available (Testcontainers needs it)"
    FAILED=1
  fi
fi

if [[ "$WHAT" == "all" || "$WHAT" == "frontend" ]]; then
  [[ -d "$ROOT/orvix-web/node_modules" ]] || (cd "$ROOT/orvix-web" && npm ci)
  run "frontend: TypeScript" bash -c "cd '$ROOT/orvix-web' && npx tsc --noEmit -p ."
  run "frontend: lint (no errors or warnings allowed)" bash -c "cd '$ROOT/orvix-web' && npx eslint . --max-warnings 0"
  run "frontend: production build" bash -c "cd '$ROOT/orvix-web' && npm run build >/dev/null"
  run "frontend: npm audit (production dependencies)" bash -c "cd '$ROOT/orvix-web' && npm audit --omit=dev"
fi

if [[ "$WHAT" == "all" || "$WHAT" == "e2e" ]]; then
  MAILPIT_URL="${MAILPIT_URL:-http://localhost:8025}"
  export MAILPIT_URL DB_CONTAINER="${DB_CONTAINER:-orvix-db}" LIVEKIT_CONTAINER="${LIVEKIT_CONTAINER:-orvix-livekit}"
  missing=""
  curl -sf -m 2 http://localhost:8080/actuator/health >/dev/null || missing+=" API(:8080)"
  curl -sf -m 2 -o /dev/null http://localhost:3000/login || missing+=" web(:3000)"
  curl -sf -m 2 -o /dev/null "$MAILPIT_URL/api/v1/messages" || missing+=" Mailpit($MAILPIT_URL)"
  docker inspect "$DB_CONTAINER" >/dev/null 2>&1 || missing+=" db-container($DB_CONTAINER)"
  python3 -c "import playwright" 2>/dev/null || missing+=" python-playwright"
  if [[ -n "$missing" ]]; then
    skip "e2e journeys" "local stack not running:$missing"
  else
    E2E="$(mktemp -d)"
    run "e2e: seed (signup, Mailpit verification, admin approval, booking)" bash -c "python3 '$ROOT/scripts/e2e/seed.py' > '$E2E/seed.json'"
    run "e2e: session cookies, CSRF, security headers" python3 "$ROOT/scripts/e2e/bff_auth.py" "$E2E/seed.json"
    run "e2e: engineer journey" python3 "$ROOT/scripts/e2e/engineer_journey.py"
    run "e2e: mentor sees only the session's linked context" python3 "$ROOT/scripts/e2e/mentor_context.py" "$E2E/seed.json"
    run "e2e: mentor approval journey (browser)" python3 "$ROOT/scripts/e2e/mentor_journey_ui.py" "$E2E/seed.json" "$E2E/mentor-ui"
    run "e2e: admin integration status (browser)" python3 "$ROOT/scripts/e2e/integrations_ui.py" "$E2E/seed.json" "$E2E/integrations"
    # The post-deploy smoke test, pointed at the local stack (no live checks: local GitHub keys are placeholders).
    run "e2e: post-deploy smoke test (local)" bash -c "SMOKE_ADMIN_EMAIL=\$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))[\"admin\"][\"email\"])' '$E2E/seed.json') \
      SMOKE_ADMIN_PASSWORD=\$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))[\"admin\"][\"password\"])' '$E2E/seed.json') \
      '$ROOT/scripts/smoke-prod.sh' --web http://localhost:3000 --api http://localhost:8080 --allow-http"
    python3 "$ROOT/scripts/e2e/seed.py" > "$E2E/seed-meet.json"
    run "e2e: Meet, two browsers through a real LiveKit server" python3 "$ROOT/scripts/e2e/meet_two_clients.py" "$E2E/seed-meet.json" "$E2E/meet"
    python3 "$ROOT/scripts/e2e/seed.py" > "$E2E/seed-fail.json"
    run "e2e: Meet failure handling" python3 "$ROOT/scripts/e2e/meet_failures.py" "$E2E/seed-fail.json" "$E2E/failures"
    run "e2e: account lifecycle via Mailpit (~90 s)" python3 "$ROOT/scripts/e2e/auth_mail.py"
    echo "e2e artifacts (screenshots, results): $E2E"
  fi
fi

echo
echo "━━━ Summary"
printf '%s\n' "${RESULTS[@]}"
exit $FAILED
