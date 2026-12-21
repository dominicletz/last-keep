import test from "node:test"
import assert from "node:assert/strict"
import { stockpiles, animatePlace } from "./settlement.js"

const tools = {
  box(pixels, color, x, y, w, h) {
    for (let j = 0; j < Math.round(h); j++) {
      for (let i = 0; i < Math.round(w); i++) {
        pixels.set((j + Math.round(y)) * 1280 + i + Math.round(x), color)
      }
    }
  },
  oval(pixels, x, y, rx, ry, fill) {
    if (fill) tools.box(pixels, fill, x - rx, y - ry, 2 * rx, 2 * ry)
  },
  light() {}
}

function supplies(wood, stone) {
  const pixels = new Map()
  stockpiles(pixels, { wood, stone }, 0, tools)
  return pixels
}

function difference(pixels, background) {
  return [...pixels].filter(([p, color]) => color !== background.get(p))
}

test("the two stores fill independently and leave the keep, spawn and roads clear", () => {
  const empty = supplies(0, 0)
  for (const resource of ["wood", "stone"]) {
    const sizes = resource === "wood" ? [1, 4, 8, 12] : [2, 4, 6, 8]
    let previous = 0
    for (const amount of sizes) {
      const pixels = resource === "wood" ? supplies(amount, 0) : supplies(0, amount)
      const load = difference(pixels, empty)
      assert.ok(load.length > previous, `${amount} ${resource} should occupy more space`)
      previous = load.length
      for (const [p] of load) assert.equal(p % 1280 < 640, resource === "wood")
    }
  }
  const full = supplies(1000, 8)
  for (const p of full.keys()) {
    const dx = Math.abs((p % 1280) - 640)
    const y = Math.floor(p / 1280)
    assert.ok(dx >= 124 && dx <= 220 && y >= 316 && y <= 384)
  }
  assert.deepEqual(supplies(10000, 8), full)
})

function place(kind, claimed, t) {
  const pixels = new Map()
  animatePlace(pixels, { kind, claimed, x: 640, y: 360 }, t, tools)
  return pixels
}

test("each landmark has its own moving invitation and a different scene after claiming", () => {
  const scenes = new Set()
  for (const kind of ["mine", "village", "ruin", "shrine"]) {
    for (const claimed of [false, true]) {
      const first = place(kind, claimed, 0)
      const next = place(kind, claimed, 900)
      assert.notDeepEqual(first, next, `${kind} animation is still`)
      scenes.add(JSON.stringify([...first].sort(([a], [b]) => a - b)))
      for (const p of [...first.keys(), ...next.keys()]) {
        assert.ok(Math.abs((p % 1280) - 640) <= 108)
        const y = Math.floor(p / 1280)
        assert.ok(y >= 360 - 146 && y <= 360 + 30)
      }
    }
  }
  assert.equal(scenes.size, 8)
})
