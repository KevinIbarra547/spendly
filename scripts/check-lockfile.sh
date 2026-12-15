#!/bin/sh
# check-lockfile.sh — fail if package-lock.json points at a non-npm registry.
# Catches Replit-only package URLs (e.g. package-firewall.replit.internal)
# that make `npm ci` fail outside Replit. See issue #106 and SPEC.md A.13.
set -eu

cd "$(git rev-parse --show-toplevel)"

lockfile="package-lock.json"

if [ ! -f "$lockfile" ]; then
  echo "Lockfile problem: $lockfile not found." >&2
  exit 1
fi

# Collect every "resolved" URL value from the lockfile.
urls=$(grep -o '"resolved"[[:space:]]*:[[:space:]]*"[^"]*"' "$lockfile" |
  sed 's/.*: *"//; s/"$//') || true

# Keep the URLs (skip workspace link entries, whose "resolved" is a relative
# path such as "apps/web"), then flag any not from the official npm registry.
bad=$(printf '%s\n' "$urls" |
  grep '^https\?://' |
  grep -v '^https://registry\.npmjs\.org/') || true

if [ -z "$bad" ]; then
  echo "Lockfile OK: every package comes from registry.npmjs.org."
  exit 0
fi

count=$(printf '%s\n' "$bad" | wc -l | tr -d ' ')
echo "Lockfile problem: $count package URL(s) do not use https://registry.npmjs.org/"
printf '%s\n' "$bad" | head -5
exit 1
