import test from "node:test"
import assert from "node:assert/strict"
import { icon } from "./icons.js"

function canvas() {
  const pixels = []
  return {
    pixels,
    style: {},
    setAttribute() {},
    getContext: () => ({
      fillRect(x, y) {
        pixels.push([x, y, this.fillStyle])
      }
    })
  }
}

function emblems(celebrate, role, mine, kind = "level") {
  const images = []
  let side = 1
  const ctx = {
    globalAlpha: 1,
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale(x) {
      side = Math.sign(x)
    },
    createRadialGradient: () => ({ addColorStop() {} }),
    beginPath() {},
    ellipse() {},
    stroke() {},
    fillRect() {},
    drawImage(sprite, x, y, width) {
      images.push({ pixels: sprite.pixels, width, opacity: this.globalAlpha, side })
    }
  }
  celebrate(ctx, { role, x: 0, y: 0 }, kind, 0.3, mine)
  return images
}

test("earned stars show the hero's class on both sides, smaller and fainter on allies", async (t) => {
  globalThis.document = { createElement: canvas }
  t.after(() => delete globalThis.document)
  const { celebrate } = await import("./celebration.js")
  for (const [role, skill] of Object.entries({ knight: "bash", ranger: "volley", mage: "frost" })) {
    const mine = emblems(celebrate, role, true)
    const ally = emblems(celebrate, role, false)
    const { pixels } = icon(skill)
    for (const pair of [mine, ally]) {
      assert.equal(pair.length, 2)
      assert.equal(pair[0].side, -pair[1].side)
      for (const image of pair) assert.deepEqual(image.pixels, pixels)
    }
    assert.ok(ally[0].width < mine[0].width)
    assert.ok(ally[0].opacity < mine[0].opacity)
    assert.deepEqual(emblems(celebrate, role, true, "haste"), [])
  }
})
