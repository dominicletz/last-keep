# Multi-game deployment (`*.letz.tw`)

One server hosts multiple Phoenix/Elixir games from separate repositories behind a single shared Caddy edge proxy. Each game owns its own directory (`/opt/<game>`), `.env`, Docker volumes, and GitHub Actions workflow. Deploying one game never restarts the proxy or drops WebSockets for any other game.

## Architecture

- **Shared edge proxy (`/opt/letz-proxy`):** runs `lucaslorentz/caddy-docker-proxy:2.13-alpine` (`container_name: letz-proxy`) on ports `80`, `443/tcp`, and `443/udp`, watching container labels over `/var/run/docker.sock:ro`.
- **Shared Docker network (`letz-proxy`):** external bridge network joined by `letz-proxy` and every game's `app` container. Game databases and internal sidecars stay on each stack's private `default` network.
- **Per-game stacks (`/opt/<game>`):** each repo deploys only its own `app` (and optional `db`) containers with `caddy` labels. `caddy-docker-proxy` discovers routes automatically, provisions Let's Encrypt TLS certs via HTTP-01, and reloads in-process with zero downtime for sibling games.
- **Concurrency safety:** `deploy/ensure-proxy.sh` acquires `flock` on `/opt/letz-proxy/.deploy.lock` before creating the network, updating `/opt/letz-proxy/docker-compose.yml`, or running `up -d`. It never passes `--force-recreate`.

For `last-keep`:

- Primary URL: `https://last-keep.letz.tw`
- Legacy redirect: `https://agentyard.letz.tw/*` → `301` → `https://last-keep.letz.tw/*`
- Stack directory: `/opt/last-keep`
- Volume: `last-keep-data` mounted at `/data`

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
      PORT: ${PORT:-4000}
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
fi

printf '%s' "$GITHUB_TOKEN" | docker login ghcr.io --username "$GHCR_USERNAME" --password-stdin
export IMAGE_TAG DOMAIN
docker compose -f docker-compose.prod.yml pull app
docker compose -f docker-compose.prod.yml up -d --wait --remove-orphans app
docker logout ghcr.io || true
docker image prune -f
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
