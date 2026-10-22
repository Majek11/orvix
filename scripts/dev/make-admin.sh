#!/usr/bin/env bash
# Promotes an existing account to ADMIN (and marks its email verified) in the LOCAL docker database.
#
#   scripts/dev/make-admin.sh you@example.com            # container "orvix-db" (docker compose default)
#   DB_CONTAINER=orvix-verify-db scripts/dev/make-admin.sh you@example.com
#
# It only talks to a local docker container whose name ends in "-db" and contains "orvix"; it never
# reads PGHOST or any remote connection string, so it cannot touch production.
set -euo pipefail
EMAIL="${1:?usage: make-admin.sh <email>}"
CONTAINER="${DB_CONTAINER:-orvix-db}"
[[ "$CONTAINER" == *orvix*-db ]] || { echo "Refusing: '$CONTAINER' is not a local Orvix database container."; exit 2; }
docker inspect "$CONTAINER" >/dev/null 2>&1 || { echo "No local container '$CONTAINER' (start it with docker compose up -d)."; exit 2; }
[[ "$EMAIL" =~ ^[^\'\;[:space:]]+@[^\'\;[:space:]]+$ ]] || { echo "Invalid email."; exit 2; }
# Capture first: piping into `grep -q` under pipefail can report a SIGPIPE failure on success.
RESULT=$(docker exec -i "$CONTAINER" psql -q -U orvix -d orvix -v ON_ERROR_STOP=1 -At -c \
  "UPDATE users SET role='ADMIN', email_verified=true, token_version=token_version+1 WHERE email=lower('$EMAIL') RETURNING email;")
if [[ -n "$RESULT" ]]; then
  echo "$EMAIL is now ADMIN (local database $CONTAINER). Log in again to pick up the role."
else
  echo "No account with email $EMAIL in $CONTAINER."
  exit 1
fi
