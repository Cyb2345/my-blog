#!/usr/bin/env bash
# Mock Docker: exercise deployment decisions without touching containers.
set -euo pipefail
cd "$(dirname "$0")/../.."
repo=$PWD
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/bin"
cat > "$work/bin/flock" <<'MOCK'
#!/usr/bin/env bash
exit 0
MOCK
cat > "$work/bin/sleep" <<'MOCK'
#!/usr/bin/env bash
exit 0
MOCK
cat > "$work/bin/timeout" <<'MOCK'
#!/usr/bin/env bash
shift
exec "$@"
MOCK
cat > "$work/bin/docker" <<'MOCK'
#!/usr/bin/env bash
set -eu
echo "$* | ${BACKEND_IMAGE:-} | ${FRONTEND_IMAGE:-} | ${PUBLIC_API_BASE_URL:-}" >> "$TEST_LOG"
if [[ $1 == inspect ]]; then
  case "$3" in
    *Config.Image*)
      if [[ $TEST_MODE == frontend-only ]]; then
        echo "ghcr.io/example/blog/${4#blog-}:$OLD_SHA"
      else
        echo "old-$4:previous"
      fi ;;
    *Mounts*) echo "${MOUNTED:-}" ;;
    *Health.Status*) echo healthy ;;
  esac
elif [[ $1 == compose ]]; then
  case " $* " in
    *" up "*)
      if [[ ${TEST_MODE:-} == health-failure && $* == *"--wait"* && $FRONTEND_IMAGE != old-* ]]; then exit 1; fi ;;
  esac
elif [[ $1 == image && $2 == inspect ]]; then
  if [[ $3 == -f ]]; then echo test-id; fi
  if [[ ${TEST_MODE:-} == missing-image && $3 == *"/frontend:"* ]]; then exit 1; fi
elif [[ $1 == login ]]; then
  cat >/dev/null
fi
MOCK
chmod +x "$work/bin/"*
export PATH="$work/bin:$PATH"
sha=0123456789abcdef0123456789abcdef01234567
for mode in success health-failure missing-env invalid-sha missing-image; do
  export TEST_MODE=$mode TEST_LOG="$work/$mode.log"
  : > "$TEST_LOG"
  root="$work/$mode"
  mkdir -p "$root"
  cat > "$root/deploy.conf" <<CONF
COMPOSE_PROJECT_NAME=my-blog
PUBLIC_IP=192.0.2.10
PUBLIC_API_BASE_URL=https://192.0.2.10/api/v1
BACKEND_ENV_FILE=$root/backend.env
POSTGRES_ENV_FILE=$root/postgres.env
CONF
  touch "$root/backend.env" "$root/postgres.env"
  [[ $mode != missing-env ]] || rm "$root/postgres.env"
  commit=$sha
  [[ $mode != invalid-sha ]] || commit=1234567
  result=0
  bash "$repo/scripts/deploy/deploy.sh" "$root" ghcr.io/example/blog "$commit" > "$work/$mode.out" 2>&1 || result=$?
  if [[ $mode == success ]]; then
    [[ $result == 0 && $(cat "$root/current-sha") == "$sha" ]]
    [[ -f "$root/releases/$sha/prometheus.yml" ]]
    grep -q '/etc/letsencrypt/live/192.0.2.10/fullchain.pem' "$root/releases/$sha/traefik-dynamic/tls.yml"
    grep -q 'compose -p my-blog .* run --rm --no-deps --entrypoint certbot certbot-renew' "$TEST_LOG"
    grep -q 'compose -p my-blog .* up -d --no-build --wait' "$TEST_LOG"
    grep -q 'old-blog-backend:previous' "$root/previous-images.env"
    grep -q 'https://192.0.2.10/api/v1' "$TEST_LOG"
  else
    [[ $result != 0 && ! -f "$root/current-sha" ]]
    if [[ $mode == health-failure ]]; then
      grep -q 'up -d --no-build .*--pull never.*old-blog-backend:previous.*old-blog-frontend:previous' "$TEST_LOG"
      [[ $(grep -c ' up ' "$TEST_LOG") == 3 ]]
    else
      ! grep -q ' up ' "$TEST_LOG"
    fi
  fi
  echo "PASS: $mode"
done

# The IP-only HTTPS workflow must keep using the public CA's short-lived
# profile; a self-signed fallback is not browser-trusted.
grep -q -- '--preferred-profile shortlived' scripts/deploy/renew-ip-certificate.sh
grep -q -- '--ip-address "$PUBLIC_IP"' scripts/deploy/renew-ip-certificate.sh
echo "PASS: IP certificate renewal configuration"

export TEST_MODE=frontend-only TEST_LOG="$work/frontend-only.log" OLD_SHA="$sha"
root="$work/success"
export MOUNTED="$root/releases/$sha/traefik-dynamic"
next=abcdef0123456789abcdef0123456789abcdef01
bash scripts/deploy/deploy.sh "$root" ghcr.io/example/blog "$next" "$sha" "$next"
[[ $(cat "$root/current-sha") == "$next" ]]
[[ "$root/releases/$next/traefik-dynamic" -ef "$MOUNTED" ]]
grep -q -- "--no-deps frontend .*backend:$sha .*frontend:$next" "$TEST_LOG"
[[ $(grep -c ' up ' "$TEST_LOG") == 1 ]]
if grep -q 'restart traefik' "$TEST_LOG"; then exit 1; fi
echo "PASS: frontend-only deployment"

# No network access: simulate one missed frontend release followed by a docs push.
cat > "$work/bin/ssh" <<'MOCK'
#!/usr/bin/env bash
cat "$TEST_STATE"
MOCK
chmod +x "$work/bin/ssh"
mkdir -p "$work/repo/"{backend,frontend,scripts}
ln -s "$repo/scripts/deploy" "$work/repo/scripts/deploy"
cd "$work/repo"
git init -q
git config user.email test@example.com
git config user.name test
touch backend/app frontend/app
git add .
git commit -qm initial
previous=$(git rev-parse HEAD)
echo change > frontend/app
git commit -qam missed
echo docs > README
git add README
git commit -qm docs
export SERVER_HOST=example.com SERVER_USER=test SERVER_SSH_KEY=test SERVER_KNOWN_HOSTS=test
export DEPLOY_PATH=/opt/test IMAGE_PREFIX=ghcr.io/example/blog API_URL=https://example.com/api
export TEST_STATE="$work/state" GITHUB_OUTPUT="$work/output"
export GITHUB_SHA=$(git rev-parse HEAD)
printf '%s\n' "$previous" "$IMAGE_PREFIX/backend:$previous" "$IMAGE_PREFIX/frontend:$previous" "$API_URL" > "$TEST_STATE"
bash scripts/deploy/plan.sh
grep -qx "backend_sha=$previous" "$GITHUB_OUTPUT"
grep -qx "frontend_sha=$GITHUB_SHA" "$GITHUB_OUTPUT"
echo "PASS: include changes from a missed release"
: > "$GITHUB_OUTPUT"
: > "$TEST_STATE"
bash scripts/deploy/plan.sh
grep -qx "backend_sha=$GITHUB_SHA" "$GITHUB_OUTPUT"
grep -qx "frontend_sha=$GITHUB_SHA" "$GITHUB_OUTPUT"
echo "PASS: clean server"

# Simulate the SSH transport. Only frontend is missing. Exercise both a warm and a cold VPS.
cd "$repo"
cat > "$work/bin/ssh" <<'MOCK'
#!/usr/bin/env bash
set -eu
cmd=${!#}
echo "$cmd" >> "$TEST_LOG"
case "$cmd" in
  mktemp*) echo /tmp/my-blog.test ;;
  tar*) cat >/dev/null ;;
  "docker image inspect -f"*) echo "test-id" ;;
  "docker image inspect "*frontend:*) exit 1 ;;
  "command -v rsync"*) [[ $TEST_MODE == warm ]] ;;
  *pull.sh*) cat >/dev/null; exit 1 ;;
esac
MOCK
cat > "$work/bin/rsync" <<'MOCK'
#!/usr/bin/env bash
echo "rsync $*" >> "$TEST_LOG"
MOCK
cat > "$work/bin/python3" <<'MOCK'
#!/usr/bin/env bash
[[ $1 == scripts/deploy/normalize-image.py && $# == 4 ]] || exit 1
echo test-id
echo "normalize $4" >> "$TEST_LOG"
MOCK
chmod +x "$work/bin/rsync" "$work/bin/python3"
export TEST_LOG="$work/transfer.log" GITHUB_EVENT_NAME=push
export GHCR_USER=test GHCR_TOKEN=test BACKEND_SHA=$previous FRONTEND_SHA=$GITHUB_SHA
export TEST_MODE=warm
bash scripts/deploy/remote.sh
if grep -q 'bash .*pull.sh' "$TEST_LOG"; then exit 1; fi
grep -q "normalize $IMAGE_PREFIX/frontend:$GITHUB_SHA" "$TEST_LOG"
echo "PASS: direct SSH delta for existing service"
export TEST_MODE=cold TEST_LOG="$work/cold.log"
bash scripts/deploy/remote.sh
grep -q 'bash .*pull.sh' "$TEST_LOG"
grep -q 'rsync .*--no-whole-file .*frontend.tar' "$TEST_LOG"
grep -q "docker load -i .*frontend.tar" "$TEST_LOG"
grep -q "deploy.sh .*'$previous' '$GITHUB_SHA'" "$TEST_LOG"
[[ $(grep -c '^rsync ' "$TEST_LOG") == 1 ]]
echo "PASS: single-image SSH fallback"
