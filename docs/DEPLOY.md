# Multi-game deployment (`*.letz.tw`)

One server hosts multiple Phoenix/Elixir games behind a shared Caddy proxy. Give every game its own hostname, Compose project, directory (`/opt/<game>`), `.env`, volumes and GitHub Actions workflow. By default Compose takes the project name from the directory name. Use distinct names even when the directories have different parents.

## Architecture

- **Shared edge proxy.** `lucaslorentz/caddy-docker-proxy:2.13-alpine` owns ports `80`, `443/tcp` and `443/udp`. The `letz-proxy` container watches labels over `/var/run/docker.sock:ro` and provisions TLS certificates.
- **Shared network.** Each game's app joins the external `letz-proxy` bridge. Apps can all listen on port 4000 inside their own containers. Keep databases on the game's private `default` network.
- **Registry access.** The workflow sends the token over SSH on standard input. Each pull uses a [private Docker configuration](https://docs.docker.com/reference/cli/docker/#change-the-docker-directory) that the script removes on success or failure. Image retention belongs to the host operator.
- **Startup.** Once the app image is available, `deploy/ensure-proxy.sh` takes the lock at `/opt/letz-proxy/.deploy.lock`. It starts a stopped proxy or installs a missing one. A running proxy and the host's Compose file stay in place. [Compose can replace a running container](https://docs.docker.com/reference/cli/docker/compose/up/) when an image or configuration changes, so reserve proxy upgrades for a maintenance window.

### WebSocket continuity

Every game needs `reverse_proxy.stream_close_delay` on its own route. [Caddy normally closes WebSockets on a route reload](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#streaming), including connections for unaffected games. Last Keep allows two hours for existing sessions to finish after a reload. Caddy can close remaining sockets when that window expires. A game update still replaces its own app container and ends its in-memory rooms.

### Last Keep

- Primary URL: `https://last-keep.letz.tw`
- Legacy redirect: `https://agentyard.letz.tw/*` → `301` → `https://last-keep.letz.tw/*`
- Stack directory: `/opt/last-keep`
- Volume: `last-keep-data` mounted at `/data`

Old invite paths and queries survive the redirect. Browser preferences and Continue tickets are stored per origin. Players who unlocked a land on the old hostname will need to unlock it again on the new hostname.

### First migration from a dedicated proxy

The shared host has already migrated. On a host still using a dedicated proxy, prepare and pull the new app and proxy images first. Identify the owner of ports 80 and 443 and plan a cutover with a rollback to that stack. Stop the old listener during that window, then run the deployment. The game workflow refuses to dismantle a live legacy Caddy or stop a different project.

The canonical reference files live in this repository:

- [`deploy/proxy-compose.yml`](../deploy/proxy-compose.yml)
- [`deploy/ensure-proxy.sh`](../deploy/ensure-proxy.sh)
- [`docker-compose.prod.yml`](../docker-compose.prod.yml)
- [`deploy/remote.sh`](../deploy/remote.sh)
- [`deploy/ready.sh`](../deploy/ready.sh)
- [`.github/workflows/build-image.yml`](../.github/workflows/build-image.yml)
- [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml)

## DNS setup

The production game host is `194.163.170.38`.

> **Important:** `*.letz.tw` currently resolves via `CNAME letz.tw.` → `45.141.22.134`, which is **not** the game host. Every game served from `194.163.170.38` needs its own explicit `A` record until wildcard DNS is changed:
>
> ```text
> last-keep.letz.tw.  IN  A  194.163.170.38
> <game>.letz.tw.     IN  A  194.163.170.38
> ```

HTTP-01 certificate issuance requires port `80` and `443` to reach `194.163.170.38` for the exact hostname being deployed. Confirm DNS before pushing or merging:

```sh
dig @1.1.1.1 +short <game>.letz.tw A
# expected: 194.163.170.38
```

## GitHub Actions secrets and variables

Configure these on each game repository (Settings → Secrets and variables → Actions):

| Name | Type | Required | Purpose |
| --- | --- | --- | --- |
| `DEPLOY_HOST` | Secret | Yes | Game server IP or hostname (`194.163.170.38`) |
| `DEPLOY_USER` | Secret | Yes | SSH user with Docker access |
| `DEPLOY_SSH_KEY` | Secret | Yes | Private key authorized for `DEPLOY_USER` |
| `DEPLOY_PORT` | Secret | No | SSH port (defaults to `22`) |
| `DEPLOY_DOMAIN` | Variable | No | Public hostname (e.g. `mygame.letz.tw`) |
| `DEPLOY_PATH` | Variable | No | Remote directory (defaults to `/opt/<game>`) |

## Onboarding a new Phoenix/Elixir game repo

### 1. Phoenix endpoint requirements

Ensure your Phoenix app satisfies these three conventions:

1. **`GET /health`:** returns HTTP `200` with `{"ok":true}` without hitting auth or forcing redirects.
2. **`config/prod.exs`:** exclude `localhost` and `127.0.0.1` from `force_ssl` so container-local healthchecks pass over HTTP:
   ```elixir
   config :my_game, MyGameWeb.Endpoint,
     force_ssl: [
       rewrite_on: [:x_forwarded_proto],
       exclude: [hosts: ["localhost", "127.0.0.1"]]
     ]
   ```
3. **`config/runtime.exs`:** read `PHX_HOST`, `PORT`, `PHX_SERVER`, and `SECRET_KEY_BASE` from env, and set `check_origin` to match `https://#{host}` so WebSocket upgrades succeed behind Caddy:
   ```elixir
   host = System.get_env("PHX_HOST") || "example.com"
   port = String.to_integer(System.get_env("PORT", "4000"))

   config :my_game, MyGameWeb.Endpoint,
     url: [host: host, port: 443, scheme: "https"],
     http: [ip: {0, 0, 0, 0}, port: port],
     secret_key_base: secret_key_base,
     check_origin: ["https://#{host}", "https://#{host}:443"]
   ```

### 2. `docker-compose.prod.yml` template

Put this at the root of the new game repo. Leave host `ports:` off completely—only `letz-proxy` binds `80`/`443`.

```yaml
services:
  app:
    image: ghcr.io/dominicletz/<game>:${IMAGE_TAG:-main}
    restart: unless-stopped
    env_file:
      - .env
    environment:
      MIX_ENV: prod
      PHX_HOST: ${DOMAIN:-<game>.letz.tw}
      PORT: "4000"
      PHX_SERVER: "true"
      SECRET_KEY_BASE: ${SECRET_KEY_BASE:?SECRET_KEY_BASE must be set in .env}
      # Uncomment if using Postgres below:
      # DATABASE_URL: ecto://postgres:${POSTGRES_PASSWORD}@db/<game>_prod
    volumes:
      - <game>-data:/data
    expose:
      - "4000"
    networks:
      - default
      - letz-proxy
    labels:
      caddy: ${DOMAIN:-<game>.letz.tw}
      caddy.reverse_proxy: "{{upstreams 4000}}"
      caddy.reverse_proxy.stream_close_delay: "2h"
    healthcheck:
      test: ["CMD-SHELL", "curl -fsS http://127.0.0.1:$${PORT:-4000}/health >/dev/null || exit 1"]
      interval: 15s
      timeout: 5s
      retries: 8
      start_period: 25s

  # Optional Postgres sidecar — stays isolated on the private `default` network.
  # db:
  #   image: postgres:17-alpine
  #   restart: unless-stopped
  #   environment:
  #     POSTGRES_DB: <game>_prod
  #     POSTGRES_USER: postgres
  #     POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?POSTGRES_PASSWORD must be set in .env}
  #   volumes:
  #     - <game>-db:/var/lib/postgresql/data
  #   healthcheck:
  #     test: ["CMD-SHELL", "pg_isready -U postgres -d <game>_prod"]
  #     interval: 10s
  #     timeout: 5s
  #     retries: 5

volumes:
  <game>-data:
  # <game>-db:

networks:
  letz-proxy:
    external: true
```

#### Adding a permanent domain redirect

When moving a game from an old hostname, use indexed `caddy_N` labels (YAML maps cannot repeat `caddy`):

```yaml
    labels:
      caddy_0: ${DOMAIN:-new-name.letz.tw}
      caddy_0.reverse_proxy: "{{upstreams 4000}}"
      caddy_0.reverse_proxy.stream_close_delay: "2h"
      caddy_1: ${REDIRECT_FROM_DOMAIN:-old-name.letz.tw}
      caddy_1.redir: "https://${DOMAIN:-new-name.letz.tw}{uri} permanent"
```

### 3. Copy the deploy helpers

Copy [`deploy/proxy-compose.yml`](../deploy/proxy-compose.yml), [`deploy/ensure-proxy.sh`](../deploy/ensure-proxy.sh), and [`deploy/ready.sh`](../deploy/ready.sh) into the new repo's `deploy/` directory (keep them executable).

Add a minimal `deploy/remote.sh`:

```bash
#!/bin/bash

set -eu

DEPLOY_PATH="${DEPLOY_PATH:-/opt/<game>}"
DOMAIN="${DOMAIN:-<game>.letz.tw}"
PROXY_DIR="${PROXY_DIR:-/opt/letz-proxy}"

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
fi

export IMAGE_TAG DOMAIN
(
  auth_dir=$(mktemp -d)
  trap 'rm -rf -- "$auth_dir"' EXIT
  export DOCKER_CONFIG="$auth_dir"
  docker login ghcr.io --username "$GHCR_USERNAME" --password-stdin
  docker compose -f docker-compose.prod.yml pull app
)

PROXY_DIR="$PROXY_DIR" bash "$DEPLOY_PATH/ensure-proxy.sh" "$DEPLOY_PATH/proxy-compose.yml"
docker compose -f docker-compose.prod.yml up -d --wait --remove-orphans app
```

> If your game uses Postgres, also generate `POSTGRES_PASSWORD` in `.env` on first boot, wait for `db`, and run `docker compose -f docker-compose.prod.yml run --rm app /app/bin/<game> eval "MyGame.Release.migrate"` before `up -d --wait --remove-orphans app`.

### 4. GitHub Actions workflows

Copy [`.github/workflows/build-image.yml`](../.github/workflows/build-image.yml) and [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml), replacing:

- `last-keep` → `<game>` (image name, default `DEPLOY_PATH`, default `DEPLOY_DOMAIN`)
- Remove the `REDIRECT_FROM_DOMAIN` and legacy redirect verification step if the game has no old domain.
- Replace the Playwright smoke step with whatever smoke test fits the new game (keep `bash deploy/ready.sh`).

### 5. Retiring a game

Removing a game's container automatically unregisters its route from `letz-proxy`—no proxy config edits or reloads needed:

```sh
cd /opt/<game>
docker compose -f docker-compose.prod.yml down
```

Add `-v` only when you intentionally want to delete that game's persistent volumes. Leave `/opt/letz-proxy` and the `letz-proxy` network running.
