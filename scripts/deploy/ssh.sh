# Sourced by the planning and deployment steps. The caller removes $work on exit.
: "${SERVER_HOST:?}" "${SERVER_USER:?}" "${SERVER_SSH_KEY:?}" "${SERVER_KNOWN_HOSTS:?}"
: "${IMAGE_PREFIX:?}" "${GITHUB_SHA:?}" "${DEPLOY_PATH:?}"
SERVER_PORT=${SERVER_PORT:-22}
# Only permit safe positional SSH arguments (the remote shell parses these).
[[ $SERVER_HOST =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]*$ ]]
[[ $SERVER_USER =~ ^[a-zA-Z_][a-zA-Z0-9_-]*$ ]]
[[ $SERVER_PORT =~ ^[0-9]+$ ]]
[[ $DEPLOY_PATH =~ ^/[a-zA-Z0-9_/-]+$ && $DEPLOY_PATH != / ]]
[[ $GITHUB_SHA =~ ^[0-9a-f]{40}$ ]]
[[ $IMAGE_PREFIX =~ ^ghcr.io/[a-z0-9._/-]+$ ]]
umask 077
printf '%s\n' "$SERVER_SSH_KEY" > "$work/key"
printf '%s\n' "$SERVER_KNOWN_HOSTS" > "$work/known_hosts"
unset SERVER_SSH_KEY SERVER_KNOWN_HOSTS
options=(-i "$work/key" -o BatchMode=yes -o IdentitiesOnly=yes -o PreferredAuthentications=publickey
  -o StrictHostKeyChecking=yes -o "UserKnownHostsFile=$work/known_hosts"
  -o ConnectTimeout=20 -o ServerAliveInterval=15 -o ServerAliveCountMax=4
  -o ControlMaster=auto -o ControlPersist=30 -o "ControlPath=$work/ssh")
target="$SERVER_USER@$SERVER_HOST"
server() { ssh "${options[@]}" -p "$SERVER_PORT" "$target" "$@"; }
