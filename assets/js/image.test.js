import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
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
})

test("remote.sh migrates an existing .env to the new domain while preserving secrets", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "last-keep-deploy-"))
  try {
    const deployDir = path.join(tmp, "app")
    const proxyDir = path.join(tmp, "proxy")
    const binDir = path.join(tmp, "bin")
    fs.mkdirSync(deployDir)
    fs.mkdirSync(binDir)

    fs.copyFileSync(path.join(root, "deploy/remote.sh"), path.join(deployDir, "remote.sh"))
    fs.copyFileSync(path.join(root, "deploy/ensure-proxy.sh"), path.join(deployDir, "ensure-proxy.sh"))
    fs.copyFileSync(path.join(root, "deploy/proxy-compose.yml"), path.join(deployDir, "proxy-compose.yml"))
    fs.copyFileSync(path.join(root, "docker-compose.prod.yml"), path.join(deployDir, "docker-compose.prod.yml"))

    // Deliberately omit the trailing newline to ensure awk keeps keys separated.
    const envPath = path.join(deployDir, ".env")
    fs.writeFileSync(
      envPath,
      "SECRET_KEY_BASE=keepme\nPHX_HOST=agentyard.letz.tw\nDOMAIN=agentyard.letz.tw\nPORT=4000\nPERF_KEEP_TOKEN=tok123",
      { mode: 0o600 }
    )

    const logFile = path.join(tmp, "docker.log")
    const fakeDocker = path.join(binDir, "docker")
    fs.writeFileSync(
      fakeDocker,
      `#!/bin/sh
echo "$*" >> "${logFile}"
if [ "$1" = "inspect" ]; then
  echo "true"
fi
exit 0
`,
      { mode: 0o755 }
    )

    execFileSync("bash", ["remote.sh"], {
      cwd: deployDir,
      env: {
        ...process.env,
        PATH: `${binDir}:${process.env.PATH}`,
        DEPLOY_PATH: deployDir,
        PROXY_DIR: proxyDir,
        DOMAIN: "last-keep.letz.tw",
        REDIRECT_FROM_DOMAIN: "agentyard.letz.tw",
        IMAGE_TAG: "deadbeef",
        GHCR_USERNAME: "dominicletz",
        GITHUB_TOKEN: "dummy"
      }
    })

    const updated = fs.readFileSync(envPath, "utf8")
    const lines = updated.trimEnd().split("\n")
    assert.ok(lines.includes("SECRET_KEY_BASE=keepme"))
    assert.ok(lines.includes("PERF_KEEP_TOKEN=tok123"))
    assert.ok(lines.includes("PORT=4000"))
    assert.ok(lines.includes("PHX_HOST=last-keep.letz.tw"))
    assert.ok(lines.includes("DOMAIN=last-keep.letz.tw"))
    assert.ok(!updated.includes("agentyard.letz.tw"))
    assert.equal(fs.statSync(envPath).mode & 0o777, 0o600)

    const calls = fs.readFileSync(logFile, "utf8")
    assert.match(calls, /network inspect letz-proxy/)
    assert.match(calls, /compose -f .*docker-compose\.yml --project-directory .* up -d/)
    assert.match(calls, /compose -f docker-compose\.prod\.yml up -d --wait --remove-orphans app/)
    assert.doesNotMatch(calls, /--force-recreate/)
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test("the production image copies every module the client bundle imports", () => {
  const dockerfile = fs.readFileSync(path.join(root, "Dockerfile.prod"), "utf8")
  const entry = path.join(assetsDir, "js/app.js")
  assert.deepEqual(missingCopies(dockerfile, entry), [])
  const withoutModels = dockerfile.replace("COPY assets/models ./assets/models\n", "")
  const missing = missingCopies(withoutModels, entry)
  assert.ok(missing.some((line) => line.includes("assets/models/registry.js")))
})
