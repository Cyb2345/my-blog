#!/usr/bin/env bash
# Compare with the last successful release, not the previous push (which may have failed).
set -euo pipefail
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
source scripts/deploy/ssh.sh
: "${API_URL:?}" "${GITHUB_OUTPUT:?}"
server "bash -s -- '$DEPLOY_PATH'" > "$work/state" <<'REMOTE'
set -eu
root=$1
if [[ -s $root/current-sha ]]; then
  cat "$root/current-sha"
  for name in backend frontend; do
    image=$(docker inspect -f '{{.Config.Image}}' "blog-$name" 2>/dev/null || true)
    if [[ -n $image ]] && docker image inspect "$image" >/dev/null 2>&1; then
      echo "$image"
    else
      echo missing
    fi
  done
  docker image inspect "$image" -f '{{range .Config.Env}}{{println .}}{{end}}' 2>/dev/null |
    sed -n 's/^NEXT_PUBLIC_API_BASE_URL=//p'
fi
REMOTE

current=$(sed -n '1p' "$work/state")
backend=$(sed -n '2p' "$work/state")
frontend=$(sed -n '3p' "$work/state")
previous_api=$(sed -n '4p' "$work/state")
for service in backend frontend; do
  image=${!service}
  ref=${image##*:}
  # A release can reuse a service built several releases earlier. Check both
  # the release and the actual image against this checkout before reusing it.
  if [[ $current =~ ^[0-9a-f]{40}$ && $ref =~ ^[0-9a-f]{40}$ &&
        $image == "$IMAGE_PREFIX/$service:$ref" &&
        ( $service != frontend || $previous_api == "$API_URL" ) ]] &&
     git diff --quiet "$current" "$GITHUB_SHA" -- "$service/" &&
     git diff --quiet "$ref" "$GITHUB_SHA" -- "$service/"; then
    echo "Reuse $service:$ref"
  else
    ref=$GITHUB_SHA
    echo "Build $service:$ref"
  fi
  echo "${service}_sha=$ref" >> "$GITHUB_OUTPUT"
done
