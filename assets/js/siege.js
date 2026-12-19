import { Socket } from "phoenix"
import { draw, portrait } from "./siege/world.js"
import { controls } from "./siege/controls.js"
import { sound } from "./siege/sound.js"

const $ = (selector) => document.querySelector(selector)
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
  const x = ((event.clientX - box.left) * 1280) / box.width
  const y = ((event.clientY - box.top) * 720) / box.height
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
  command("restart")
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
  $("#perks").hidden = !me.points || phase === "over"
  $("#perks strong").textContent = "Level up ×" + me.points
  $("#horn").hidden = phase !== "build"
  $("#end").hidden = phase !== "over"
  if (phase === "over" && last?.phase !== "over") {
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

function guidance(view, me) {
  if (view.phase === "over") return ""
  if (!me.hp) return "Fallen · Returning soon"
  if (received < tipUntil) return tip
  if (chosen) return "Place " + chosen + " on an open site"
  if (view.cache) return "Reach the chest before night for 4 timber"
  if (view.phase === "build") {
    if (view.wood < 4 || view.sites.every(site => site.kind)) return "Ready · Start the night"
    return "Choose a defense, then tap a + on a marked road"
  }
  if (view.enemies.some(e => e.kind === "hexer")) return "Hunt the purple hexer before it breaks the keep"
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
    draw(context, scene, id, now, hover, chosen)
    if (input.striking() && scene.phase !== "over") {
      const me = scene.players.find((p) => p.id === id)
      if (me?.hp) {
        context.save()
        context.strokeStyle = "#ffdf8d99"
        context.lineWidth = 2
        context.setLineDash([6, 8])
        context.beginPath()
        context.arc(me.x, me.y, me.reach, 0, Math.PI * 2)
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
        input = controls(command, choose)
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
  enter(code, { token: seatToken(), name: $("#name").value.trim() || role[0].toUpperCase() + role.slice(1), role })
}
window.onpopstate = () => location.reload()
