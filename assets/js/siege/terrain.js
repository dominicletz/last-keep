import { gateDetails, roads } from "./roads.js"
import { animatePlace } from "./settlement.js"
import { shadow } from "./sky.js"
import { paintValley, monument } from "./valley.js"

function follow(value, dead, limit) {
  const distance = Math.abs(value)
  const t = Math.max(0, Math.min(1, (distance - dead) / (dead * 2)))
  return Math.round(Math.sign(value) * Math.min(limit, distance * t * t * (3 - 2 * t)))
}

export function camera(hero) {
  return hero ? { x: follow(hero.x - 640, 160, 1696), y: follow(hero.y - 360, 110, 1100) } : { x: 0, y: 0 }
}

function mist(explored) {
  const image = document.createElement("canvas")
  image.width = 256
  image.height = 160
  const ctx = image.getContext("2d")
  ctx.fillStyle = "#10192a"
  ctx.fillRect(0, 0, 256, 160)
  ctx.globalCompositeOperation = "destination-out"
  const stamp = document.createElement("canvas")
  stamp.width = stamp.height = 18
  const brush = stamp.getContext("2d")
  const fade = brush.createRadialGradient(9, 9, 3, 9, 9, 9)
  fade.addColorStop(0, "#000")
  fade.addColorStop(0.33, "#000f")
  fade.addColorStop(1, "#0000")
  brush.fillStyle = fade
  brush.fillRect(0, 0, 18, 18)
  for (const cell of explored) ctx.drawImage(stamp, (cell % 32) * 8 - 5, Math.floor(cell / 32) * 8 - 5)
  ctx.globalCompositeOperation = "source-over"
  for (const [x, y, dx, dy] of [
    [0, 0, 9, 0],
    [256, 0, -9, 0],
    [0, 0, 0, 9],
    [0, 160, 0, -9]
  ]) {
    const edge = ctx.createLinearGradient(x, y, x + dx, y + dy)
    edge.addColorStop(0, "#10192a88")
    edge.addColorStop(1, "#10192a00")
    ctx.fillStyle = edge
    ctx.fillRect(0, 0, 256, 160)
  }
  return image
}

export function ground(ctx, scene, state, view, t, tools) {
  if (scene.seed !== state.terrainSeed || scene.land !== state.land || !scene.ground) {
    scene.land = state.land
    scene.seed = state.terrainSeed
    scene.ground = paintValley(state.land, state.terrainSeed)
    scene.revealed = -1
  }
  ctx.fillStyle = "#10192a"
  ctx.fillRect(view.x, view.y, 1280, 720)
  ctx.drawImage(scene.ground, -1408, -920, 4096, 2560)
  roads(ctx, state, view, t, tools)
  if (state.explored) {
    if (scene.revealed !== state.explored.length) {
      scene.mist = mist(state.explored)
      scene.revealed = state.explored.length
    }
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(scene.mist, -1408, -920, 4096, 2560)
    ctx.imageSmoothingEnabled = false
  }
}

const cards = new Map()
function prop(ctx, x, y, kind, done) {
  const key = kind + done
  if (!cards.has(key)) cards.set(key, monument(kind, done))
  ctx.drawImage(cards.get(key), x - 108, y - 146, 216, 176)
}

export function landmarks(ctx, state, t, view, sky, tools) {
  const { light, oval, box, hpBar } = tools
  for (const place of state.landmarks) {
    const { kind, x, y, claimed: done } = place
    if (x < view.x - 115 || x > view.x + 1395 || y < view.y - 48 || y > view.y + 875) continue
    shadow(ctx, sky, x, y, 80, 52)
    if (!done) {
      const r = 73 + Math.sin(0.003 * t + x) * 8
      light(ctx, x, y - 10, r, "#fff1987b")
      oval(ctx, x, y, 80, 23, null, "#ffdf8699")
    }
    prop(ctx, x, y, kind, done)
    animatePlace(ctx, place, t, tools)
  }
  for (const gate of state.gates) {
    const { x, y, hp } = gate
    if (x < view.x - 190 || x > view.x + 1470 || y < view.y - 150 || y > view.y + 923) continue
    if (hp > 0) {
      const pulse = Math.sin(t * 0.005)
      light(ctx, x, y - 44, 164 + pulse * 10, "#ed163acc")
      oval(ctx, x, y, 82, 28, "#52142a99", "#ff4a38bb")
      oval(ctx, x, y - 38, 57, 57, "#e0334b")
      for (let i = 0; i < 8; i++) {
        const angle = i * 0.6 + t * 0.003
        const r = 50 - i * 5
        oval(
          ctx,
          x + Math.sin(angle) * 4,
          y - 39 + Math.cos(angle) * 4,
          r,
          r,
          i % 2 ? "#411231" : "#621033",
          "#ff705b8c",
          3
        )
      }
      light(ctx, x, y - 42, 37, "#fc2823ab")
      oval(ctx, x, y - 40, 6, 20 + pulse * 4, "#fff9a6")
    } else light(ctx, x, y - 15, 124, "#67ffbf9b")
    prop(ctx, x, y, "gate", hp <= 0)
    if (hp > 0) {
      for (let i = 0; i < 30; i++) {
        const d = (t * 0.046 + 13 * i) % 120
        box(ctx, i % 2 ? "#ff774a" : "#ffba61", x + Math.sin(i * 15 + d * 0.016) * 69, y - d, 4, 5)
      }
    }
    gateDetails(ctx, gate, state.players, view, t, tools)
    if (hp > 0 && hp < gate.maxHp) hpBar(ctx, x, y - 146 < view.y + 115 ? y + 19 : y - 146, gate, 104, "#ff5850")
  }
}
