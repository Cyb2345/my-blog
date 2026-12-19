#!/usr/bin/env bash
# Run on the VPS. Keep the read-only job token out of argv and ~/.docker.
set -euo pipefail
image=${1:?}
if [[ $image == ghcr.io/* ]]; then
  auth=$(mktemp -d /dev/shm/my-blog.XXXXXXXXXX)
  trap 'rm -rf -- "$auth"' EXIT
  timeout 35 docker --config "$auth" login ghcr.io -u "${2:?}" --password-stdin
  timeout 240 docker --config "$auth" pull "$image"
else
  timeout 90 docker pull "$image"
fi
