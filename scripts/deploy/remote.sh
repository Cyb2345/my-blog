#!/usr/bin/env bash
set -euo pipefail
: "${GHCR_USER:?}" "${GHCR_TOKEN:?}"
[[ $GHCR_USER =~ ^[a-zA-Z0-9-]+$ ]]
[[ $BACKEND_SHA =~ ^[0-9a-f]{40}$ && $FRONTEND_SHA =~ ^[0-9a-f]{40}$ ]]
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
source scripts/deploy/ssh.sh
remote=$(server 'mktemp -d /tmp/my-blog.XXXXXXXXXX')
[[ $remote =~ ^/tmp/my-blog\.[a-zA-Z0-9]+$ ]]
cleanup() {
  server "rm -rf -- '$remote'" || true
  rm -rf "$work"
}
trap cleanup EXIT
tar -cf - docker-compose.production.yml deploy/prometheus.yml scripts/deploy/{deploy,pull}.sh |
  server "tar -C '$remote' -xf -"

# Match uncompressed layer data even when the runner uses the containerd store.
sync_archive() {
  local service=$1 image=$2 expected transport
  echo "SSH delta transfer: $service"
  export DOCKER_CONFIG="$work/docker"
  mkdir -p "$DOCKER_CONFIG"
  if [[ $image == ghcr.io/* ]]; then
    docker login ghcr.io -u "$GHCR_USER" --password-stdin <<< "$GHCR_TOKEN"
  fi
  docker pull --platform linux/amd64 "$image"
  docker save --platform linux/amd64 -o "$work/export.tar" "$image"
  expected=$(python3 scripts/deploy/normalize-image.py "$work/export.tar" "$work/$service.tar" "$image")
  rm -f "$work/export.tar"
  server "if old=\$(docker inspect -f '{{.Image}}' 'blog-$service' 2>/dev/null); then
    docker save -o '$remote/$service.tar' \"\$old\"
  fi"
  printf -v transport '%q ' ssh "${options[@]}" -p "$SERVER_PORT"
  local sync=(rsync -z --block-size=4096 --ignore-times --no-whole-file --partial --stats --timeout=120 -e "$transport"
    "$work/$service.tar" "$target:$remote/$service.tar")
  "${sync[@]}" || "${sync[@]}"
  rm -f "$work/$service.tar"
  server "docker load -i '$remote/$service.tar' && rm -f '$remote/$service.tar'"
  [[ $(server "docker image inspect -f '{{.Id}}' '$image'") == "$expected" ]]
}

ensure_image() {
  local service=$1 image=$2 token=''
  if [[ $service == certbot || ${GITHUB_EVENT_NAME:-} != workflow_dispatch ]] &&
     server "docker image inspect '$image' >/dev/null 2>&1"; then
    echo "Already present: $image"
    return
  fi
  if [[ $image == ghcr.io/* ]]; then
    if server "command -v rsync >/dev/null && docker inspect 'blog-$service' >/dev/null 2>&1"; then
      sync_archive "$service" "$image"
      return
    fi
    token=$GHCR_TOKEN
  fi
  if ! server "bash '$remote/scripts/deploy/pull.sh' '$image' '$GHCR_USER'" <<< "$token"; then
    sync_archive "$service" "$image"
  fi
}

ensure_image backend "$IMAGE_PREFIX/backend:$BACKEND_SHA"
ensure_image frontend "$IMAGE_PREFIX/frontend:$FRONTEND_SHA"
ensure_image certbot certbot/certbot:v5.4.0
server "cd '$remote' && bash scripts/deploy/deploy.sh '$DEPLOY_PATH' '$IMAGE_PREFIX' '$GITHUB_SHA' '$BACKEND_SHA' '$FRONTEND_SHA'"
