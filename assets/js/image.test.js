import assert from "node:assert/strict"
import { execFile, execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { promisify } from "node:util"
import { fileURLToPath } from "node:url"

const assetsDir = fileURLToPath(new URL("..", import.meta.url))
const root = path.resolve(assetsDir, "..")

function copySources(dockerfile) {
  const sources = []
  for (const line of dockerfile.split("\n")) {
    const trimmed = line.trim()
    if (!trimmed.startsWith("COPY ")) continue
    const tokens = trimmed
      .split(/\s+/)
      .slice(1)
      .filter((part) => !part.startsWith("--"))
    tokens.pop()
    sources.push(...tokens)
  }
  return sources
}

function covers(sources, rel) {
  return sources.some((source) => {
    const normalized = source.replace(/\/$/, "")
    return rel === normalized || rel.startsWith(`${normalized}/`)
  })
}

function localImports(file) {
  const text = fs.readFileSync(file, "utf8")
  return [...text.matchAll(/from\s+["'](\.[^"']+)["']/g)].map((match) => match[1])
}

function resolveImport(fromFile, spec) {
  let target = path.resolve(path.dirname(fromFile), spec)
  if (!path.extname(target)) {
    if (fs.existsSync(`${target}.js`)) target += ".js"
    else if (fs.existsSync(path.join(target, "index.js"))) target = path.join(target, "index.js")
  }
  return target
}

function bundleFiles(entry) {
  const files = []
  const seen = new Set()
  const queue = [entry]
  while (queue.length) {
    const file = queue.pop()
    if (seen.has(file)) continue
    seen.add(file)
    files.push(file)
    for (const spec of localImports(file)) queue.push(resolveImport(file, spec))
  }
  return files
}

function missingCopies(dockerfile, entry) {
  const sources = copySources(dockerfile)
  const problems = []
  for (const file of bundleFiles(entry)) {
    if (!file.startsWith(`${root}${path.sep}`)) {
      problems.push(`${file} is outside the repo`)
      continue
    }
    const rel = path.relative(root, file).split(path.sep).join("/")
    if (!covers(sources, rel)) problems.push(`${rel} is imported by the client and is not copied into the production image`)
  }
  return problems
}

test("the deploy uses the shared caddy-docker-proxy, redirects agentyard, and waits on /health before the smoke", () => {
  assert.equal(fs.existsSync(path.join(root, "Caddyfile")), false, "legacy Caddyfile must be removed")

  const compose = fs.readFileSync(path.join(root, "docker-compose.prod.yml"), "utf8")
  assert.doesNotMatch(compose, /^\s{2}caddy:/m, "app compose must not bundle caddy")
  assert.doesNotMatch(compose, /80:80|443:443/, "app compose must not bind host ports 80/443")
  assert.match(compose, /letz-proxy:\s*\n\s*external:\s*true/)
  assert.match(compose, /PHX_HOST:\s*\$\{DOMAIN:-last-keep\.letz\.tw\}/)
  assert.match(compose, /caddy_0:\s*\$\{DOMAIN:-last-keep\.letz\.tw\}/)
  assert.match(compose, /caddy_0\.reverse_proxy:\s*"\{\{upstreams 4000\}\}"/)
  assert.match(compose, /PORT: "4000"/)
  assert.match(compose, /caddy_0\.reverse_proxy\.stream_close_delay: "2h"/)
  assert.match(compose, /caddy_1:\s*\$\{REDIRECT_FROM_DOMAIN:-agentyard\.letz\.tw\}/)
  assert.match(compose, /caddy_1\.redir:\s*"https:\/\/\$\{DOMAIN:-last-keep\.letz\.tw\}\{uri\} permanent"/)

  const proxyCompose = fs.readFileSync(path.join(root, "deploy/proxy-compose.yml"), "utf8")
  assert.match(proxyCompose, /image:\s*lucaslorentz\/caddy-docker-proxy:2\.13-alpine/)
  assert.match(proxyCompose, /"80:80"/)
  assert.match(proxyCompose, /"443:443"/)
  assert.match(proxyCompose, /CADDY_INGRESS_NETWORKS:\s*letz-proxy/)
  assert.match(proxyCompose, /\/var\/run\/docker\.sock:\/var\/run\/docker\.sock:ro/)
  assert.match(proxyCompose, /letz-proxy:\s*\n\s*external:\s*true/)

  const stripComments = (script) =>
    script
      .split("\n")
      .filter((line) => !line.trimStart().startsWith("#"))
      .join("\n")

  const ensureProxy = fs.readFileSync(path.join(root, "deploy/ensure-proxy.sh"), "utf8")
  assert.match(ensureProxy, /flock\s+9/)
  assert.match(ensureProxy, /docker network create letz-proxy/)
  assert.match(ensureProxy, /com\.docker\.compose\.project=last-keep/)
  assert.match(ensureProxy, /com\.docker\.compose\.service=caddy/)
  assert.doesNotMatch(stripComments(ensureProxy), /--force-recreate/)

  const remote = fs.readFileSync(path.join(root, "deploy/remote.sh"), "utf8")
  assert.match(remote, /ensure-proxy\.sh/)
  assert.match(remote, /up -d --wait --remove-orphans app/)
  assert.doesNotMatch(stripComments(remote), /--force-recreate/)
  assert.doesNotMatch(stripComments(remote), /up -d .*caddy/)

  const ready = fs.readFileSync(path.join(root, "deploy/ready.sh"), "utf8")
  assert.match(ready, /READY_STREAK:-3/)
  assert.match(ready, /last-keep\.letz\.tw/)

  const workflow = fs.readFileSync(path.join(root, ".github/workflows/deploy.yml"), "utf8")
  const firstReady = workflow.indexOf("bash deploy/ready.sh")
  const redirectCheck = workflow.indexOf("Verify legacy domain redirects permanently")
  const install = workflow.indexOf("npx playwright install chromium --with-deps")
  const again = workflow.indexOf("bash deploy/ready.sh", install)
  const smoke = workflow.indexOf("npx playwright test", install)
  assert.ok(firstReady > -1 && redirectCheck > firstReady, "redirect check should run after /health is ready")
  assert.ok(install > -1 && again > install && smoke > again, "the smoke has to wait until the live game is still answering")
  assert.match(workflow, /BASE_URL:\s*https:\/\/\$\{\{\s*env\.DEPLOY_DOMAIN\s*\}\}/)
  assert.match(workflow, /deploy\/proxy-compose\.yml/)
  assert.match(workflow, /deploy\/ensure-proxy\.sh/)
  assert.match(workflow, /'\/r\/TEST' '\/play\/TESTER\?name=A%20B&hero=ranger'/)
  assert.match(workflow, /"\$GITHUB_TOKEN" \| ssh/)
  assert.doesNotMatch(workflow, /GITHUB_TOKEN='\$GITHUB_TOKEN'/)
})

function deployHost(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "last-keep-deploy-"))
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }))
  const proxy = path.join(tmp, "proxy")
  const bin = path.join(tmp, "bin")
  fs.mkdirSync(proxy)
  fs.mkdirSync(bin)
  fs.writeFileSync(
    path.join(bin, "docker"),
    `#!/bin/bash
set -eu
echo "$*" >> "$DEPLOY_PATH/calls"
case "$*" in
  login*)
    [[ "$DOCKER_CONFIG" == "$TMPDIR/"* ]]
    echo "$DOCKER_CONFIG" > "$DEPLOY_PATH/auth"
    cat > "$DOCKER_CONFIG/token"
    ;;
  "compose -f docker-compose.prod.yml pull app")
    if [ -n "$PEER" ]; then
      touch "$TMPDIR/$IMAGE_TAG.ready"
      for i in {1..300}; do
        [ ! -f "$TMPDIR/$PEER.ready" ] || break
        sleep 0.01
      done
      test -f "$TMPDIR/$PEER.ready"
    fi
    test "$(cat "$DOCKER_CONFIG/token")" = "$IMAGE_TAG"
    test "$IMAGE_TAG" != broken
    ;;
  "network inspect letz-proxy") test -f "$PROXY_DIR/network" ;;
  "network create letz-proxy") touch "$PROXY_DIR/network" ;;
  inspect*) cat "$PROXY_DIR/state" ;;
  ps*) [ ! -f "$PROXY_DIR/legacy" ] || echo legacy-id ;;
  "start letz-proxy"|*" up -d --no-recreate caddy") echo true > "$PROXY_DIR/state" ;;
  "compose -f docker-compose.prod.yml up -d --wait --remove-orphans app") test "$(cat "$PROXY_DIR/state")" = true ;;
  *) echo "unexpected docker $*" >&2; exit 1 ;;
esac
`,
    { mode: 0o755 }
  )
  function game(name, peer = "") {
    const dir = path.join(tmp, name)
    fs.mkdirSync(dir)
    for (const file of ["deploy/remote.sh", "deploy/ensure-proxy.sh", "deploy/proxy-compose.yml", "docker-compose.prod.yml"]) {
      fs.copyFileSync(path.join(root, file), path.join(dir, path.basename(file)))
    }
    const options = {
      cwd: dir,
      env: {
        ...process.env,
        PATH: `${bin}:${process.env.PATH}`,
        TMPDIR: tmp,
        DEPLOY_PATH: dir,
        PROXY_DIR: proxy,
        DOMAIN: "last-keep.letz.tw",
        REDIRECT_FROM_DOMAIN: "agentyard.letz.tw",
        IMAGE_TAG: name,
        PEER: peer,
        GHCR_USERNAME: "dominicletz",
        GITHUB_TOKEN: name,
        DOCKER_CONFIG: path.join(tmp, "shared")
      }
    }
    const read = (file) => fs.readFileSync(path.join(dir, file), "utf8")
    return {
      options,
      envPath: path.join(dir, ".env"),
      run: () => promisify(execFile)("bash", ["remote.sh"], options),
      calls: () => read("calls"),
      auth: () => read("auth").trim()
    }
  }
  return { proxy, game }
}

test("remote.sh migrates an existing .env to the new domain while preserving secrets", (t) => {
  const { game } = deployHost(t)
  const app = game("deadbeef")
  const { envPath, options } = app
  // Deliberately omit the trailing newline to ensure awk keeps keys separated.
  fs.writeFileSync(
    envPath,
    "SECRET_KEY_BASE=keepme\nPHX_HOST=agentyard.letz.tw\nDOMAIN=agentyard.letz.tw\nPORT=4000\nPERF_KEEP_TOKEN=tok123",
    { mode: 0o600 }
  )

  options.env.GITHUB_TOKEN = ""
  execFileSync("bash", ["remote.sh"], { ...options, input: "deadbeef\n" })

  const updated = fs.readFileSync(envPath, "utf8")
  const lines = updated.trimEnd().split("\n")
  assert.ok(lines.includes("SECRET_KEY_BASE=keepme"))
  assert.ok(lines.includes("PERF_KEEP_TOKEN=tok123"))
  assert.ok(lines.includes("PORT=4000"))
  assert.ok(lines.includes("PHX_HOST=last-keep.letz.tw"))
  assert.ok(lines.includes("DOMAIN=last-keep.letz.tw"))
  assert.ok(!updated.includes("agentyard.letz.tw"))
  assert.equal(fs.statSync(envPath).mode & 0o777, 0o600)

  const calls = app.calls()
  assert.match(calls, /network inspect letz-proxy/)
  assert.match(calls, /compose -f .*docker-compose\.yml --project-directory .* up -d/)
  assert.match(calls, /compose -f docker-compose\.prod\.yml up -d --wait --remove-orphans app/)
  assert.doesNotMatch(calls, /--force-recreate/)
  assert.match(calls, /network create letz-proxy/)
  assert.match(calls, /pull app/)
  assert.ok(calls.indexOf("pull app") < calls.indexOf("network inspect"))
  assert.equal(fs.existsSync(app.auth()), false)
})

test("concurrent games pull with separate credentials and bootstrap one proxy", async (t) => {
  const { game } = deployHost(t)
  const a = game("first", "second")
  const b = game("second", "first")
  await Promise.all([a.run(), b.run()])
  assert.notEqual(a.auth(), b.auth())
  const calls = a.calls() + b.calls()
  assert.equal(calls.match(/network create letz-proxy/g)?.length, 1)
  assert.equal(calls.match(/up -d --no-recreate caddy/g)?.length, 1)
  for (const app of [a, b]) {
    assert.equal(fs.existsSync(app.auth()), false)
    assert.match(app.calls(), /up -d --wait --remove-orphans app/)
    assert.doesNotMatch(app.calls(), /logout|prune| down|rm -f/)
  }
})

test("a second game leaves the host proxy configuration and containers alone", async (t) => {
  const { game, proxy } = deployHost(t)
  const config = path.join(proxy, "docker-compose.yml")
  fs.writeFileSync(config, "operator configuration")
  fs.writeFileSync(path.join(proxy, "network"), "")
  fs.writeFileSync(path.join(proxy, "legacy"), "")
  fs.writeFileSync(path.join(proxy, "state"), "true")
  const live = game("live")
  await live.run()
  assert.doesNotMatch(live.calls(), /ps |start |--project-directory|network create/)

  fs.writeFileSync(path.join(proxy, "state"), "false")
  const stopped = game("stopped")
  await stopped.run()
  assert.match(stopped.calls(), /start letz-proxy/)
  assert.doesNotMatch(stopped.calls(), /--project-directory/)
  assert.equal(fs.readFileSync(config, "utf8"), "operator configuration")
})

test("failed pulls clean up credentials and a legacy proxy needs a deliberate cutover", async (t) => {
  const { game, proxy } = deployHost(t)
  const broken = game("broken")
  await assert.rejects(broken.run())
  assert.match(broken.calls(), /pull app/)
  assert.doesNotMatch(broken.calls(), /network|inspect|up -d/)
  assert.equal(fs.existsSync(broken.auth()), false)

  fs.writeFileSync(path.join(proxy, "legacy"), "")
  const migration = game("migration")
  await assert.rejects(migration.run(), /Legacy Last Keep Caddy/)
  assert.doesNotMatch(migration.calls(), /rm -f| down|up -d/)
})

test("the production image copies every module the client bundle imports", () => {
  const dockerfile = fs.readFileSync(path.join(root, "Dockerfile.prod"), "utf8")
  const entry = path.join(assetsDir, "js/app.js")
  assert.deepEqual(missingCopies(dockerfile, entry), [])
  const withoutModels = dockerfile.replace("COPY assets/models ./assets/models\n", "")
  const missing = missingCopies(withoutModels, entry)
  assert.ok(missing.some((line) => line.includes("assets/models/registry.js")))
})
