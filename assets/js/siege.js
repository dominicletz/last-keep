import { nearby, paintChart } from "./siege/atlas.js"
import { Socket } from "phoenix"
import { draw, portrait, landPainting } from "./siege/world.js"
import { controls } from "./siege/controls.js"
import { sound } from "./siege/sound.js"

const $ = (selector) => document.querySelector(selector)
const touch = matchMedia("(pointer: coarse)")
const roles = {
  knight: ["Cleave nearby foes and heal your party.", "Shield bash", "Rally"],
  ranger: ["Pick off distant foes and rain arrows.", "Volley", "Arrow storm"],
  mage: ["Freeze crowds and call down meteors.", "Frost nova", "Meteor"]
}
const cards = [...document.querySelectorAll("[data-role]")]
const field = $("#field")
const context = field.getContext("2d")
const audio = sound($("#sound"))
let role,
  channel,
  id,
  state,
  last,
  received,
  connected = false
let waypoint
let camera = { x: 0, y: 0 }
const lands = ["Greenlands", "Frostlands", "Ashlands", "Drowned Kingdom", "Dark Citadel"]
const atlas = $("#atlas")
const claimText = {
  mine: "Mine · +2 stone",
  village: "Reclaim · 2 stone",
  ruin: "Search ruins",
  shrine: "Restore party"
}
const rewards = {
  mine: "Mined 2 stone",
  village: "Outpost secured · Gate revealed · +2 timber each dawn",
  ruin: "Found a relic · Everyone gains an upgrade",
  shrine: "Party healed · Keep restored"
}
function showMap(view) {
  $("#atlas h2").textContent = view.land + " / 5 · " + view.landName
  $("#quest").textContent =
    (view.wave === 1 ? "Survive night one. " : "") +
    (seal(view) || "Destroy the four gates.") +
    " · " +
    Math.round(view.explored.length / 6.4) +
    "% explored"
  paintChart($("#chart"), view, id, true, landPainting(context), waypoint)
}
function map(open = atlas.hidden) {
  if (!state || ["over", "won"].includes(state.phase)) open = false
  atlas.hidden = !open
  if (open) showMap(state)
}
$("#map-toggle").onclick = $("#compass").onclick = () => map()
$("#chart").onclick = (event) => {
  const box = event.currentTarget.getBoundingClientRect()
  waypoint = {
    x: ((event.clientX - box.left) * 4096) / box.width - 1408,
    y: ((event.clientY - box.top) * 2560) / box.height - 920
  }
  map(false)
}
$("#close-map").onclick = () => map(false)
Object.defineProperty(window, "__siege", { get: () => ({ view: state, id, camera }) })
let input,
  chosen,
  hover,
  tip,
  tipUntil = 0

function select(next) {
  role = next
  for (const card of cards) card.setAttribute("aria-pressed", String(card.dataset.role === role))
  $("#specialty").textContent = roles[role][0]
  $('[data-action="skill"] span').textContent = roles[role][1]
  $('[data-action="ultimate"] span').textContent = roles[role][2]
}

for (const card of cards) card.onclick = () => select(card.dataset.role)
select("knight")
$("#help").onclick = () => $("#guide").showModal()

function command(action, fields = {}) {
  if (connected) channel.push("command", { action, ...fields })
}
function message(text) {
  tip = text
  tipUntil = performance.now() + 1800
}

function choose(kind) {
  if (!state) return
  if (kind && state.wood < { tower: 8, wall: 4, repair: 5 }[kind])
    return message("Earn more timber by defeating enemies")
  tipUntil = 0
  chosen = kind === chosen ? null : kind
  if (kind === "repair") {
    chosen = null
    if (state.hp === state.maxHp) message("Keep already at full health")
    else command("build", { kind })
  }
  for (const button of document.querySelectorAll("[data-kind]")) {
    button.classList.toggle("selected", button.dataset.kind === chosen)
  }
}

function siteAt(event) {
  const box = field.getBoundingClientRect()
  const x = camera.x + ((event.clientX - box.left) * 1280) / box.width
  const y = camera.y + ((event.clientY - box.top) * 720) / box.height
  return state.sites.find((s) => Math.hypot(s.x - x, s.y - y) < 52)
}
field.onpointermove = (event) => (hover = siteAt(event)?.id)
field.onpointerleave = () => (hover = null)
field.onpointerdown = (event) => {
  const site = siteAt(event)
  if (!site) {
    if (chosen) message("Select an empty building site")
    else command("strike")
    return
  }
  if (site.kind) return message(site.kind + "  ·  " + site.hp + " / " + site.maxHp)
  if (!chosen) return message("Choose Wall or Tower first")
  if (state.enemies.some((e) => Math.hypot(e.x - site.x, e.y - site.y) < 40)) return message("Clear the site first")
  command("build", { kind: chosen, site: site.id })
  choose(null)
}
$("#horn").onclick = () => command("start")
$("#restart").onclick = () => {
  choose(null)
  command(state.phase === "won" && state.land < 5 ? "next" : "restart")
}
$("#invite").onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href)
    message("Invite link copied")
  } catch {
    window.prompt("Copy this invite link", location.href)
  }
}
for (const button of document.querySelectorAll("[data-upgrade]")) {
  button.onclick = () => command("upgrade", { kind: button.dataset.upgrade })
}
const combat = [...document.querySelectorAll("[data-action]")]
function update(view) {
  last = state
  state = view
  received = performance.now()
  const me = view.players.find((p) => p.id === id)
  if (!me) return
  audio.update(view)
  const location = nearby(view, me)
  $("#claim").hidden = !location || !me.hp || ["over", "won"].includes(view.phase)
  if (location) {
    $("#claim").textContent =
      location.kind === "village" && view.stone < 2
        ? "Need 2 stone · Find a mine"
        : claimText[location.kind] + (touch.matches ? "" : " [F]")
  }
  if (last && last.terrainSeed === view.terrainSeed) {
    const claimed = view.landmarks.find(
      (p) => p.claimed && last.landmarks.some((prev) => prev.id === p.id && !prev.claimed)
    )
    if (claimed) message(rewards[claimed.kind])
    if (view.liberated > last.liberated) message("Gate shattered · Road secured")
  } else {
    waypoint = null
    tipUntil = 0
    choose(null)
    map(false)
  }
  $("#land").textContent = view.landName
  $("#progress").textContent = view.liberated + "/4"
  $("#stone").textContent = view.stone + " stone"
  $("#recall").textContent = me.recall ? "Home " + Math.ceil(me.recall) : touch.matches ? "Home" : "Home [B]"
  $("#recall").disabled = !!me.recall
  paintChart($("#mini"), view, id, false, null, waypoint)
  if (!atlas.hidden) showMap(view)
  field.setAttribute(
    "aria-label",
    view.players.map((p) => p.name + " " + p.role).join(", ") +
      " · " +
      view.enemies.length +
      " enemies · " +
      view.sites.map((s) => s.kind || "empty").join(", ")
  )
  $("#invite").textContent = "Invite · " + view.players.length
  $('[data-upgrade="haste"]').disabled = !me.canHaste
  const { wave, hp, maxHp, wood, kills, time, phase } = view
  $("#health").textContent = hp + " / " + maxHp
  $("#meter").max = maxHp
  $("#meter").value = hp
  $("#stock").textContent = wood + " timber"
  $("#clock").textContent =
    (phase === "build" ? "Prepare" : "Night") + " " + wave + (time ? " · " + time + "s" : " · " + kills + " slain")
  const finished = phase === "over" || phase === "won"
  $("#perks").hidden = !me.points || finished
  $("#perks strong").textContent = "Level up ×" + me.points
  $("#horn").hidden = phase !== "build"
  $("#end").hidden = !finished
  if (finished) map(false)
  if (phase === "won") {
    const next = lands[view.land]
    $("#end h2").textContent = next ? view.landName + " liberated" : "The five lands are free"
    $("#end p").textContent = next
      ? "All four gates have fallen. Sail together to keep your upgrades."
      : "You destroyed the last gate of the Dark Citadel. The campaign is complete."
    $("#restart").textContent = next ? "Sail to " + next : "New campaign"
  }
  if (phase === "over" && last?.phase !== "over") {
    $("#end h2").textContent = "Keep fallen"
    $("#restart").textContent = "Fight again"
    const best = Math.max(wave, Number(localStorage.getItem("bestNight")) || 0)
    localStorage.setItem("bestNight", best)
    $("#end p").textContent = "Night " + wave + " · " + kills + " slain · Best night " + best
  }
  for (const button of combat) {
    const cd = me[button.dataset.action]
    if (cd > 0) button.dataset.cd = cd < 1 ? cd.toFixed(1) : Math.ceil(cd)
    else delete button.dataset.cd
  }
  $("#notice").textContent = guidance(view, me)
}

function seal(view) {
  if (view.lastSeal === "outpost") return "Last gate · Reclaim a village with 2 stone"
  if (view.lastSeal === "night") return "Last gate · Survive night two"
  return ""
}

function guidance(view, me) {
  if (view.phase === "over" || view.phase === "won") return ""
  if (!me.hp) return "Fallen · Returning soon"
  if (received < tipUntil) return tip
  if (chosen) return "Place " + chosen + " on an open site"
  const gate = view.gates.find((g) => g.hp && Math.hypot(me.x - g.x, me.y - g.y) <= 165)
  if (gate && view.liberated === 3 && view.lastSeal) return seal(view)
  if (gate)
    return view.wave === 1
      ? "Sealed · Survive night one to attack"
      : "Hold Strike to break the gate · Each hit costs health"
  if (nearby(view, me)) return ""
  if (Math.hypot(me.x - 640, me.y - 360) > 550) {
    if (touch.matches) return view.phase === "night" ? "Keep under siege · Tap Home" : "Tap the map to set a waypoint"
    return view.phase === "night" ? "Keep under siege · B to return" : "Explore the fog · M for map · B for home"
  }
  if (view.liberated === 3 && view.lastSeal) return seal(view)
  if (view.cache) return "Collect the chest or hunt a gate before nightfall"
  if (view.phase === "build") {
    if (view.wood < 4 || view.sites.every((site) => site.kind)) return "Ready · Start the night"
    return view.wave === 1
      ? "Scout beyond the roads · Survive night one to attack the gates"
      : "Follow a road to its gate · Hold Strike to destroy it"
  }
  if (view.enemies.some((e) => e.kind === "hexer")) return "Hunt the purple hexer before it breaks the keep"
  if (!view.kills) return "Move into range and hold Strike or Space"
  return ""
}

function blend(before, current, t) {
  const positions = new Map(before.map((p) => [p.id, p]))
  return current.map((p) => {
    const from = positions.get(p.id)
    if (!from || Math.hypot(from.x - p.x, from.y - p.y) > 60) return p
    return { ...p, x: from.x + (p.x - from.x) * t, y: from.y + (p.y - from.y) * t }
  })
}
function frame(now) {
  if (!state) {
    for (const card of cards) {
      const ctx = card.querySelector("canvas").getContext("2d")
      ctx.clearRect(0, 0, 96, 96)
      portrait(ctx, card.dataset.role, now)
    }
  } else {
    const t = Math.max(0, Math.min(1, (now - received) / 50))
    const scene =
      last && t < 1
        ? {
            ...state,
            players: blend(last.players, state.players, t),
            enemies: blend(last.enemies, state.enemies, t)
          }
        : state
    camera = draw(context, scene, id, now, hover, chosen)
    if (waypoint) {
      const me = scene.players.find((p) => p.id === id)
      const dx = waypoint.x - me.x,
        dy = waypoint.y - me.y
      if (Math.hypot(dx, dy) < 75) waypoint = null
      else {
        context.save()
        context.translate(me.x - camera.x, me.y - camera.y)
        context.rotate(Math.atan2(dy, dx))
        context.beginPath()
        context.moveTo(118, 0)
        context.lineTo(94, 11)
        context.lineTo(100, 0)
        context.lineTo(94, -11)
        context.closePath()
        context.strokeStyle = "#192134"
        context.lineWidth = 4
        context.stroke()
        context.fillStyle = "#83f7f5"
        context.fill()
        context.restore()
      }
    }
    if (input.striking() && scene.phase !== "over") {
      const me = scene.players.find((p) => p.id === id)
      if (me?.hp) {
        context.save()
        context.strokeStyle = "#ffdf8d99"
        context.lineWidth = 2
        context.setLineDash([6, 8])
        context.beginPath()
        context.arc(me.x - camera.x, me.y - camera.y, me.reach, 0, Math.PI * 2)
        context.stroke()
        context.restore()
      }
    }
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

const socket = new Socket("/socket")
function enter(code, seat) {
  $("#start-button").disabled = true
  $("#error").textContent = ""
  socket.connect()
  channel = socket.channel("siege:" + code, seat)
  channel.on("state", update)
  channel.on("checkpoint", ({ land, ticket }) => {
    if (land >= Number(localStorage.getItem("campaignLand") || 1)) {
      localStorage.setItem("campaignLand", land)
      localStorage.setItem("campaignTicket", ticket)
    }
  })
  channel.onError(() => {
    connected = false
    $("#notice").textContent = "Reconnecting…"
  })
  channel.onClose(() => {
    connected = false
    $("#notice").textContent = "Disconnected · Reload to return"
  })
  function failed({ reason } = {}) {
    channel.leave()
    if (state) $("#notice").textContent = reason || "Connection lost · Reload to return"
    $("#error").textContent = reason || "Could not connect. Try again."
    $("#start-button").disabled = false
  }
  channel
    .join()
    .receive("ok", (reply) => {
      id = reply.id
      connected = true
      if (!state) {
        sessionStorage.setItem("seat-" + code, JSON.stringify(seat))
        if (!document.body.dataset.code) history.pushState({}, "", "/play/" + code)
        $("#menu").hidden = true
        $("#match").hidden = false
        input = controls(command, choose, map)
      } else {
        input.resendMovement()
      }
      update(reply.state)
    })
    .receive("error", failed)
    .receive("timeout", failed)
}
function seatToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("")
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-")
}

const invite = document.body.dataset.code
const unlock = Number(localStorage.getItem("campaignLand"))
const checkpoint = localStorage.getItem("campaignTicket")
if (!invite && checkpoint && lands[unlock - 1]) {
  $("#continue").textContent = "Continue · " + lands[unlock - 1]
  $("#continue").hidden = false
}
const previous = sessionStorage.getItem("seat-" + invite)
if (invite && previous) {
  const seat = JSON.parse(previous)
  select(seat.role)
  enter(invite, seat)
}
$("#menu form").onsubmit = (event) => {
  event.preventDefault()
  const code =
    invite || [...crypto.getRandomValues(new Uint8Array(6))].map((n) => String.fromCharCode(65 + (n % 26))).join("")
  const saved = !invite && event.submitter?.id === "continue" ? { checkpoint } : {}
  enter(code, {
    ...saved,
    token: seatToken(),
    name: $("#name").value.trim() || role[0].toUpperCase() + role.slice(1),
    role
  })
}
window.onpopstate = () => location.reload()
