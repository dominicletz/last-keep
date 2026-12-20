import test from "node:test"
import assert from "node:assert/strict"
import { rewards } from "./rewards.js"

const hero = { id: 1, points: 2, might: 0, vigor: 0, haste: 0 }
const room = (...players) => ({ terrainSeed: 25, players })

test("returning to banked points, a new member and sailing do not replay rewards", () => {
  const view = room(hero)
  assert.deepEqual(rewards(null, view), [])
  assert.deepEqual(rewards(room(), view), [])
  assert.deepEqual(rewards(view, view), [])
  assert.deepEqual(rewards(view, { ...room({ ...hero, points: 3 }), terrainSeed: 26 }), [])
})

test("earn and spend in the same tick still celebrates each player's new point", () => {
  const ally = { ...hero, id: 2 }
  assert.deepEqual(rewards(room(hero, ally), room({ ...hero, haste: 1 }, { ...ally, points: 3 })), [
    { hero: 1, kind: "level" },
    { hero: 1, kind: "haste" },
    { hero: 2, kind: "level" }
  ])
})

test("spending a point plays just the corresponding perk", () => {
  for (const kind of ["vigor", "might", "haste"]) {
    assert.deepEqual(rewards(room(hero), room({ ...hero, [kind]: 1, points: 1 })), [{ hero: 1, kind }])
  }
})
