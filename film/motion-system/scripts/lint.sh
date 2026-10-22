#!/usr/bin/env bash
# HyperFrames lint for every composition. The linter reads a project's index.html, so each composition
# is linted as its own temporary project (the composition as index.html, shared folders linked in).
set -uo pipefail
cd "$(dirname "$0")/.."
HF="$(node -p "require.resolve('hyperframes/package.json').replace(/package.json\$/, '')")bin/hyperframes.mjs"
fail=0
for f in *.html; do
  T="$(mktemp -d "${TMPDIR:-/tmp}/orvix-lint.XXXXXX")"
  ln -s "$PWD/lib" "$PWD/assets" "$PWD/templates" "$T/"
  cp "$f" "$T/index.html"
  out=$(HYPERFRAMES_SKIP_SKILLS=1 node "$HF" lint "$T" 2>&1)
  summary=$(echo "$out" | grep -E "errors?,|error\(s\)" | sed 's/^[^0-9]*//')
  echo "$f: $summary"
  echo "$out" | grep -E "✗|⚠" | sed 's/^/    /'
  echo "$summary" | grep -qE "^0 errors?" || fail=1
  rm -rf "$T"
done
exit $fail
