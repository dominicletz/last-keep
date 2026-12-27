#!/bin/bash

set -eu

PROXY_DIR="${PROXY_DIR:-/opt/letz-proxy}"
PROXY_COMPOSE_SRC="${1:-./proxy-compose.yml}"

mkdir -p "$PROXY_DIR"

# Only the first game to arrive on a new host installs the shared proxy.
exec 9>"$PROXY_DIR/.deploy.lock"
flock 9

if ! docker network inspect letz-proxy >/dev/null 2>&1; then
  docker network create letz-proxy
fi

if running=$(docker inspect --type container -f '{{.State.Running}}' letz-proxy 2>/dev/null); then
  if [ "$running" = true ]; then
    exit 0
  fi
  docker start letz-proxy
else
  legacy_caddy=$(docker ps -q --filter label=com.docker.compose.project=last-keep --filter label=com.docker.compose.service=caddy)
  if [ -n "$legacy_caddy" ]; then
    echo "Legacy Last Keep Caddy still owns the public ports. See docs/DEPLOY.md before migrating." >&2
    exit 1
  fi

  target_compose="$PROXY_DIR/docker-compose.yml"
  if [ ! -f "$target_compose" ]; then
    cp "$PROXY_COMPOSE_SRC" "$target_compose"
  fi
  docker compose -f "$target_compose" --project-directory "$PROXY_DIR" up -d --no-recreate caddy
fi

if [ "$(docker inspect --type container -f '{{.State.Running}}' letz-proxy)" != "true" ]; then
  echo "letz-proxy failed to start" >&2
  exit 1
fi
