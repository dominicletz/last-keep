import test from "node:test"
import assert from "node:assert/strict"
import { flyShip, paintPeace } from "./peace.js"

const village = { kind: "village", x: 1700, y: 545, claimed: true }
const ship = { x: 762, y: 584, reach: 190 }
const yard = { x: 0, y: 0 }
const outpost = { x: 1060, y: 150 }
const day = { phase: "build", dayLength: 0, dayRemaining: 0, landmarks: [village], ship: null }
const won = { ...day, phase: "won", ship }

function frame(state, t = 0, view = yard) {
  const pixels = new Map()
  const tools = {
    box(ctx, color, x, y, w, h) {
      assert.match(color, /^#[0-9a-f]{6}$/i)
      for (let j = Math.round(y); j < Math.round(y + h); j++) {
        for (let i = Math.round(x); i < Math.round(x + w); i++) {
          ctx.set(j * 4096 + i, { x: i, y: j, color })
        }
      }
    },
    oval() {},
    light() {}
  }
  paintPeace(pixels, state, t, view, tools)
  return [...pixels.values()].sort((a, b) => a.y - b.y || a.x - b.x)
}

test("workers walk between the keep and each stockpile, clear of the stores and the hero's spawn", () => {
  const start = frame(day)
  const later = frame(day, 2700)
  for (const side of [-1, 1]) {
    const nearStore = (p) => Math.sign(p.x - 640) === side
    const worker = start.filter(nearStore)
    const moved = later.filter(nearStore)
    assert.ok(worker.length > 200 && moved.length > 200)
    const startX = Math.min(...worker.map((p) => p.x))
    const laterX = Math.min(...moved.map((p) => p.x))
    assert.ok(Math.abs(startX - laterX) > 10)
  }
  for (const { x, y } of [...start, ...later]) {
    assert.ok(Math.abs(x - 640) > 48 && Math.abs(x - 640) < 200)
    assert.ok(y > 384 && y < 435)
  }
})

test("only claimed villages gain workers, and distant places are culled", () => {
  const otherPlaces = ["mine", "ruin", "shrine"].map((kind) => ({ ...village, kind }))
  for (const place of [{ ...village, claimed: false }, ...otherPlaces]) {
    assert.deepEqual(frame({ ...day, landmarks: [place] }, 0, outpost), [])
  }
  const workers = frame(day, 0, outpost)
  assert.ok(workers.some((p) => p.x < village.x))
  assert.ok(workers.some((p) => p.x > village.x))
  assert.ok(workers.every((p) => Math.abs(p.x - village.x) < 100 && p.y > village.y + 13))
  assert.notDeepEqual(workers, frame(day, 1200, outpost))
  assert.deepEqual(frame(won, 0, { x: -1696, y: -1100 }), [])
})

test("the last dusk bells bring workers indoors before the attack", () => {
  const timed = { ...day, dayLength: 60 }
  for (const [view, center] of [
    [yard, 640],
    [outpost, village.x]
  ]) {
    const morning = frame({ ...timed, dayRemaining: 59 }, 0, view)
    const dusk = frame({ ...timed, dayRemaining: 2 }, 0, view)
    assert.ok(dusk.length > 0 && dusk.length < morning.length)
    assert.ok(dusk.every((p) => Math.abs(p.x - center) < 80))
    assert.deepEqual(frame({ ...timed, dayRemaining: 1 }, 0, view), [])
    for (const phase of ["night", "over"]) assert.deepEqual(frame({ ...day, phase }, 0, view), [])
  }
})

test("liberation sends confetti above the cheering villagers at home and at the outpost", () => {
  for (const [view, ceiling] of [
    [yard, 384],
    [outpost, village.y]
  ]) {
    const high = (p) => p.y < ceiling
    assert.deepEqual(frame(day, 0, view).filter(high), [])
    const celebration = frame(won, 0, view).filter(high)
    assert.ok(celebration.length > 0)
    assert.notDeepEqual(celebration, frame(won, 400, view).filter(high))
  }
})

test("the red and cream ship bobs above its mooring after victory without covering the spawn or tower", () => {
  const shipArea = (p) => p.y > 435
  assert.deepEqual(frame({ ...day, ship }).filter(shipArea), [])
  assert.deepEqual(frame({ ...won, ship: null }).filter(shipArea), [])
  const first = frame(won).filter(shipArea)
  const later = frame(won, 630).filter(shipArea)
  assert.ok(first.every((p) => p.x > 674 && p.x < 850 && p.y < 600))
  const balloon = first.filter((p) => p.y < ship.y - 72)
  assert.ok(balloon.filter((p) => p.color === "#ff6243").length > 500)
  assert.ok(balloon.filter((p) => p.color === "#fffdeb").length > 500)
  const hull = first.filter((p) => p.y > ship.y - 48 && p.y < ship.y - 20)
  assert.ok(hull.length > 1000)
  assert.notEqual(first[0].y, later[0].y)
  const fixed = (p) => p.y >= ship.y
  assert.ok(first.some(fixed))
  assert.deepEqual(first.filter(fixed), later.filter(fixed))
})

test("the ship follows the server mooring and stays visible when just its balloon is in view", () => {
  const elsewhere = { ...won, landmarks: [], ship: { ...ship, x: 1700, y: 545 } }
  assert.deepEqual(
    frame(elsewhere).filter((p) => p.y > 435),
    []
  )
  const edge = { x: 1060, y: -250 }
  const visible = frame(elsewhere, 0, edge).filter((p) => p.y < edge.y + 720)
  assert.ok(visible.length > 1000)
  assert.ok(visible.every((p) => Math.abs(p.x - elsewhere.ship.x) < 90))
})

test("the ship leaves its tether, climbs and shrinks past the right edge of the yard", () => {
  function flight(p) {
    let dx, dy, scale
    const ctx = {
      save() {},
      restore() {},
      translate(x, y) {
        dx = x
        dy = y
      },
      scale(x, y) {
        assert.equal(x, y)
        scale = x
      }
    }
    const envelope = []
    flyShip(ctx, ship, 0, p, {
      box(_, color, x, y) {
        if (color === "#ff6243") envelope.push([dx + x * scale, dy + y * scale])
      },
      light() {}
    })
    assert.ok(envelope.length)
    const xs = envelope.map(([x]) => x)
    return {
      left: Math.min(...xs),
      width: Math.max(...xs) - Math.min(...xs),
      top: Math.min(...envelope.map(([, y]) => y))
    }
  }
  const start = flight(0),
    mid = flight(0.5),
    end = flight(1)
  assert.ok(start.left < ship.x && start.left + start.width > ship.x)
  assert.ok(mid.top < start.top && mid.left > start.left && mid.width < start.width)
  assert.ok(end.top < mid.top && end.left > 1280 && end.width < mid.width)
})
