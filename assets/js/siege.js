import { createHud } from "./siege/hud.js"
import { landSignals } from "./siege/signals.js"
import { visibleSignals } from "./siege/land-effects.js"
import { rewards } from "./siege/rewards.js"
import { celebrate } from "./siege/celebration.js"
import { paintChart } from "./siege/atlas.js"
import { lands, showOutcome } from "./siege/voyage.js"
import { icon } from "./siege/icons.js"
import { Socket } from "phoenix"
import { draw, portrait, landPainting } from "./siege/world.js"
import { controls } from "./siege/controls.js"
import { sound } from "./siege/sound.js"

const $ = (selector) => document.querySelector(selector)

const roles = {
  knight: "Cleave nearby foes and heal your party.",
  ranger: "Pick off distant foes and rain arrows.",
  mage: "Freeze crowds and call down meteors."
}
const cards = [...document.querySelectorAll("[data-role]")]
const field = $("#field")
const context = field.getContext("2d")
const audio = sound($("#sound"))
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)")
let role,
  channel,
  id,
  state,
  last,
  received,
  connected = false
let waypoint
let camera = { x: 0, y: 0 }
let hud, input, tipTimer
let celebrations = []
let signals = []
const finds = {
  mine: "Mined 2 stone",
  village: "Outpost secured · Gate revealed · +2 timber each dawn",
  ruin: "Found a relic · Everyone gains an upgrade",
  shrine: "Party healed · Keep restored"
}
function showMap(symbols) {
  const view = state
  $("#atlas h2").textContent = view.land + " / 5 · " + view.landName
  const explored = Math.round(view.explored.length / 6.4)
  $("#quest").textContent =
    objective(view) + " · " + explored + "% explored" + (view.time ? " · " + view.time + "s" : "")
  const marks = $("#road-marks")
  if (marks.dataset.liberated !== String(view.liberated)) {
    marks.dataset.liberated = view.liberated
    marks.replaceChildren(...view.lanes.map((_, i) => icon(i < view.liberated ? "bloom" : "gate")))
  }
  paintChart($("#chart"), view, id, landPainting(context), waypoint, symbols)
}
$("#chart").onclick = (event) => {
  const box = event.currentTarget.getBoundingClientRect()
  waypoint = {
    x: ((event.clientX - box.left) * 4096) / box.width - 1408,
    y: ((event.clientY - box.top) * 2560) / box.height - 920
  }
  hud.map(false)
}
Object.defineProperty(window, "__siege", { get: () => ({ view: state, id, camera }) })
function select(next) {
  role = next
  for (const card of cards) card.setAttribute("aria-pressed", String(card.dataset.role === role))
  $("#specialty").textContent = roles[role]
}

for (const card of cards) card.onclick = () => select(card.dataset.role)
select("knight")
$("#help").onclick = () => $("#guide").showModal()

function command(action, fields = {}) {
  if (!connected) return
  if (state?.phase === "won" && ["strike", "ultimate", "skill", "dash"].includes(action)) return
  channel.push("command", { action, ...fields })
}
function message(text, symbol) {
  clearTimeout(tipTimer)
  const notice = $("#notice")
  notice.textContent = ""
  if (text) {
    const words = document.createElement("span")
    words.textContent = text
    if (symbol) notice.append(icon(symbol))
    notice.append(words)
  }
  if (text)
    tipTimer = setTimeout(() => {
      $("#notice").textContent = ""
    }, 1800)
}

$("#restart").onclick = () => command(state.phase === "won" && state.land < 5 ? "next" : "restart")
$("#stay").onclick = () => $("#end").close()
$("#invite").onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href)
    message("Invite link copied", "party")
  } catch {
    window.prompt("Copy this invite link", location.href)
  }
}
function update(view) {
  const changes = landSignals(state, view)
  last = state?.terrainSeed === view.terrainSeed ? state : null
  state = view
  received = performance.now()
  const me = view.players.find((p) => p.id === id)
  if (!me) return
  const events = rewards(last, view)
  if (!last) {
    waypoint = null
    celebrations = []
    signals = []
    $("#news").textContent = ""
    message("")
  } else {
    if (me.hp === 0 && last.players.find((p) => p.id === id)?.hp) message("Fallen · Returning shortly", "vigor")
  }
  for (const change of changes) {
    if (change.kind === "claim") $("#news").textContent = finds[change.place]
    if (change.kind === "liberate") $("#news").textContent = "Gate shattered · Road secured"
    if (change.kind === "alarm") $("#news").textContent = "Keep under attack"
    if (reduceMotion.matches && (change.kind === "victory" || change.kind === "sail")) continue
    signals.push({ ...change, start: received })
  }
  for (const event of events) celebrations.push({ ...event, start: received })
  if (view.ship && !last?.ship) {
    waypoint = null
    $("#news").textContent = view.landName + " liberated · Explore or return to the skyship"
  }
  audio.update(view, id, events, !last, changes)
  hud.observe(view, me, last, received, changes)
  field.setAttribute(
    "aria-label",
    view.players.map((p) => p.name + " " + p.role).join(", ") +
      " · " +
      view.enemies.length +
      " enemies · " +
      view.sites.map((s) => s.kind || "empty").join(", ")
  )
  if (view.phase === "over" && !$("#end").open) showOutcome(view)
  else if ($("#end").open && view.phase !== "over" && !me.canSail) $("#end").close()
}

function objective(view) {
  if (view.ship) return "Land liberated · Skyship at the keep"
  if (view.wave === 1) {
    if (view.phase === "build" && !view.gates.length) return "Explore, then sound the horn"
    return "Survive night one"
  }
  if (view.liberated < 3) return "Find and break the gates"
  if (view.lastSeal === "outpost") return "Reclaim a village · 2 stone"
  if (view.lastSeal === "night") return "Survive night two"
  return "Break the last gate"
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
    if (signals.length) signals = visibleSignals(signals, now)
    camera = draw(context, scene, id, now, hud.hover, hud.chosen, signals, hud.symbols)
    const me = scene.players.find((p) => p.id === id)
    hud.place(scene, me, camera)
    if (celebrations.length || hud.perk) {
      context.save()
      context.translate(-camera.x, -camera.y)
      celebrations = celebrations.filter((event) => now - event.start < 1300)
      for (const event of celebrations) {
        const hero = scene.players.find((p) => p.id === event.hero)
        if (hero) celebrate(context, hero, event.kind, (now - event.start) / 1300, hero === me)
      }
      if (hud.perk) celebrate(context, me, hud.perk, (now % 1300) / 1300, true)
      context.restore()
    }
    if (waypoint) {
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
    if (input.striking() && scene.phase !== "over" && !scene.ship) {
      if (me?.hp) {
        context.save()
        context.strokeStyle = "#ffdf8d99"
        context.lineWidth = 2
        context.setLineDash([6, 8])
        context.beginPath()
        context.arc(me.x - camera.x, me.y - camera.y, hud.reach, 0, Math.PI * 2)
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
    clearTimeout(tipTimer)
    $("#notice").textContent = "Reconnecting…"
  })
  channel.onClose(() => {
    connected = false
    clearTimeout(tipTimer)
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
        hud = createHud(command, message, showMap)
        input = controls(command, hud.shortcut)
      } else {
        state = null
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
