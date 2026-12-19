#!/usr/bin/env bash
# Runs on the server. No builds, git checkout, dependency installs, or volume pruning.
set -euo pipefail
root=${1:?Deployment directory required}
prefix=${2:?Image prefix required}
sha=${3:?Full commit SHA required}
backend_sha=${4:-$sha}
frontend_sha=${5:-$sha}
[[ $backend_sha =~ ^[0-9a-f]{40}$ && $frontend_sha =~ ^[0-9a-f]{40}$ ]]
[[ $root == /* && $root != / ]]
[[ $sha =~ ^[0-9a-f]{40}$ ]]
[[ $prefix =~ ^ghcr.io/[a-z0-9._/-]+$ ]]
mkdir -p "$root"
exec 9>"$root/.deploy.lock"
flock -w 300 9
# Admin-owned settings and secrets stay on the server.
if [[ -f "$root/deploy.conf" ]]; then source "$root/deploy.conf"; fi
export COMPOSE_PROJECT_NAME=${COMPOSE_PROJECT_NAME:-my-blog}
export BACKEND_ENV_FILE=${BACKEND_ENV_FILE:-$root/backend.env}
export POSTGRES_ENV_FILE=${POSTGRES_ENV_FILE:-$root/postgres.env}
: "${PUBLIC_API_BASE_URL:?Set PUBLIC_API_BASE_URL in deploy.conf}"
: "${PUBLIC_IP:?Set PUBLIC_IP in deploy.conf}"
[[ $PUBLIC_API_BASE_URL == "https://$PUBLIC_IP/api/v1" ]]
[[ $PUBLIC_IP =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]
export PUBLIC_API_BASE_URL PUBLIC_IP
[[ -f $BACKEND_ENV_FILE ]]
[[ -f $POSTGRES_ENV_FILE ]]
for image in \
  traefik:v3.7.4 \
  postgres:16-alpine \
  prom/prometheus:v3.5.0 \
  prom/node-exporter:v1.8.2 \
  gcr.io/cadvisor/cadvisor:v0.49.1 \
  certbot/certbot:v5.4.0; do
  docker image inspect "$image" >/dev/null
done
old_backend=$(docker inspect -f '{{.Config.Image}}' blog-backend 2>/dev/null || true)
old_frontend=$(docker inspect -f '{{.Config.Image}}' blog-frontend 2>/dev/null || true)
export BACKEND_IMAGE="$prefix/backend:$backend_sha"
export FRONTEND_IMAGE="$prefix/frontend:$frontend_sha"
docker image inspect "$BACKEND_IMAGE" >/dev/null
docker image inspect "$FRONTEND_IMAGE" >/dev/null
release="$root/releases/$sha"
mkdir -p "$release"
cp docker-compose.production.yml "$release/compose.yml"
cp deploy/prometheus.yml "$release/prometheus.yml"
cat > "$release/tls.yml" <<EOF
tls:
  stores:
    default:
      defaultCertificate:
        certFile: /etc/letsencrypt/live/$PUBLIC_IP/fullchain.pem
        keyFile: /etc/letsencrypt/live/$PUBLIC_IP/privkey.pem
EOF
compose=(docker compose -p "$COMPOSE_PROJECT_NAME" -f "$release/compose.yml")
"${compose[@]}" config --quiet
up=("${compose[@]}" up -d --no-build --wait --wait-timeout 180 --pull never)
previous=$(cat "$root/current-sha" 2>/dev/null || true)
prior="$root/releases/$previous"
dynamic="$release/traefik-dynamic"
# Keep the certificate renewal hook pointed at Traefik's actual bind mount.
mounted=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/etc/traefik/dynamic"}}{{.Source}}{{end}}{{end}}' blog-traefik 2>/dev/null || true)
if [[ $previous =~ ^[0-9a-f]{40}$ && $old_backend == "$BACKEND_IMAGE" &&
      -n $old_frontend && $mounted -ef "$prior/traefik-dynamic" &&
      ( ! -e $dynamic || $dynamic -ef $mounted ) ]] &&
   cmp -s "$prior/compose.yml" "$release/compose.yml" &&
   cmp -s "$prior/prometheus.yml" "$release/prometheus.yml" &&
   cmp -s "$mounted/tls.yml" "$release/tls.yml" &&
   [[ $(docker inspect -f '{{.State.Health.Status}}' blog-backend) == healthy ]]; then
  echo 'Infrastructure unchanged; reconciling frontend only.'
  if [[ ! -e $dynamic ]]; then ln -s "$mounted" "$dynamic"; fi
  up+=(--no-deps frontend)
else
  if [[ -L $dynamic ]]; then unlink "$dynamic"; fi
  mkdir -p "$dynamic"
  cp "$release/tls.yml" "$dynamic/tls.yml"
  letsencrypt_volume=${LETSENCRYPT_VOLUME:-${COMPOSE_PROJECT_NAME}-letsencrypt}
  # Seed a usable IP certificate in case this server cannot reach the ACME
  # directory. Certbot replaces it in-place whenever the short-lived profile is
  # reachable.
  docker run --rm --entrypoint sh -v "$letsencrypt_volume:/etc/letsencrypt" \
    certbot/certbot:v5.4.0 -ceu "$(cat <<SCRIPT
cert_dir="/etc/letsencrypt/live/$PUBLIC_IP"
if [ ! -s "\$cert_dir/fullchain.pem" ] || [ ! -s "\$cert_dir/privkey.pem" ]; then
  mkdir -p "\$cert_dir"
  openssl req -x509 -nodes -newkey rsa:2048 -days 30 \
    -keyout "\$cert_dir/privkey.pem" -out "\$cert_dir/fullchain.pem" \
    -subj "/CN=$PUBLIC_IP" -addext "subjectAltName=IP:$PUBLIC_IP"
  chmod 600 "\$cert_dir/privkey.pem"
fi
SCRIPT
)"
  # Bring up the HTTP-01 responder before requesting the IP certificate.
  "${compose[@]}" up -d --no-build --pull never traefik acme-challenge
  certbot_args=(
    certonly --non-interactive --agree-tos --preferred-profile shortlived
    --webroot --webroot-path /var/www/certbot
    --ip-address "$PUBLIC_IP" --cert-name "$PUBLIC_IP" --keep-until-expiring
  )
  if [[ -n ${LETSENCRYPT_EMAIL:-} ]]; then
    certbot_args+=(--email "$LETSENCRYPT_EMAIL")
  else
    certbot_args+=(--register-unsafely-without-email)
  fi
  if ! timeout 90 "${compose[@]}" run --rm --no-deps --entrypoint certbot certbot-renew "${certbot_args[@]}"; then
    echo 'ACME IP certificate request was not reachable; continuing with the generated certificate.' >&2
  fi
  touch "$release/traefik-dynamic/tls.yml"
  "${compose[@]}" restart traefik
fi
umask 077
printf 'BACKEND_IMAGE=%q\nFRONTEND_IMAGE=%q\n' "$old_backend" "$old_frontend" > "$root/previous-images.env"
if ! "${up[@]}"; then
  echo 'Deployment health check failed.' >&2
  if [[ -n $old_backend && -n $old_frontend ]]; then
    export BACKEND_IMAGE=$old_backend FRONTEND_IMAGE=$old_frontend
    echo 'Restoring previous container images (no database rollback).' >&2
    "${up[@]}"
  fi
  exit 1
fi
printf 'BACKEND_IMAGE=%s\nFRONTEND_IMAGE=%s\n' "$BACKEND_IMAGE" "$FRONTEND_IMAGE" > "$release/images.env"
printf '%s\n' "$sha" > "$root/current-sha.tmp"
mv -f "$root/current-sha.tmp" "$root/current-sha"
echo "Deployed $sha"
# Retain previous images for rollback. Do not prune here.
