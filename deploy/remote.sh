#!/bin/bash

set -eu

DEPLOY_PATH="${DEPLOY_PATH:-/opt/last-keep}"
DOMAIN="${DOMAIN:-last-keep.letz.tw}"
REDIRECT_FROM_DOMAIN="${REDIRECT_FROM_DOMAIN:-agentyard.letz.tw}"
PROXY_DIR="${PROXY_DIR:-/opt/letz-proxy}"

set_env_var() {
  local file="$1"
  local key="$2"
  local value="$3"
  local tmp
  umask 077
  tmp=$(mktemp "${file}.XXXXXX")
  awk -v k="$key" -v v="$value" '
    BEGIN { found = 0 }
    index($0, k "=") == 1 {
      if (!found) {
        print k "=" v
        found = 1
      }
      next
    }
    { print }
    END {
      if (!found) print k "=" v
    }
  ' "$file" > "$tmp"
  chmod 600 "$tmp"
  mv "$tmp" "$file"
}

PROXY_DIR="$PROXY_DIR" bash "$DEPLOY_PATH/ensure-proxy.sh" "$DEPLOY_PATH/proxy-compose.yml"

cd "$DEPLOY_PATH"

if [ ! -f .env ]; then
  secret=$(openssl rand -base64 48 | tr -d '\n')
  umask 077
  cat > .env <<ENV
SECRET_KEY_BASE=${secret}
PHX_HOST=${DOMAIN}
PORT=4000
PHX_SERVER=true
DOMAIN=${DOMAIN}
ENV
  chmod 600 .env
else
  set_env_var .env PHX_HOST "$DOMAIN"
  set_env_var .env DOMAIN "$DOMAIN"
fi

if ! grep -q '^PERF_KEEP_TOKEN=' .env; then
  token=$(openssl rand -hex 32)
  set_env_var .env PERF_KEEP_TOKEN "$token"
fi

printf '%s' "$GITHUB_TOKEN" | docker login ghcr.io --username "$GHCR_USERNAME" --password-stdin
export LAST_KEEP_IMAGE_TAG="$IMAGE_TAG"
export DOMAIN
export REDIRECT_FROM_DOMAIN
docker compose -f docker-compose.prod.yml pull app
# caddy-docker-proxy watches container labels and reloads routes in-process once
# the new app passes its healthcheck, keeping other games' WebSockets open.
docker compose -f docker-compose.prod.yml up -d --wait --remove-orphans app
docker logout ghcr.io || true
docker image prune -f
