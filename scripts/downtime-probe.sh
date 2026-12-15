#!/usr/bin/env bash
# Run this, then trigger a redeploy (push a commit or click Redeploy) while it runs.
# A zero-downtime rollout shows only 200s. The summary lists any non-200 with timestamps.
set -u
URL="$1"; DURATION="${2:-180}"
end=$((SECONDS + DURATION)); ok=0; bad=0; versions=""
while [ $SECONDS -lt $end ]; do
  out=$(curl -s -m 2 -o /tmp/probe.json -w '%{http_code}' "$URL" || true)
  v=$(jq -r '.version // "?"' /tmp/probe.json 2>/dev/null || echo "?")
  if [ "$out" = "200" ]; then ok=$((ok+1)); else bad=$((bad+1)); echo "$(date -u +%T) FAIL status=$out"; fi
  case " $versions " in *" $v "*) ;; *) versions="$versions $v"; echo "$(date -u +%T) now serving version: $v";; esac
  sleep 0.2
done
echo "ok=$ok failed=$bad versions seen:$versions"
