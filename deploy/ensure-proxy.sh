#!/bin/bash

set -eu

PROXY_DIR="${PROXY_DIR:-/opt/letz-proxy}"
PROXY_COMPOSE_SRC="${1:-./proxy-compose.yml}"

mkdir -p "$PROXY_DIR"

# Serialize concurrent deploys from different game repos when bootstrapping or
# updating the shared proxy stack.
exec 9>"$PROXY_DIR/.deploy.lock"
flock 9

if ! docker network inspect letz-proxy >/dev/null 2>&1; then
  docker network create letz-proxy
fi

# One-time migration off legacy stacks that bound host ports 80/443 directly.
if [ -f /opt/agentyard/docker-compose.prod.yml ]; then
  docker compose -f /opt/agentyard/docker-compose.prod.yml --project-directory /opt/agentyard down
fi

if [ -f /opt/agentyard/docker-compose.yml ]; then
  docker compose -f /opt/agentyard/docker-compose.yml --project-directory /opt/agentyard down
fi

legacy_caddy=$(docker ps -aq --filter label=com.docker.compose.project=last-keep --filter label=com.docker.compose.service=caddy)
if [ -n "$legacy_caddy" ]; then
  docker rm -f $legacy_caddy
fi

target_compose="$PROXY_DIR/docker-compose.yml"
if [ ! -f "$target_compose" ] || ! cmp -s "$PROXY_COMPOSE_SRC" "$target_compose"; then
  cp "$PROXY_COMPOSE_SRC" "$target_compose"
fi

# Never pass --force-recreate here: active game WebSockets share this proxy.
docker compose -f "$target_compose" --project-directory "$PROXY_DIR" up -d

if [ "$(docker inspect -f '{{.State.Running}}' letz-proxy)" != "true" ]; then
  echo "letz-proxy failed to start" >&2
  exit 1
fi
