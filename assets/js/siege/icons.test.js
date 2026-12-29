import test from "node:test"
import assert from "node:assert/strict"
import { icon } from "./icons.js"

const names = [
  "ship",
  "eye",
  "scroll",
  "book",
  "boot",
  "door",
  "restart",
  "bloom",
  "crown",
  "might",
  "haste",
  "vigor",
  "star",
  "sword",
  "bow",
  "staff",
  "bash",
  "volley",
  "frost",
  "dash",
  "rally",
  "storm",
  "meteor",
  "wall",
  "tower",
  "repair",
  "keep",
  "horn",
  "sun",
  "moon",
  "map",
  "party",
  "recall",
  "wood",
  "stone",
  "mine",
  "village",
  "shrine",
  "ruin",
  "chest",
  "hexer",
  "lock",
  "gate"
]

function canvas() {
  const pixels = new Map()
  const ctx = {
    fillRect(x, y, w, h) {
      assert.match(this.fillStyle, /^#[\da-f]{6}$/i)
      assert(x >= 0 && x + w <= el.width && y >= 0 && y + h <= el.height, "pixel clipped")
      for (let j = y; j < y + h; j++) {
        for (let i = x; i < x + w; i++) pixels.set(j * el.width + i, this.fillStyle)
      }
    }
  }
  const el = {
    pixels,
    style: {},
    getContext: () => ctx,
    setAttribute(key, value) {
      this[key] = value
    }
  }
  return el
}

test("every medallion has distinct, transparent artwork with no cropped pixels", async (t) => {
  globalThis.document = { createElement: canvas }
  t.after(() => delete globalThis.document)
  const art = new Set()
  for (const name of names) {
    await t.test(name, () => {
      const sprite = icon(name)
      const { width, height, pixels } = sprite
      assert.equal(width, height)
      assert.equal(sprite["aria-hidden"], "true")
      assert.ok(pixels.size >= 24 && pixels.size < width * height)
      assert.ok(new Set(pixels.values()).size >= 3)
      const image = JSON.stringify([...pixels].sort(([a], [b]) => a - b))
      assert.ok(!art.has(image), `Duplicate art for ${name}`)
      art.add(image)
      assert.notEqual(sprite, icon(name))
    })
  }
})
