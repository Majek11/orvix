#!/usr/bin/env bash
# Post-deploy smoke test. Read-only by default. See scripts/smoke_prod.py for options.
#   scripts/smoke-prod.sh --web https://<site> --api https://<api-host>
set -euo pipefail
exec python3 "$(dirname "$0")/smoke_prod.py" "$@"
