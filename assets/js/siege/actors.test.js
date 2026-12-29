import test from "node:test"
import assert from "node:assert/strict"
import { figure } from "./actors.js"

function canvas() {
  const pixels = []
  return {
    pixels,
    getContext: () => ({
      fillRect(x, y) {
        pixels.push([x, y, this.fillStyle])
      }
    })
  }
}

function frame(role, hero, pace = 0) {
  const pixels = new Map()
  const trail = []
  let left = 0
  let top = 0
  const ctx = {
    save() {},
    restore() {},
    rotate() {},
    scale() {},
    translate(x, y) {
      left += x
      top += y
    },
    drawImage(sprite, x, y) {
      for (const [u, v, color] of sprite.pixels) pixels.set([left + x + u, top + y + v].join(), color)
    },
    fillRect(x, y, w, h) {
      trail.push({ x, y, w, h })
    }
  }
  figure(ctx, role, 0, 0, 0, 1, 1, pace, hero && { role, might: 0, vigor: 0, haste: 0, ...hero })
  return { pixels, trail }
}

const areas = {
  might: (x) => x > 0,
  vigor: (x, y) => y < -2,
  haste: (x, y) => y >= -5
}

test("every hero equips its weapon, armor and boots independently and keeps the base sprite", (t) => {
  globalThis.document = { createElement: canvas }
  t.after(() => delete globalThis.document)
  for (const role of ["knight", "ranger", "mage"]) {
    const base = frame(role)
    const full = { might: 3, vigor: 3, haste: 3 }
    for (const [kind, inArea] of Object.entries(areas)) {
      let last = base.pixels
      for (const rank of [1, 2, 3]) {
        const { pixels } = frame(role, { [kind]: rank })
        const changed = [...pixels.keys()].filter((xy) => pixels.get(xy) !== last.get(xy))
        const label = [role, kind, rank].join(" ")
        assert.ok(changed.length, label)
        assert.ok(
          changed.every((xy) => inArea(...xy.split(",").map(Number))),
          label
        )
        last = pixels
      }
      assert.notDeepEqual(frame(role, full), frame(role, { ...full, [kind]: 0 }))
    }
    assert.deepEqual(frame(role, full), frame(role, { might: 99, vigor: 99, haste: 99 }))
    assert.deepEqual(frame(role, {}), base)
  }
})

test("only walking in Haste boots leaves a trail behind the hero", (t) => {
  globalThis.document = { createElement: canvas }
  t.after(() => delete globalThis.document)
  const boots = { haste: 1 }
  assert.deepEqual(frame("knight", boots).trail, [])
  assert.deepEqual(frame("knight", { might: 1 }, 1).trail, [])
  const { trail } = frame("knight", boots, 1)
  assert.ok(trail.length && trail.every(({ x, w }) => x + w < 0))
  const geared = frame("knight", { haste: 3 }, 1)
  globalThis.document.createElement = () => assert.fail("redrew cached equipment")
  assert.deepEqual(frame("knight", { id: 8, haste: 99 }, 1), geared)
})
