import { test } from "node:test"
import assert from "node:assert/strict"
import { boardingPosition, daylight, landSignals, threat, sealPosition } from "./signals.js"

const gate = { id: 3, x: 1900, y: 915, hp: 100, seals: ["dawn"] }
const mine = { id: 1, x: 1442, y: 705, kind: "mine", claimed: false }
const build = {
  land: 1,
  terrainSeed: 432,
  phase: "build",
  dayLength: 60,
  dayRemaining: 60,
  hp: 300,
  enemies: [],
  cache: { x: 450, y: 323 },
  landmarks: [mine],
  gates: [gate],
  lanes: [{ x: 128, y: 164 }],
  liberated: 0
}
const at = (dayRemaining) => ({ ...build, dayRemaining })

test("boarding stays beside the ship without hiding the recalled party or an unspent star", () => {
  const ship = { x: 762, y: 584 }
  const knight = { id: 1, x: 640, y: 455, points: 2 }
  const guest = { id: 2, x: 940, y: 584, points: 1 }
  const camera = { x: 0, y: 0 }
  assert.deepEqual(boardingPosition(ship, [knight], knight, camera), [894, 522])
  for (const hero of [knight, guest]) {
    assert.deepEqual(boardingPosition(ship, [knight, guest], hero, camera), [762, 389])
  }
  const south = { ...guest, x: 760, y: 770 }
  const [, y] = boardingPosition(ship, [south, guest], south, { x: 0, y: 410 })
  assert.ok(y > 470)
})

test("a party sees the final celebration and skyship flight once each, including on the last voyage", () => {
  const ship = { x: 762, y: 584, reach: 190 }
  const won = { ...build, phase: "won", gates: [{ ...gate, hp: 0 }], liberated: 4, ship }
  assert.deepEqual(
    landSignals(build, won).map((s) => s.kind),
    ["liberate", "victory"]
  )
  assert.deepEqual(landSignals(won, won), [])
  assert.deepEqual(landSignals(null, won), [])
  const next = { ...build, terrainSeed: 433, land: 2 }
  assert.deepEqual(landSignals(won, next), [{ kind: "sail", ...ship }])
  assert.deepEqual(landSignals({ ...won, land: 4 }, { ...next, land: 5 }), [{ kind: "sail", ...ship }])
  assert.deepEqual(landSignals({ ...won, land: 5 }, { ...next, land: 1 }), [])
  assert.deepEqual(landSignals(null, next), [])
  assert.deepEqual(landSignals(next, next), [])
})

test("the first day holds the sun high and each extended day reaches dusk in the final 18 seconds", () => {
  const morning = daylight({ ...at(0), dayLength: 0 })
  assert.equal(morning.stage, "day")
  assert.equal(morning.dusk, 0)
  assert.equal(daylight(at(60)).stage, "dawn")
  assert.equal(daylight(at(30)).sun, 0.5)
  assert.equal(daylight({ ...at(36), dayLength: 72 }).sun, 0.5)
  assert.equal(daylight(at(9)).dusk, 0.5)
  assert.equal(daylight({ ...at(0), phase: "night" }).stage, "night")
  assert.equal(daylight({ ...at(0), phase: "won" }).stage, "day")
})

test("bells cross each remaining-time threshold once, reschedule after an extension and never play in a burst", () => {
  for (const s of [12, 6, 2]) {
    assert.equal(landSignals(at(s + 0.05), at(s))[0].seconds, s)
    assert.deepEqual(landSignals(at(s), at(s - 0.05)), [])
  }
  assert.deepEqual(landSignals(at(1), at(13)), [])
  assert.deepEqual(
    landSignals(at(13), at(1)).map((s) => s.seconds),
    [2]
  )
  assert.deepEqual(landSignals(at(15), { ...at(0), phase: "night", cache: null }), [])
  assert.equal(landSignals(at(15), { ...at(14), cache: null })[0].kind, "chest")
})

test("only a witnessed claim or loss of a seal triggers an event", () => {
  const claimed = { ...build, landmarks: [{ ...mine, claimed: true }], gates: [{ ...gate, seals: [] }] }
  assert.deepEqual(landSignals(build, claimed), [
    { kind: "claim", x: mine.x, y: mine.y, place: "mine" },
    { kind: "unlock", x: gate.x, y: gate.y, seals: ["dawn"] }
  ])
  const hidden = { ...build, landmarks: [], gates: [] }
  for (const previous of [null, hidden, claimed, { ...build, terrainSeed: 123 }, { ...build, land: 2 }])
    assert.deepEqual(landSignals(previous, claimed), [])
  assert.deepEqual(
    landSignals(
      { ...build, gates: [{ ...gate, seals: ["outpost", "night"] }] },
      { ...build, gates: [{ ...gate, seals: ["night"] }] }
    )[0].seals,
    ["outpost"]
  )
})

test("gate impacts, liberation and the surviving road are distinct even before its gate is found", () => {
  const struck = { ...build, gates: [{ ...gate, hp: 20 }] }
  const free = { ...build, gates: [{ ...gate, hp: 0, seals: [] }], liberated: 1, retaliation: 0 }
  assert.equal(landSignals(build, struck)[0].kind, "gateHit")
  assert.deepEqual(landSignals(struck, free), [
    { kind: "liberate", lane: 3, x: gate.x, y: gate.y },
    { kind: "retaliate", lane: 0, x: 128, y: 164 }
  ])
  assert.deepEqual(landSignals(free, free), [])
  assert.equal(landSignals(struck, { ...free, retaliation: null }).length, 1)
})

test("a closing enemy or a targeted hex sounds the alarm once, keep damage has its own signal", () => {
  const night = { ...build, phase: "night", dayRemaining: 0 }
  const wolf = { lane: 0, x: 429, y: 355 }
  const close = { ...night, enemies: [wolf] }
  assert.equal(threat(close), wolf)
  assert.equal(threat({ ...night, enemies: [{ x: 225, y: 360 }] }), undefined)
  assert.ok(threat({ ...night, enemies: [{ x: 225, y: 360, tx: 640, ty: 360 }] }))
  assert.deepEqual(landSignals(night, close), [{ ...wolf, kind: "alarm" }])
  assert.deepEqual(landSignals(close, close), [])
  assert.deepEqual(landSignals(close, { ...close, hp: 248 }), [{ kind: "damage", x: 640, y: 360 }])
})

test("the moon and village seals clear a hero and the name above an ally", () => {
  const { x, y } = gate
  const view = { x: x - 640, y: y - 360 }
  assert.deepEqual(sealPosition(gate, 1, [], view), [x, y - 163])
  const party = [{ x: x - 38, y: y - 110 }]
  assert.deepEqual(sealPosition(gate, 1, party, view), [x, y + 52])
  party.push({ x, y: y + 109 })
  assert.ok(sealPosition(gate, 3, party, view)[0] < x - 120)
})

test("the outpost shows a village when claimed and sends its timber only at dawn", () => {
  const village = { ...mine, kind: "village" }
  const settlement = { ...build, landmarks: [{ ...village, claimed: true }], outpostIncome: 2 }
  assert.deepEqual(landSignals({ ...build, landmarks: [village] }, settlement), [
    { kind: "claim", place: "village", x: village.x, y: village.y }
  ])
  assert.deepEqual(landSignals({ ...settlement, phase: "night" }, settlement), [{ kind: "delivery", amount: 2 }])
  assert.deepEqual(landSignals(settlement, settlement), [])
})

test("two moons stay clear of the phone clock when the hero comes up from the south", () => {
  const hero = { x: 1943, y: -263 }
  const lens = { x: hero.x - 640, y: hero.y - 360 }
  const [u, v] = sealPosition({ x: 1937, y: -403 }, 2, [hero], lens)
  assert.ok(v - lens.y > 148 && v - lens.y < 551)
  assert.ok(Math.abs(u - hero.x) > 85)
})
