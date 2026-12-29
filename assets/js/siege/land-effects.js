import { icon } from "./icons.js"
import { fallingLinks } from "./roads.js"
import { keep } from "./signals.js"
import { flyShip } from "./peace.js"

const prizes = {
  mine: icon("stone"),
  village: icon("village"),
  ruin: icon("star"),
  shrine: icon("vigor"),
  chest: icon("wood")
}

const lives = {
  claim: 1600,
  delivery: 1700,
  chest: 1250,
  victory: 3600,
  sail: 2700,
  liberate: 2300,
  unlock: 950,
  gateHit: 320,
  retaliate: 2000,
  damage: 540,
  alarm: 1200,
  bell: 1400
}

export function visibleSignals(active, now) {
  return active.filter((s) => now - s.start < lives[s.kind])
}

function burst(ctx, x, y, p, colors, pieces, radius, { box }) {
  for (let i = 0; i < pieces; i++) {
    const a = i * 2.4
    const d = radius * Math.sqrt(p) * (0.53 + (i % 7) * 0.078)
    const size = 3 + (i % 5) * 2
    const u = x + d * Math.cos(a)
    const v = y + d * Math.sin(a) * 0.6 - 72 * Math.sin(p * Math.PI) + p * p * 60
    box(ctx, colors[i % colors.length], u, v, size, size)
    box(ctx, "#fffad299", u, v, size, 2)
  }
}

function collect(ctx, { x, y, place }, p, state, { light, oval }) {
  const sprite = prizes[place]
  const count = place === "chest" ? 4 : place === "mine" ? 2 : 1
  const to = state.players.find((hero) => Math.hypot(hero.x - x, hero.y - y) < 150)
  const reward = place === "shrine" ? "#8affba" : "#ffda77"
  oval(ctx, x, y, 44 + 115 * p, 16 + 46 * p, null, reward, 3)
  for (let i = 0; i < count; i++) {
    const j = (i - (count - 1) / 2) * 34
    const v = y - 56 - 104 * Math.sin(Math.PI * p)
    const u = x + j + ((to?.x ?? x) - x) * p
    light(ctx, u, v, 32, reward + "9b")
    ctx.drawImage(sprite, u - 16, v - 16, 32, 32)
  }
  if (place === "shrine") {
    for (const hero of [keep, ...state.players]) {
      light(ctx, hero.x, hero.y - 20, 98, "#4bfda877")
      oval(ctx, hero.x, hero.y + 8, 32 + 47 * p, 10 + 22 * p, null, reward, 3)
    }
  }
}

function fireworks(ctx, view, p, { box, light }) {
  const colors = ["#ffbf57", "#8bfff8", "#fff19d", "#ffa792"]
  for (let i = 0; i < 4; i++) {
    const age = (p - 0.1 - i * 0.15) * 2.5
    if (age < 0 || age > 1) continue
    const x = view.x + 640 + (i % 2 ? 1 : -1) * (i < 2 ? 300 : 165)
    const y = view.y + 224 - 61 * Math.sin(i * 2)
    const color = colors[i]
    if (age < 0.24) {
      const v = y + 168 * (1 - age / 0.24)
      light(ctx, x, v, 28, color + "8e")
      box(ctx, "#ffffd5", x - 2, v, 4, 12)
      continue
    }
    const burst = (age - 0.24) / 0.76
    const distance = 122 * burst * (2 - burst)
    ctx.globalAlpha = 1 - burst ** 2
    for (let n = 0; n < 28; n++) {
      const a = (n * Math.PI) / 14
      const radius = n % 2 ? distance : distance * 0.65
      const u = x + Math.sin(a) * radius
      const v = y + Math.cos(a) * radius + burst ** 2 * 80
      light(ctx, u, v, 13, color + "81")
      box(ctx, color, u - 3, v - 3, 6, 6)
      if (n % 2) box(ctx, "#ffffe8", u - 1, v - 5, 2, 9)
    }
    ctx.globalAlpha = 1
  }
}

export function paintSignals(ctx, active, now, state, tools, view) {
  const { light, oval } = tools
  for (const signal of active) {
    const { x, y, kind } = signal
    const p = Math.min(1, Math.max(0, (now - signal.start) / lives[kind]))
    ctx.save()
    ctx.globalAlpha = 1 - p ** 2
    if (kind === "victory") fireworks(ctx, view, p, tools)
    else if (kind === "sail") flyShip(ctx, signal, now, p, tools)
    else if (kind === "claim" || kind === "chest") {
      collect(ctx, kind === "claim" ? signal : { ...signal, place: "chest" }, p, state, tools)
    } else if (kind === "delivery") {
      for (let i = 0; i < signal.amount; i++) {
        const u = 270 + 200 * p + (i - (signal.amount - 1) / 2) * (31 - 24 * p)
        const v = 350 - 16 * Math.sin(Math.PI * p)
        light(ctx, u, v, 30, "#ffcb5688")
        ctx.drawImage(prizes.chest, u - 14, v - 14, 28, 28)
      }
    } else if (kind === "liberate") {
      const r = Math.sqrt(p) * 384
      light(ctx, x, y - 25, 300, "#9dffd6ad")
      oval(ctx, x, y, r, r * 0.49, null, "#b2fff393", 6 - 5 * p)
      oval(ctx, x, y, r * 0.82, r * 0.4, null, "#ffd27998", 3)
      if (p < 0.52) {
        ctx.globalAlpha *= 1 - p * 1.9
        burst(ctx, x, y - 38, p / 0.52, ["#331834", "#af5044", "#ffa34f", "#fff6af"], 60, 170, tools)
      }
    } else if (kind === "gateHit") {
      light(ctx, x, y - 52, 92, "#ff8125ec")
      burst(ctx, x, y - 52, p, ["#fff799", "#ff9348"], 12, 70, tools)
    } else if (kind === "unlock") {
      light(ctx, x, y - 44, 126, "#ecc4ffdf")
      fallingLinks(ctx, x, y, p, tools)
    } else if (kind === "retaliate") {
      const lane = state.lanes[signal.lane]
      const beat = 0.5 + 0.5 * Math.cos(4 * Math.PI * p)
      for (const target of [signal, lane]) {
        light(ctx, target.x, target.y - 44, 174, "#ff173899")
        oval(ctx, target.x, target.y, 52 + 49 * beat, 21 + 18 * beat, null, "#ff8342", 5)
      }
    } else {
      const bell = kind === "bell"
      const color = bell ? "#ffe99f" : "#ff5a37"
      const center = bell ? y - 119 : y
      light(ctx, x, center, bell ? 100 : 150, color + "94")
      oval(ctx, x, center, 26 + 162 * p, (bell ? 22 : 14) + (bell ? 110 : 59) * p, null, color, 3)
    }
    ctx.restore()
  }
}
