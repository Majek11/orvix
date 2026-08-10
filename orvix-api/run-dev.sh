#!/bin/bash
# Run the Orvix API locally using Neon DB credentials from .env
set -a
source "$(dirname "$0")/../.env"
set +a
exec "$(dirname "$0")/mvnw" spring-boot:run "$@"
