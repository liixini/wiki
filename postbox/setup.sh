#!/usr/bin/env bash
set -euo pipefail

ROOT=${POSTBOX_SETUP_ROOT:-/srv/wiki-postbox}
API=${POSTBOX_SETUP_API:-https://api.github.com}
DOCKER=${POSTBOX_SETUP_DOCKER:-1}
NETWORK=wiki-postbox
RUN_AS=1000
HERE=$(cd "$(dirname "$0")" && pwd)
MANIFEST=$HERE/app-manifest.json
FORM=create-app.html
SECRETS=$ROOT/secrets
HOLDS=$ROOT/holds
ENV_FILE=$ROOT/postbox.env

fail() { printf 'setup: %s\n' "$1" >&2; exit 1; }
need() { command -v "$1" >/dev/null || fail "install $1 first"; }
own() { if [ "$(id -u)" -eq 0 ]; then chown "$RUN_AS:$RUN_AS" "$@"; fi; }

secret() {
  local file=$SECRETS/$1
  (umask 077 && cat > "$file")
  chmod 0400 "$file"
  own "$file"
}

form() {
  need jq
  local value
  value=$(jq -c . "$MANIFEST" | sed 's/&/\&amp;/g; s/"/\&quot;/g')
  printf '<form action="https://github.com/settings/apps/new" method="post"><input type="hidden" name="manifest" value="%s"><button>Create the GitHub App</button></form>\n' "$value" > "$FORM"
  printf 'Open %s while signed in to GitHub as the wiki owner, press the button and create the App.\n' "$FORM"
  printf 'GitHub then opens https://wiki.liixini.com/?code=CODE. Within an hour, run: sudo %s CODE\n' "$0"
}

subnet() {
  if [ "$DOCKER" != 1 ]; then
    printf '%s\n' "${POSTBOX_SETUP_SUBNET:?set POSTBOX_SETUP_SUBNET when POSTBOX_SETUP_DOCKER is 0}"
    return
  fi
  docker network inspect "$NETWORK" >/dev/null 2>&1 || docker network create "$NETWORK" >/dev/null
  docker network inspect "$NETWORK" --format '{{(index .IPAM.Config 0).Subnet}}'
}

convert() {
  need curl
  need jq
  need openssl
  [ "$DOCKER" != 1 ] || need docker
  [ ! -e "$SECRETS/app-key.pem" ] || fail "$SECRETS/app-key.pem exists already. Move $SECRETS away to set up a new App."
  local app
  app=$(curl -fsS -X POST -H "Accept: application/vnd.github+json" "$API/app-manifests/$1/conversions") || fail "GitHub refused the code. A code works once, for an hour."
  mkdir -p "$SECRETS" "$HOLDS"
  chmod 0700 "$SECRETS" "$HOLDS"
  jq -e '.pem and .client_secret and .id and .client_id and .owner.login and .owner.id' <<<"$app" >/dev/null || fail "GitHub's reply is missing the key, the secret or the App details. Nothing was written."
  jq -er .pem <<<"$app" | secret app-key.pem
  jq -er .client_secret <<<"$app" | secret client-secret
  openssl rand -hex 32 | secret challenge-secret
  chmod 0500 "$SECRETS"
  own "$SECRETS" "$HOLDS"
  local proxy
  proxy=$(subnet)
  (umask 077 && jq -r --arg proxy "$proxy" '"POSTBOX_APP_ID=\(.id)\nPOSTBOX_CLIENT_ID=\(.client_id)\nPOSTBOX_OWNER=\(.owner.login)\nPOSTBOX_OWNER_ID=\(.owner.id)\nPOSTBOX_TRUSTED_PROXY=\($proxy)"' <<<"$app" > "$ENV_FILE")
  printf 'Wrote %s, %s and %s.\n' "$SECRETS" "$HOLDS" "$ENV_FILE"
  if [ "$DOCKER" = 1 ]; then
    docker compose --env-file "$ENV_FILE" -f "$HERE/compose.yaml" up -d --build
  fi
  printf 'Next: install the App on liixini/wiki only, then attach Caddy to the network once:\n  docker network connect %s CADDY_CONTAINER\n' "$NETWORK"
}

case "${1:-}" in
  "") fail "run '$0 form' first, then '$0 CODE' with the code GitHub gives you" ;;
  form) form ;;
  *) convert "$1" ;;
esac
