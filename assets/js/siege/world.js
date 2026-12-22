import { daylight } from "./signals.js"
import { stockpiles } from "./settlement.js"
import { paintPeace } from "./peace.js"
import { shadeValley, shadow } from "./sky.js"
import { paintSignals } from "./land-effects.js"
import { icon } from "./icons.js"
import { camera, ground, landmarks } from "./terrain.js"
import { defense } from "./valley.js"
import { figure, figureHeight, portrait } from "./actors.js"

export { portrait }

const tools = { box, oval, light, hpBar }
const scenes = new WeakMap()
const hammer = icon("repair")
const timber = icon("wood")
const tau = Math.PI * 2

function oval(ctx, x, y, w, h, fill, line, width = 2) {
  ctx.beginPath()
  ctx.ellipse(x, y, w, h, 0, 0, tau)
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (line) {
    ctx.lineWidth = width
    ctx.strokeStyle = line
    ctx.stroke()
  }
}
function light(ctx, x, y, r, color) {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, r)
  halo.addColorStop(0, color)
  halo.addColorStop(1, color.slice(0, 7) + "00")
  ctx.fillStyle = halo
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
}
function box(ctx, fill, x, y, w, h) {
  ctx.fillStyle = fill
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}
function label(ctx, text, x, y, color, size = 15) {
  ctx.font = "bold " + size + "px 'Trebuchet MS', sans-serif"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.lineWidth = 4
  ctx.strokeStyle = "#141729"
  ctx.lineJoin = "round"
  ctx.strokeText(text, x, y, 145)
  ctx.fillStyle = color
  ctx.fillText(text, x, y, 145)
}

function pennon(ctx, t) {
  box(ctx, "#221b2c", 638, 180, 4, 34)
  box(ctx, "#ffcf6a", 636, 176, 8, 6)
  for (let i = 0; i < 18; i++) {
    const x = 642 + i * 2
    const y = 184 + Math.round(Math.sin(i * 0.42 - t * 0.007) * 1.8) * 2
    const fork = i > 12 ? -Math.abs(i - 15) * 2 + 6 : 0
    box(ctx, "#893039", x, y, 2, 18)
    box(ctx, i < 7 ? "#ff5044" : "#e22a33", x, y + 2, 2, 12)
    box(ctx, i < 7 ? "#ffe682" : "#ff9348", x, y, 2, 2)
    if (i > 2 && i < 7) box(ctx, "#ffdc67", x, y + 8 - Math.abs(i - 4) * 2, 2, 4)
    if (fork) box(ctx, "#9d253b", x, y + 9 - fork, 2, fork * 2)
  }
}

function fire(ctx, x, y, t) {
  const flicker = Math.sin(t * 0.022 + x) + Math.cos(t * 0.016 + y)
  light(ctx, x, y, 47 + flicker * 3, "#ff7b32ad")
  for (let i = 0; i < 5; i++) {
    const v = (t * 0.04 + i * 13 + x) % 23
    box(ctx, v > 10 ? "#ff9b24" : "#ffe268", x + Math.cos(i + x + v * 0.32) * 3, y - v, 3, 7 - v * 0.19)
  }
  box(ctx, "#fff8c0", x - 2, y - 8, 6, 9)
}
function atmosphere(ctx, t, sky, hp, view, state) {
  const { land, ship } = state
  const { night, dusk } = sky
  shadeValley(ctx, view, sky, tools)
  if (night || dusk > 0) {
    ctx.save()
    ctx.globalAlpha = night ? 1 : Math.min(1, dusk * 2)
    light(ctx, 640, 343, 170, "#ffae535e")
    for (const [x, y] of [
      [578, 357],
      [698, 357],
      [636, 297]
    ]) {
      box(ctx, "#fff9a6", x - 3, y - 5, 6, 10)
      light(ctx, x, y, 32, "#ffac3399")
    }
    for (const x of [606, 674]) fire(ctx, x, 370, t)
    ctx.restore()
  }
  if (hp < 0.55) fire(ctx, 576, 315, t)
  if (hp < 0.3) fire(ctx, 689, 311, t)
  pennon(ctx, t)
  ctx.save()
  ctx.translate(view.x, view.y)
  if (ship) light(ctx, 685, 110, 846, "#ffe58726")
  for (let i = 0; i < (ship ? 34 : 65); i++) {
    const x = (i * 369.8 + Math.sin(i + t * 0.0015) * 14) % 1280
    const y = (i * 197.9 + 720 - ((t * (0.004 + (i % 4) * 0.002)) % 720)) % 720
    if (land === 2) {
      const falling = (i * 229.47 + t * (ship ? 0.022 : 0.042) * (1 + (i % 3) * 0.18)) % 720
      const flake = 2 + (i % 4)
      box(ctx, "#ffffffe0", x + Math.sin(falling * 0.015 + i) * 16, falling, flake, flake)
      continue
    }
    if (land === 4 && !ship) {
      const falling = (i * 229.47 + t * 0.47) % 720
      const u = (x + 1280 - falling * 0.18) % 1280
      for (let j = 0; j < 3; j++) box(ctx, "#bde7fb66", u - j, falling + j * 6, 2, 6)
      const splash = (t * 0.0015 + i * 0.64) % 1
      if (i < 30 && splash < 0.44) oval(ctx, x, (i * 267) % 720, 23 * splash, 10 * splash, null, "#d1fff954", 1.5)
      continue
    }
    const pulse = Math.sin(t * 0.002 + i * 35)
    if (pulse < 0) continue
    ctx.globalAlpha = pulse
    if (!ship && (land === 3 || land === 5)) {
      const v = land === 3 ? (y * 3) % 720 : y + 22 * Math.cos(i + t * 0.002)
      light(ctx, x, v, 14, land === 3 ? "#ff3e1aee" : "#c535eddd")
      box(ctx, land === 3 ? "#ffae46" : "#ff8bff", x, v, 4, 4)
      if (land === 5) box(ctx, "#fbd8ff", x + 1, v - 3, 2, 10)
      continue
    }
    if (night) light(ctx, x, y, 9, "#d4ff5988")
    box(ctx, night ? "#faff8a" : "#fffeb3", x, y, 3, 3)
  }
  if (ship || (land === 1 && !night)) {
    const crossing = (t * 0.074) % 3100
    ctx.globalAlpha = 0.8
    for (let i = 0; i < 5; i++) {
      const x = crossing - 110 - i * 32
      const y = 110 + Math.sin(i + t * 0.0012) * 6 + i * 9
      for (let j = -4; j <= 4; j++) {
        const lift = Math.abs(j) * Math.sin(i + t * 0.013)
        box(ctx, ship ? "#fff1c8" : "#151e34", x + j * 2, y - lift, 2, j ? 2 : 4)
      }
    }
  }
  ctx.restore()
}

function warning(ctx, { x, y, count }, t, build, symbols) {
  if (!count) return
  const dx = x < 640 ? 1 : -1
  const pulse = Math.sin(t * 0.004)
  light(ctx, x, y, 60, "#ef49197a")
  oval(ctx, x, y + 2, 22, 6, "#29152999")
  box(ctx, "#291529", x - 3, y - 59, 7, 63)
  box(ctx, "#cc8857", x - 1, y - 59, 3, 61)
  box(ctx, "#ffde87", x - 4, y - 61, 9, 7)
  for (let j = 0; j < 20; j++) {
    const u = x + dx * (3 + 2 * j)
    const v = y - 49 + Math.sin(j * 0.36 - t * 0.008) * 3
    const h = j > 12 ? 22 - 2 * (j - 12) : 22
    box(ctx, "#59162a", u, v - 1, 2, h + 4)
    box(ctx, j < 8 ? "#be242c" : "#ea4934", u, v, 2, h)
    box(ctx, "#ef9938", u, v, 2, 2)
  }
  const glyphX = x + dx * 19
  box(ctx, "#ffe7be", glyphX - 6, y - 42, 13, 9)
  box(ctx, "#ffe7be", glyphX - 4, y - 33, 9, 3)
  for (const delta of [-4, 2]) box(ctx, "#5a1024", glyphX + delta, y - 39, 3, 3)
  if (build) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.atan2(360 - y, 640 - x))
    for (let i = 0; i < 3; i++) {
      const left = 64 + i * 30 + pulse * 4
      ctx.beginPath()
      ctx.moveTo(left, -8)
      ctx.lineTo(left + 9, 0)
      ctx.lineTo(left, 8)
      ctx.strokeStyle = "#78232abf"
      ctx.lineWidth = 9
      ctx.stroke()
      ctx.strokeStyle = "#ffcc79"
      ctx.lineWidth = 4
      ctx.stroke()
    }
    ctx.restore()
  }
  const px = x,
    py = y + 24
  if (symbols) {
    const columns = Math.min(count, 10)
    const rows = Math.ceil(count / columns)
    const w = columns * 6 + 8
    box(ctx, "#2b1624", px - w / 2, py - 10, w, rows * 6 + 8)
    for (let i = 0; i < count; i++) {
      box(
        ctx,
        i % 10 < 5 ? "#fff5b0" : "#ff8b58",
        px - w / 2 + 5 + (i % columns) * 6,
        py - 6 + Math.floor(i / columns) * 6,
        4,
        5
      )
    }
    return
  }
  box(ctx, "#281825", px - 32, py - 15, 64, 30)
  box(ctx, "#d74738", px - 30, py - 13, 60, 26)
  box(ctx, "#791d32", px - 28, py - 11, 56, 22)
  box(ctx, "#ffe7be", px - 21, py - 7, 14, 11)
  box(ctx, "#ffe7be", px - 19, py + 4, 10, 3)
  for (const delta of [-19, -13]) box(ctx, "#390e1f", px + delta, py - 3, 4, 4)
  label(ctx, "×" + count, px + 9, py + 1, "#fff8d4", 17)
}

function chest(ctx, { x, y }, t, symbols) {
  light(ctx, x, y, 60, "#ffd64194")
  oval(ctx, x, y + 10, 25, 7, "#23212877")
  const bob = Math.round(Math.sin(t * 0.005) * 2)
  ctx.save()
  ctx.translate(x, y + bob)
  box(ctx, "#291528", -22, -12, 44, 23)
  box(ctx, "#291528", -18, -16, 36, 4)
  box(ctx, "#985126", -19, -10, 38, 18)
  box(ctx, "#d07429", -17, -13, 34, 8)
  box(ctx, "#fdb543", -17, -12, 34, 3)
  for (const u of [-16, 11]) {
    box(ctx, "#f7b443", u, -13, 5, 21)
    box(ctx, "#fff199", u, -11, 3, 7)
  }
  box(ctx, "#381528", -21, -4, 42, 4)
  box(ctx, "#f9b027", -5, -6, 10, 10)
  box(ctx, "#fff182", -4, -6, 8, 2)
  box(ctx, "#42202d", -2, -3, 4, 5)
  for (let i = 0; i < 5; i++) {
    const height = (t * 0.024 + i * 19) % 32
    const u = Math.sin(i * 53) * 22
    box(ctx, "#fff7b2", u, -height - 12, 3, 3)
  }
  if (symbols) {
    for (let i = 0; i < 4; i++) ctx.drawImage(timber, i * 14 - 30, 16, 18, 18)
  } else {
    ctx.drawImage(timber, -23, 16, 20, 20)
    label(ctx, "+4", 10, 26, "#ffdd7d")
  }
  ctx.restore()
}

function pad(ctx, site, hover, t, night, chosen, progress) {
  const preview = !site.kind && chosen
  const { x, y } = site
  const pulse = Math.sin(t * 0.004)
  if (hover) {
    light(ctx, x, y, 79, "#ffce4177")
    oval(ctx, x, y, 44, 32, null, "#ffea9b", 3)
  }
  if (hover && (site.kind || preview) === "tower") {
    oval(ctx, x, y, 225, 225, "#fcce4f1c", "#ffe793b0", 2)
  }
  if (site.kind || preview) {
    ctx.save()
    if (preview) ctx.globalAlpha = 0.72
    if (progress < 1) {
      ctx.beginPath()
      ctx.rect(x - 64, y + 28 - 150 * progress, 128, 150)
      ctx.clip()
    }
    ctx.scale(2, 2)
    defense(ctx, preview ? { ...site, kind: chosen } : site)
    ctx.restore()
    if (preview || progress < 1 || (!hover && !night && site.hp === site.maxHp)) return
    hpBar(ctx, x, y + (site.kind === "tower" ? 19 : 35), site, 48, "#ffbd53")
    return
  }
  oval(ctx, x, y + 4, 38, 17, "#21142280")
  oval(ctx, x, y, 35, 16, "#654333", "#97603c", 2)
  for (const sign of [-1, 1]) {
    const peg = x + sign * 27
    box(ctx, "#332332", peg - 4, y - 14, 9, 24)
    box(ctx, "#b36b3c", peg - 2, y - 13, 5, 21)
    box(ctx, "#f7c478", peg - 2, y - 14, 5, 5)
    box(ctx, "#ffe4a0", peg - 3, y - 6, 7, 3)
  }
  ctx.save()
  ctx.translate(x, y - 12 - (hover ? 5 : Math.round(pulse * 3)))
  if (!night || hover) light(ctx, 0, 0, 32, "#ffcc7977")
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(hammer, -18, -18, 36, 36)
  ctx.restore()
}

function hpBar(ctx, x, y, thing, width, color) {
  box(ctx, "#15152c", x - width / 2 - 2, y - 2, width + 4, 9)
  box(ctx, "#682b39", x - width / 2, y, width, 5)
  box(ctx, color, x - width / 2, y, (width * thing.hp) / thing.maxHp, 5)
  box(ctx, "#ffffff55", x - width / 2, y, (width * thing.hp) / thing.maxHp, 1)
}

function hexWarning(ctx, { x, y, tx, ty }, t) {
  const pulse = Math.sin(t * 0.008)
  light(ctx, x, y - 22, 84 + pulse * 10, "#be45ffe0")
  oval(ctx, x, y + 8, 35 + pulse * 3, 14 + pulse, "#7f14d766", "#eb9eff", 2)
  for (let i = 0; i < 8; i++) {
    const a = t * 0.0018 + (i * Math.PI) / 4
    box(ctx, "#f7d8ff", x + Math.cos(a) * 35 - 2, y + 6 + Math.sin(a) * 14, 4, 4)
  }
  if (tx == null || ty == null) return
  ctx.save()
  const distance = Math.hypot(tx - x, ty - y)
  ctx.translate(x, y - 24)
  ctx.rotate(Math.atan2(ty - y, tx - x))
  box(ctx, "#440f69ad", 0, -3, distance, 6)
  box(ctx, "#e28dff", 0, -1, distance, 2)
  for (let i = 0; i < distance; i += 45) {
    const d = i + ((t * 0.06) % 45)
    if (d > distance - 15) break
    for (let j = 0; j < 4; j++) {
      box(ctx, "#ffdaff", d + j * 2, j * 2 - 7, 3, 3)
      box(ctx, "#ffdaff", d + j * 2, 5 - j * 2, 3, 3)
    }
  }
  ctx.restore()
  light(ctx, tx, ty - 24, 33, "#cb31ffcc")
  oval(ctx, tx, ty - 24, 10 + 2 * pulse, 10 + 2 * pulse, null, "#ffc9ff")
}

function actor(ctx, entity, scene, mine, t, night) {
  const role = entity.role || entity.kind
  const key = (entity.role ? "p" : "e") + entity.id
  const last = scene.actors.get(key)
  const { x, y } = entity
  const moved = last && Math.hypot(last.x - x, last.y - y) > 0.05
  const facing = last && Math.abs(last.x - x) > 0.05 ? Math.sign(x - last.x) : (last?.facing ?? (x < 640 ? 1 : -1))
  const step = moved ? t : (last?.step ?? -1000)
  scene.next.set(key, { x, y, facing, step })
  if (entity.hp <= 0) {
    oval(ctx, x, y, 22, 11, "#422233bb")
    box(ctx, "#fffce7", x - 4, y - 32, 8, 28)
    box(ctx, "#fffce7", x - 12, y - 25, 24, 7)
    return
  }
  const foot = y + 10
  shadow(ctx, scene.sky, x, foot, figureHeight(role), 18)
  if (night && entity.role) light(ctx, x, y, 115, "#ffba4d65")
  if (mine) {
    oval(ctx, x, foot, 34, 15, "#ffec5533", "#704919", 5)
    oval(ctx, x, foot, 34, 15, null, "#ffe47b", 3)
  }
  oval(ctx, x, foot, 24, 9, "#0b112578")
  const lift = role === "hexer" ? 6 + Math.sin(t * 0.005) * 3 : 0
  figure(ctx, role, x, foot - lift, t + x, facing, undefined, t - step < 80 ? Math.sin(t * 0.018) : 0, entity)
  const top = foot - figureHeight(role) - (role === "hexer" ? 9 : 0)
  if (!entity.role) {
    hpBar(ctx, x, top - 9, entity, role === "boss" ? 80 : 38, "#ff554c")
    if (role === "boss" && !scene.symbols) label(ctx, "Warlord", x, top - 23, "#ffe0a2")
  }
}

function nameplates(ctx, players, myId, t, view, symbols, peace) {
  const taken = []
  const living = players.filter(
    (p) => p.hp > 0 && p.x >= view.x && p.x <= view.x + 1280 && p.y > view.y && p.y < view.y + 740
  )
  const priority = living.sort((a, b) => Number(b.id === myId) - Number(a.id === myId))
  for (const hero of priority) {
    const mine = hero.id === myId
    const named = !symbols && (!mine || players.length > 1)
    if (!named && hero.hp === hero.maxHp) continue
    const x = Math.round(hero.x)
    const top = Math.round(hero.y + 10 - figureHeight(hero.role))
    ctx.font = "bold 16px 'Trebuchet MS', sans-serif"
    const width = named ? Math.min(145, Math.max(64, ctx.measureText(hero.name).width)) : 64
    const free = (y) =>
      y >= view.y + 89 &&
      y <= view.y + 606 &&
      !taken.some((rect) => Math.abs(y - rect.y) < 37 && Math.abs(x - rect.x) < (width + rect.width) / 2 + 6)
    let y = top - 22
    let row = 0
    while (!free(y) && row <= living.length) {
      row++
      y = row % 2 ? hero.y + 36 + Math.floor(row / 2) * 38 : top - 22 - row * 19
    }
    taken.push({ x, y, width })
    const color = mine ? "#ffdc73" : "#b9ebff"
    if (!peace) hpBar(ctx, x, y + 13, hero, 60, mine ? "#61ed84" : "#6fd5fc")
    if (named) label(ctx, hero.name, x, y, color, 16)
    if (mine && named && y === top - 22) {
      for (let j = 0; j < 5; j++)
        box(ctx, color, x - 10 + j * 2, top - 42 + j * 2 + Math.sin(t * 0.005) * 2, 20 - j * 4, 2)
    }
  }
}

function effect(ctx, fx, p, symbols) {
  const { x, y, tx, ty, kind, amount } = fx
  const color = {
    slash: "#fffbc9",
    burst: "#80defc",
    fire: "#ff953f",
    hex: "#d16dff",
    arrow: "#fbf4a8",
    hit: "#ff503e",
    dash: "#8bfff6",
    heal: "#78ff96",
    build: "#ffda66"
  }[kind]
  if (kind === "build" && !amount) {
    for (let i = 0; i < 4; i++) {
      const travel = Math.min(1, Math.max(0, p * 1.8 - i * 0.12))
      if (travel === 1) continue
      const u = 640 + (tx - 640) * travel
      const v = 365 + (ty - 365) * travel - Math.sin(Math.PI * travel) * 58
      ctx.drawImage(timber, u - 12, v - 14, 24, 24)
    }
  }
  const travel = Math.min(1, p * 4)
  const u = x + (tx - x) * travel
  const v = y + (ty - y) * travel - 24
  ctx.save()
  ctx.globalAlpha = Math.min(1, (1 - p) * 2.75)
  if (kind === "slash" || kind === "arrow" || kind === "fire" || kind === "hex" || kind === "dash") {
    ctx.beginPath()
    ctx.moveTo(x, y - 24)
    if (kind === "slash") ctx.quadraticCurveTo(u + 45, y - 105, u, v)
    else ctx.lineTo(u, v)
    ctx.globalAlpha *= 1 - p
    ctx.strokeStyle = color
    ctx.lineWidth = kind === "arrow" ? 3 : 7
    ctx.stroke()
    ctx.strokeStyle = "#ffffec"
    ctx.lineWidth = 2
    ctx.stroke()
  }
  const strong = kind === "burst" || kind === "fire" || kind === "hex"
  if (strong || kind === "heal" || kind === "build") {
    oval(ctx, tx, ty - 6, 11 + p * 60, 7 + p * 36, null, color, 4 * (1 - p))
    light(ctx, tx, ty, 95, color + "aa")
  }
  for (let j = 0; j < 10; j++) {
    const a = j * 2.39
    const d = (strong ? 77 : 45) * p * (1 - j * 0.054)
    box(ctx, j % 3 === 0 ? "#fffed3" : color, u + Math.cos(a) * d, v + Math.sin(a) * d - p * 20, 5, 5)
  }
  ctx.globalAlpha = Math.min(1, (1 - p) * 4)
  if (amount && !symbols)
    label(
      ctx,
      (kind === "heal" || kind === "build" ? "+" : "") + amount,
      tx + Math.sin(fx.id * 9) * 19,
      ty - 47 - 51 * p,
      color,
      strong ? 25 : 20
    )
  ctx.restore()
}

export function landPainting(ctx) {
  return scenes.get(ctx)?.ground
}

export function draw(ctx, state, myId, timeMs, hoverSiteId, chosen, signals, symbols) {
  if (!scenes.has(ctx)) scenes.set(ctx, { actors: new Map(), effects: new Map() })
  const scene = scenes.get(ctx)
  if (state.terrainSeed !== scene.seed) scene.effects.clear()
  scene.sky = daylight(state)
  scene.symbols = symbols
  const { night } = scene.sky
  const t = timeMs
  ctx.save()
  ctx.imageSmoothingEnabled = false
  const view = camera(state.players.find((p) => p.id === myId))
  ctx.translate(-view.x, -view.y)
  ground(ctx, scene, state, view, t, tools)
  shadow(ctx, scene.sky, 640, 370, 168, 70)
  if (view.x < 880 && view.x > -870 && view.y > -410 && view.y < 395) stockpiles(ctx, state, t, tools)
  atmosphere(ctx, t, scene.sky, state.hp / state.maxHp, view, state)
  landmarks(ctx, state, t, view, scene.sky, tools)
  for (const lane of state.lanes) warning(ctx, lane, t, !night, symbols)
  for (const fx of state.effects) {
    if (!scene.effects.has(fx.id)) scene.effects.set(fx.id, { fx, start: t })
  }
  for (const site of state.sites) {
    if (state.ship && !site.kind) continue
    const built = state.effects.find((fx) => fx.kind === "build" && fx.tx === site.x && fx.ty === site.y)
    const progress = built ? Math.min(1, (t - scene.effects.get(built.id).start + 90) / 420) : 1
    if (site.kind) shadow(ctx, scene.sky, site.x, site.y, site.kind === "tower" ? 112 : 38, 29)
    pad(
      ctx,
      site,
      hoverSiteId === site.id,
      t,
      night,
      hoverSiteId == null || site.id === hoverSiteId ? chosen : null,
      progress
    )
  }
  paintPeace(ctx, state, t, view, tools)
  if (state.cache) chest(ctx, state.cache, t, symbols)
  for (const enemy of state.enemies) if (enemy.kind === "hexer") hexWarning(ctx, enemy, t)
  scene.next = new Map()
  const actors = [...state.enemies, ...state.players]
  actors.sort((a, b) => a.y - b.y)
  for (const entity of actors) {
    if (!entity.role || entity.id !== myId) actor(ctx, entity, scene, false, t, night)
  }
  const hero = state.players.find((p) => p.id === myId)
  if (hero) actor(ctx, hero, scene, true, t, night)
  nameplates(ctx, state.players, myId, t, view, symbols, state.ship)
  paintSignals(ctx, signals, t, state, tools, view)
  scene.actors = scene.next
  for (const [id, { fx, start }] of scene.effects) {
    const p = (t - start) / 580
    if (p < 1) effect(ctx, fx, p, symbols)
    else if (!state.effects.some((active) => active.id === id)) scene.effects.delete(id)
  }
  ctx.restore()
  return view
}
