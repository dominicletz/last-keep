import test from "node:test"
import assert from "node:assert/strict"
import { partyLabels } from "./party.js"

const me = { id: 1, x: 640, y: 455, name: "Ada", hp: 100, maxHp: 100 }
const ally = { ...me, id: 2, x: 790, name: "Fontaine" }
const view = { x: 0, y: 0 }

function labels(players, symbols = false) {
  return partyLabels(
    players,
    me.id,
    view,
    symbols,
    () => 60,
    (name) => name.length * 9
  )
}

test("healthy heroes have no bars, and a solo hero has no nameplate", () => {
  assert.deepEqual(labels([me]), [])
  assert.deepEqual(labels([me, ally], true), [])
  const pair = labels([me, ally])
  assert.deepEqual(
    pair.map((p) => p.hero.name),
    ["Ada", "Fontaine"]
  )
  assert.ok(pair.every((p) => p.nameY < p.hero.y - 50 && p.barY == null))
})

test("names give way to a hero's head and return when the heroes separate", () => {
  const inFront = { ...ally, x: 640, y: 390 }
  assert.deepEqual(
    labels([me, inFront]).map((p) => p.hero.name),
    ["Fontaine"]
  )
  assert.deepEqual(
    labels([{ ...ally, x: 650 }, me]).map((p) => p.hero.name),
    ["Ada"]
  )
  assert.equal(labels([me, ally]).length, 2)
})

test("an injured hero keeps a health cue in a crowd, even with text hidden", () => {
  const hurt = { ...me, hp: 49 }
  const behind = { ...ally, x: 640, y: 405 }
  for (const symbols of [false, true]) {
    const tag = labels([hurt, behind], symbols).find((p) => p.hero.id === me.id)
    assert.equal(tag.nameY, null)
    assert.ok(tag.barY > hurt.y && tag.barY < hurt.y + 32)
    assert.ok(labels([hurt], symbols)[0].barY < hurt.y - 50)
  }
})
