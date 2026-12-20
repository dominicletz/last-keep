import test from "node:test"
import assert from "node:assert/strict"
import { sound } from "./sound.js"

function recording(t, preference = "on") {
  const tones = []
  const listeners = {}
  const button = {
    setAttribute(key, value) {
      this[key] = value
    }
  }
  const channels = []
  class AudioContext {
    currentTime = 0
    destination = {}
    createGain() {
      const gain = {
        setValueAtTime() {},
        linearRampToValueAtTime() {},
        exponentialRampToValueAtTime() {},
        setTargetAtTime(value) {
          this.target = value
        }
      }
      const node = { gain, connect: (dst) => dst, disconnect() {} }
      channels.push(node)
      return node
    }
    createOscillator() {
      const tone = {}
      return {
        frequency: {
          setValueAtTime(hz) {
            tone.hz = hz
          },
          exponentialRampToValueAtTime(hz) {
            tone.end = hz
          }
        },
        connect: (dst) => dst,
        start(when) {
          tones.push({ ...tone, when })
        },
        stop() {}
      }
    }
  }
  globalThis.AudioContext = AudioContext
  globalThis.window = {
    AudioContext,
    addEventListener: (key, fn) => {
      listeners[key] = fn
    }
  }
  globalThis.document = { hidden: false }
  globalThis.localStorage = {
    getItem: () => preference,
    setItem: (key, value) => {
      preference = value
    }
  }
  t.mock.method(globalThis, "setInterval", () => {})
  t.after(() => {
    delete globalThis.AudioContext
    delete globalThis.window
    delete globalThis.document
    delete globalThis.localStorage
  })
  const player = sound(button)
  return { player, button, tones, channels, listeners }
}

const level = { hero: 3, kind: "level" }
const day = { phase: "build", effects: [] }

test("only the local hero hears the three ascending notes, even in a crowd", (t) => {
  const { player, listeners, tones } = recording(t)
  listeners.pointerdown()
  player.update(day, 3, [level], true)
  player.update(day, 3, [{ ...level, hero: 2 }])
  assert.equal(tones.length, 0)
  const effects = [5, 4, 3, 2, 1].map((id) => ({ id, kind: "hit" }))
  player.update({ ...day, effects }, 3, [level])
  const notes = tones.filter(({ hz }) => hz > 500 && hz < 1000)
  assert.deepEqual(
    notes.map((n) => n.hz),
    [587, 740, 880]
  )
  assert.ok(notes[0].when < notes[1].when && notes[1].when < notes[2].when)
  assert.equal(tones.filter(({ hz }) => hz === 75).length, 3)
})

test("rejoining silently consumes effects and a later build has its own sound", (t) => {
  const { player, listeners, tones } = recording(t)
  listeners.keydown()
  const night = { phase: "night", effects: [{ id: 8, kind: "hit" }] }
  player.update(night, 3, [level], true)
  player.update(night, 3, [])
  assert.deepEqual(tones, [])
  player.update({ ...night, effects: [{ id: 9, kind: "build" }] }, 3, [])
  const hammer = tones.splice(0)
  assert.ok(hammer.length >= 2)
  player.update(day, 3, [])
  tones.length = 0
  player.update(night, 3, [])
  assert.ok(tones.length > 0)
  assert.notDeepEqual(tones, hammer)
})

test("each confirmed upgrade has a different audible response", (t) => {
  const { player, listeners, tones } = recording(t)
  listeners.pointerdown()
  player.update(day, 3, [], true)
  const phrases = ["haste", "might", "vigor"].map((kind) => {
    player.update(day, 3, [{ hero: 3, kind }])
    assert.ok(tones.length > 0)
    return tones
      .splice(0)
      .map((n) => n.hz)
      .join(",")
  })
  assert.equal(new Set(phrases).size, 3)
})

test("gesture starts audio, mute fades scheduled notes and new sounds stay silent until enabled", (t) => {
  const { player, button, tones, channels, listeners } = recording(t)
  player.update(day, 3, [level])
  assert.equal(channels.length, 0)
  listeners.pointerdown()
  player.update(day, 3, [level])
  assert.ok(tones.length > 0)
  button.onclick()
  assert.equal(button["aria-pressed"], "false")
  assert.equal(localStorage.getItem("audio-siege"), "off")
  assert.equal(channels[0].gain.target, 0)
  tones.length = 0
  player.update({ phase: "night", effects: [{ id: 10, kind: "hit" }] }, 3, [level])
  assert.equal(tones.length, 0)
  button.onclick()
  assert.equal(button["aria-pressed"], "true")
  assert.ok(tones.length > 0)
})

test("loading muted and hiding the tab both consume effects without replay", (t) => {
  const { player, button, channels, listeners, tones } = recording(t, "off")
  const build = { ...day, effects: [{ id: 1, kind: "build" }] }
  listeners.pointerdown()
  player.update(build, 3, [level])
  assert.equal(channels.length, 0)
  assert.equal(button["aria-pressed"], "false")
  button.onclick()
  tones.length = 0
  player.update(build, 3, [])
  document.hidden = true
  const next = { ...day, effects: [{ id: 2, kind: "build" }] }
  player.update(next, 3, [level])
  document.hidden = false
  player.update(next, 3, [])
  assert.equal(tones.length, 0)
})
