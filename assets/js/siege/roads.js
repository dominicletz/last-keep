import { sealPosition } from "./signals.js"
import { roadOffset } from "./valley.js"
import { icon } from "./icons.js"

const moon = icon("moon")
const village = icon("village")
const lock = icon("lock")

function wildflowers(ctx, x, y, i, { box }) {
  for (let j = 0; j < 5; j++) {
    const u = x + Math.sin(j * 7 + i) * 17
    const v = y + Math.cos(j * 29) * 7
    box(ctx, "#29552b", u - 4, v - 4, 8, 6)
    box(ctx, "#bacc4c", u - 2, v - 6, 3, 5)
    box(ctx, j % 3 ? "#fff8bb" : "#f09ac0", u - 3, v - 9, 6, 4)
    box(ctx, "#f9a058", u, v - 8, 2, 2)
  }
}

function waylight(ctx, x, y, free, t, { box, oval, light }) {
  oval(ctx, x, y, 14, 5, "#10172766")
  box(ctx, "#251d28", x - 5, y - 25, 10, 25)
  box(ctx, free ? "#af7042" : "#683f52", x - 3, y - 22, 4, 20)
  box(ctx, "#332132", x - 9, y - 36, 18, 15)
  box(ctx, "#332132", x - 5, y - 40, 10, 5)
  box(ctx, "#331f27", x - 11, y - 35, 22, 4)
  box(ctx, free ? "#ffe596" : "#ef6978", x - 5, y - 31, 10, 8)
  box(ctx, free ? "#fff4cb" : "#8a294d", x - 1, y - 31, 2, 8)
  light(ctx, x, y - 27, 38 + 4 * Math.sin(x + t * 0.006), free ? "#ffdc68b3" : "#f239655e")
}

export function roads(ctx, state, view, t, tools) {
  const { box, light } = tools
  for (const [id, lane] of state.lanes.entries()) {
    const sx = Math.sign(lane.x - 640)
    const sy = Math.sign(lane.y - 360)
    const free = state.gates.some((g) => g.id === id && !g.hp)
    for (let i = 0; i < 26; i++) {
      const x = 640 + sx * (480 + 32 * i)
      const y = 360 + sy * roadOffset(x / 2) * 2
      if (x < view.x - 150 || x > view.x + 1430 || y < view.y - 180 || y > view.y + 900) continue
      const edge = y + (i % 2 ? 40 : -40)
      if (i % 6 === 0 && (free || i > 0)) waylight(ctx, x, edge, free, t, tools)
      if (free) {
        if (i % 3 !== 0) wildflowers(ctx, x, edge, i, tools)
        if (i % 5 === 1) light(ctx, x, y, 128, "#9ef67a31")
      } else if (i > 6) {
        if (i % 4 === 3) light(ctx, x, y, 170, "#56153773")
        for (let j = 0; j < 7; j++) {
          const u = x + Math.sin(i * 19 + j) * 14
          const v = edge - j * 2
          box(ctx, "#32162d", u - 3, v, 9, 5)
          box(ctx, "#8d3746", u - 2, v, 6, 2)
        }
      }
      if (i < 3 || i % 2 === 0) continue
      box(ctx, "#33163077", x - 6, y - 2, 12, 6)
      const color = free ? "#b3ffe2" : "#ffe6aa"
      box(ctx, color, x - 5, y - 2, 7, 3)
      box(ctx, color, x + sx * 4 - 2, y + sy * 2 - 2, 5, 3)
    }
  }
}

function link(ctx, x, y, i, { box }) {
  const h = i % 2 ? 5 : 10
  box(ctx, "#251738", x - 8, y - h / 2 - 2, 16, h + 4)
  box(ctx, "#8369b5", x - 7, y - h / 2, 14, h)
  box(ctx, "#e1d6ff", x - 6, y - h / 2, 12, 2)
  if (i % 2 === 0) box(ctx, "#382040", x - 4, y - 2, 8, 4)
}

function chains(ctx, x, y, seals, players, view, t, tools) {
  const { light, oval } = tools
  for (const direction of [-1, 1]) {
    for (let i = -6; i <= 6; i++) link(ctx, x + i * 10, y - 44 + i * direction * 5, i, tools)
  }
  light(ctx, x, y - 43, 62 + Math.cos(t * 0.003) * 5, "#8367ffed")
  oval(ctx, x, y - 44, 21, 21, "#2a1743", "#b8a8ff", 3)
  ctx.drawImage(lock, x - 16, y - 60, 32, 32)
  const keys = seals.flatMap((s) => (s === "outpost" ? [village] : s === "night" ? [moon, moon] : [moon]))
  const [center, top] = sealPosition({ x, y }, keys.length, players, view)
  for (const [i, symbol] of keys.entries()) {
    const u = center + (i - (keys.length - 1) / 2) * 39
    oval(ctx, u, top, 19, 19, "#251738", "#c5a2ff", 2)
    ctx.drawImage(symbol, u - 14, top - 14, 28, 28)
  }
}

function fissures(ctx, gate, { box }) {
  const damage = 1 - gate.hp / gate.maxHp
  for (const sign of [-1, 1]) {
    for (let i = 0; i < Math.ceil(damage * 25); i++) {
      const x = gate.x + sign * (58 + Math.sin(i * 1.6 + sign) * 5)
      const y = gate.y - 8 - i * 3.5
      box(ctx, "#2a1223", x - 7, y, 14, 5)
      box(ctx, "#ff6d33", x - 5, y, 10, 4)
      box(ctx, "#ffea7b", x - 3, y, 6, 2)
    }
  }
}

export function gateDetails(ctx, gate, players, view, t, tools) {
  const { x, y, hp, seals } = gate
  if (hp) {
    if (seals.length) chains(ctx, x, y, seals, players, view, t, tools)
    if (hp < gate.maxHp) fissures(ctx, gate, tools)
    return
  }
  for (let i = 0; i < 14; i++) wildflowers(ctx, x + Math.sin(i * 9) * 86, y + Math.cos(i * 9) * 26, i, tools)
  for (let i = 0; i < 4; i++) {
    const a = i * 19 + t * 0.001
    const u = x + Math.sin(a) * 103
    const v = y - 58 + Math.sin(a * 2) * 32
    const span = 2 + Math.abs(Math.sin(t * 0.013 + i)) * 4
    tools.box(ctx, "#1d3841", u - 2, v - 2, 4, 6)
    for (const sign of [-1, 1]) {
      tools.box(ctx, i % 2 ? "#87ffc1" : "#ffda85", u + sign * span - 2, v - 4, 5, 6)
      tools.box(ctx, "#fffec3", u + sign * span - 1, v - 5, 3, 2)
    }
  }
}

export function fallingLinks(ctx, x, y, p, tools) {
  for (let j = -6; j <= 6; j++) {
    const v = 186 * p * p - 90 * p + j * 5
    link(ctx, x + j * (10 + 16 * p), y - 44 + v, j, tools)
  }
}
