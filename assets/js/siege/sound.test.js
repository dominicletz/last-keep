import test from "node:test"
import assert from "node:assert/strict"
import { sound } from "./sound.js"

function recording(t, preference = "on", stereo = true) {
  const tones = []
  const listeners = {}
  const button = {
    setAttribute(key, value) {
      this[key] = value
    }
  }
  const channels = []
  const active = new Map()
  let ctx
  function source(tone) {
    return {
      frequency: {
        setValueAtTime(hz) {
          tone.hz = hz
        },
        exponentialRampToValueAtTime(hz) {
          tone.end = hz
        }
      },
      connect(node) {
        this.target = node
        return node
      },
      start(when) {
        const pan = this.target.target?.pan?.value || 0
        tones.push({
          ...tone,
          when,
          pan,
          type: this.type,
          volume: this.target.gain.peak,
          rate: this.playbackRate?.value
        })
      },
      stop(when) {
        active.set(this, when)
      }
    }
  }
  class AudioContext {
    constructor() {
      ctx = this
      if (!stereo) this.createStereoPanner = undefined
    }
    currentTime = 0
    sampleRate = 44100
    createStereoPanner() {
      return { pan: {}, connect: (dst) => dst }
    }
    createBuffer(_channels, length) {
      const samples = new Float32Array(length)
      return { getChannelData: () => samples }
    }
    createBufferSource() {
      return { ...source({ wind: true }), playbackRate: {} }
    }
    destination = {}
    createGain() {
      const gain = {
        setValueAtTime() {},
        linearRampToValueAtTime(v) {
          this.peak = Math.max(this.peak || 0, v)
        },
        exponentialRampToValueAtTime() {},
        setTargetAtTime(value) {
          this.target = value
        }
      }
      const node = {
        gain,
        connect(dst) {
          this.target = dst
          return dst
        },
        disconnect() {}
      }
      channels.push(node)
      return node
    }
    createOscillator() {
      return source({})
    }
  }
  globalThis.AudioContext = AudioContext
  globalThis.window = {
    AudioContext,
    addEventListener: (key, fn) => {
      listeners[key] = fn
    }
  }
  globalThis.document = { hidden: false, addEventListener: window.addEventListener }
  globalThis.localStorage = {
    getItem: () => preference,
    setItem: (key, value) => {
      preference = value
    }
  }
  t.mock.method(globalThis, "setInterval", (callback, ms) => {
    listeners.beat = () => {
      advance(ms / 1000)
      callback()
    }
  })
  function advance(seconds) {
    ctx.currentTime += seconds
    for (const [node, end] of active) {
      if (end > ctx.currentTime) continue
      node.onended?.()
      active.delete(node)
    }
  }
  t.after(() => {
    delete globalThis.AudioContext
    delete globalThis.window
    delete globalThis.document
    delete globalThis.localStorage
  })
  const player = sound(button)
  return { player, button, tones, channels, listeners, advance, active }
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

const valley = {
  ...day,
  dayLength: 0,
  dayRemaining: 0,
  players: [
    { id: 2, x: -420, y: 120 },
    { id: 3, x: 640, y: 455 }
  ],
  landmarks: [],
  gates: [],
  enemies: [],
  lanes: []
}

test("dusk bells climb at the three thresholds and silence the melody between tolls", (t) => {
  const { player, listeners, tones, advance } = recording(t)
  listeners.pointerdown()
  player.update(valley, 3, [], true)
  for (const [seconds, pitch] of [
    [12, 294],
    [6, 392],
    [2, 440]
  ]) {
    const view = { ...valley, dayLength: 36, dayRemaining: seconds }
    const bell = { kind: "bell", seconds }
    player.update(view, 3, [], false, [bell, bell])
    assert.equal(tones.filter((n) => n.hz === pitch).length, 1)
    assert.ok(tones.some((n) => n.hz > pitch * 2))
    tones.length = 0
    advance(0.05)
    player.update(view, 3)
    listeners.beat()
    assert.deepEqual(tones, [])
    advance(3)
  }
})

test("untimed exploration has occasional birds and wind, night has distant directional drums", (t) => {
  const { player, listeners, tones } = recording(t)
  listeners.pointerdown()
  player.update(valley, 3, [], true)
  for (let i = 0; i < 48; i++) listeners.beat()
  const birds = tones.filter((n) => n.hz > 1500 && n.hz !== n.end)
  assert.ok(birds.length >= 2 && birds.length <= 10)
  assert.ok(tones.some((n) => n.wind))
  assert.ok(tones.every((n) => n.volume > 0 && n.volume < 0.05))
  const enemies = [{ lane: 0, x: -220, y: 20 }]
  player.update({ ...valley, phase: "night", enemies }, 3)
  tones.length = 0
  for (let i = 0; i < 32; i++) listeners.beat()
  const drums = tones.filter((n) => n.hz < 150 && n.end < n.hz)
  assert.ok(drums.length >= 2 && drums.length < 16)
  assert.ok(drums.every((n) => n.pan < 0))
  assert.ok(!tones.some((n) => n.wind || n.hz > 1500))
})

test("a nearby landmark has its own motif, and claiming it brings that motif forward", (t) => {
  const { player, listeners, tones, advance } = recording(t)
  listeners.pointerdown()
  const motifs = new Set()
  for (const place of ["mine", "village", "ruin", "shrine"]) {
    const far = { kind: place, x: 1200, y: 465, claimed: false }
    player.update({ ...valley, landmarks: [far] }, 3, [], true)
    listeners.beat()
    assert.ok(tones.every((n) => !n.pan))
    tones.length = 0
    const here = { ...far, x: 735 }
    const view = { ...valley, landmarks: [here] }
    player.update(view, 3)
    listeners.beat()
    const nearby = tones.filter((n) => n.pan > 0)
    assert.ok(nearby.length, place)
    motifs.add(nearby.map((n) => n.hz).join(","))
    tones.length = 0
    player.update(view, 3, [], false, [{ kind: "claim", place, x: 735, y: 465 }])
    const claimed = tones.find((n) => n.hz === nearby[0].hz)
    assert.ok(claimed?.volume > nearby[0].volume, place)
    tones.length = 0
    advance(8)
  }
  assert.equal(motifs.size, 4)
})

test("a seal murmurs nearby, rattles open and gives way to a pause and rising road chord", (t) => {
  const { player, listeners, tones, advance } = recording(t)
  listeners.pointerdown()
  const gate = { x: 500, y: 455, id: 0, hp: 100, seals: ["outpost", "night"] }
  player.update({ ...valley, gates: [gate] }, 3, [], true)
  listeners.beat()
  assert.ok(tones.some((n) => n.pan < 0 && n.hz < 200))
  tones.length = 0
  const view = { ...valley, gates: [{ ...gate, seals: [] }] }
  player.update(view, 3, [], false, [{ ...gate, kind: "unlock" }])
  assert.ok(tones.length >= 3 && tones.every((n) => n.pan < 0))
  assert.ok(tones[0].when < tones[1].when)
  tones.length = 0
  advance(1)
  player.update(view, 3, [], false, [{ ...gate, kind: "gateHit" }])
  assert.ok(tones.some((n) => n.pan < 0 && n.end < n.hz))
  tones.length = 0
  advance(1)
  const broken = { ...view, gates: [], effects: [{ id: 7, kind: "burst" }] }
  player.update(broken, 3, [], false, [
    { ...gate, kind: "gateHit" },
    { ...gate, kind: "liberate" },
    { kind: "retaliate", x: 1780, y: 80 }
  ])
  const collapse = tones[0]
  assert.ok(collapse.hz < 200 && collapse.end < collapse.hz)
  assert.equal(tones.filter((n) => n.when === collapse.when).length, 1)
  const road = tones.filter((n) => n.pan < 0 && n.when > collapse.when)
  assert.ok(road.length >= 3 && road[0].when > collapse.when + 0.4)
  assert.ok(road[0].hz < road[1].hz && road[1].hz < road[2].hz)
  assert.ok(tones.some((n) => n.pan > 0 && n.when > road[2].when))
  tones.length = 0
  advance(0.05)
  player.update({ ...broken, effects: [{ id: 8, kind: "hit" }] }, 3)
  listeners.beat()
  assert.deepEqual(tones, [])
})

test("offscreen threats and keep damage are distinct and repeated hits have a voice limit", (t) => {
  const { player, listeners, tones, advance, active } = recording(t)
  listeners.pointerdown()
  player.update(valley, 3, [], true)
  const damage = { kind: "damage", x: 640, y: 360 }
  const alarm = { kind: "alarm", x: 1780, y: 350, lane: 1 }
  player.update(valley, 3, [], false, [alarm])
  const approach = tones.splice(0)
  assert.ok(approach.length && approach.every((n) => n.pan > 0))
  player.update(valley, 3, [], false, [damage])
  assert.ok(tones.length && tones.every((n) => n.pan === 0))
  assert.notDeepEqual(
    tones.map((n) => n.hz),
    approach.map((n) => n.hz)
  )
  tones.length = 0
  for (let tick = 0; tick < 60; tick++) {
    const effects = Array.from({ length: 10 }, (_, i) => ({ id: tick * 10 + i + 1, kind: "hit" }))
    player.update({ ...valley, effects }, 3, [], false, [alarm, damage])
    assert.ok(active.size <= 32)
    advance(0.05)
  }
  assert.ok(tones.filter((n) => n.pan > 0).length <= approach.length)
  assert.ok(tones.length < 100)
  advance(5)
  assert.equal(active.size, 0)
})

test("mono playback skips old cues on reset, hides at once, and gives a chest its own sound", (t) => {
  const { player, listeners, tones, channels, button, advance, active } = recording(t, "on", false)
  listeners.pointerdown()
  const open = [{ kind: "chest", x: 990, y: 320 }]
  player.update(valley, 3, [], true, open)
  assert.deepEqual(tones, [])
  const effects = [{ id: 1, kind: "build", amount: 4 }]
  player.update({ ...valley, effects }, 3, [], false, open)
  assert.ok(tones.length > 0)
  assert.ok(tones.every((n) => !n.pan && n.hz !== 215))
  tones.length = 0
  document.hidden = true
  listeners.visibilitychange()
  assert.equal(channels[0].gain.target, 0)
  advance(0.05)
  assert.equal(active.size, 0)
  const pending = [{ kind: "liberate", x: -100, y: 360 }]
  player.update(valley, 3, [], false, pending)
  listeners.beat()
  document.hidden = false
  listeners.visibilitychange()
  player.update(valley, 3)
  assert.deepEqual(tones, [])
  player.update(valley, 3, [], false, pending)
  assert.ok(tones.length > 0)
  tones.length = 0
  button.onclick()
  advance(0.05)
  assert.equal(active.size, 0)
  player.update(valley, 3, [], false, open)
  listeners.beat()
  assert.deepEqual(tones, [])
})

test("the three personal level notes get a quieter answer from the local hero's class", (t) => {
  const { player, listeners, tones, advance } = recording(t)
  listeners.pointerdown()
  for (const [role, type, reply] of [
    ["knight", "triangle", [218, 291]],
    ["ranger", "sine", [650, 549, 583]],
    ["mage", "sine", [988, 1319, 1175]]
  ]) {
    const view = {
      ...valley,
      players: [
        { id: 2, role: "mage" },
        { id: 3, role }
      ]
    }
    player.update(view, 3, [], true)
    player.update(view, 3, [{ ...level, hero: 2 }])
    assert.deepEqual(tones, [])
    player.update(view, 3, [level])
    const melody = tones.filter((n) => n.type === "triangle" && [587, 740, 880].includes(n.hz))
    assert.deepEqual(
      melody.map((n) => n.hz),
      [587, 740, 880]
    )
    const answer = tones.filter((n) => n.when > melody.at(-1).when)
    assert.deepEqual(
      answer.map((n) => n.hz),
      reply,
      role
    )
    assert.ok(answer.every((n) => n.type === type && n.volume > 0 && n.volume < melody[0].volume))
    tones.length = 0
    listeners.beat()
    assert.deepEqual(tones, [])
    advance(2)
  }
})

test("each land has its own day tune, quiet sounds in the distance and a distinct night score", (t) => {
  const { player, listeners, tones } = recording(t)
  listeners.pointerdown()
  const dayTunes = new Set()
  const nightTunes = new Set()
  const calls = new Set()
  const winds = new Set()
  for (let land = 1; land <= 5; land++) {
    for (const phase of ["build", "night"]) {
      player.update({ ...valley, land, phase, enemies: [{ x: 350, y: 450 }] }, 3, [], true)
      for (let i = 0; i < 32; i++) listeners.beat()
      assert.ok(tones.every((n) => n.volume > 0 && n.volume < 0.05 && (n.wind || n.hz > 0)))
      const cues = tones.filter(({ type, hz }) =>
        type === "triangle" ? [145, 262, 330, 392, 587, 740, 880].includes(hz) : [294, 392, 440].includes(hz)
      )
      assert.deepEqual(cues, [], "the score leaves the road chord, personal phrase and warning bells to events")
      const tune = tones.filter((n) => !n.wind && !n.pan).map((n) => n.hz)
      assert.ok(tune.length >= 6)
      const distant = tones.filter((n) => n.pan)
      if (phase === "build") {
        assert.ok(distant.length >= 2 && distant.length <= 8)
        winds.add(tones.find((n) => n.wind).rate)
        calls.add(distant.map((n) => [n.hz, n.end]).join())
        dayTunes.add(tune.join())
      } else {
        assert.ok(distant.length && distant.every((n) => n.pan < 0 && n.end < n.hz))
        nightTunes.add(tune.join())
      }
      tones.length = 0
      for (let i = 0; i < 16; i++) listeners.beat()
      assert.ok(tones.length > 0 && tones.every((n) => n.pan || n.wind), "the tune rests but the world continues")
      listeners.beat()
      assert.ok(
        tones.some((n) => !n.pan && !n.wind),
        "the tune resumes"
      )
      tones.length = 0
    }
  }
  assert.equal(dayTunes.size, 5)
  assert.equal(nightTunes.size, 5)
  assert.equal(calls.size, 5)
  assert.equal(winds.size, 5)
})

const won = { ...valley, phase: "won", land: 1, terrainSeed: 15 }
const arrival = { ...valley, land: 2, terrainSeed: 16 }

test("the last road chord settles into quiet roaming music without another alarm or fanfare", (t) => {
  const { player, listeners, tones } = recording(t)
  listeners.pointerdown()
  player.update({ ...won, phase: "night" }, 3, [], true)
  player.update(won, 3, [], false, [{ kind: "liberate", x: 760, y: 445 }])
  assert.deepEqual(
    tones.splice(0).map((n) => n.hz),
    [145, 262, 330, 392, 523]
  )
  for (let i = 0; i < 3; i++) listeners.beat()
  assert.deepEqual(tones, [])
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 32; j++) {
      player.update(won, 3)
      listeners.beat()
    }
    const music = tones.splice(0)
    if (i === 0) assert.ok(music.some((n) => n.type === "sine" && n.hz === 659.3 && n.when >= 1.48))
    assert.ok(music.filter((n) => !n.pan && !n.wind).length >= 5)
    assert.ok(music.every((n) => n.volume < 0.04 && n.hz !== 112 && n.hz !== 145))
  }
})

test("only sailing to the next land sounds the arrival once, without replaying old effects", (t) => {
  const { player, listeners, tones } = recording(t)
  listeners.pointerdown()
  const fresh = { ...arrival, effects: [{ id: 9, kind: "hit" }] }
  player.update(won, 3, [], true)
  player.update(fresh, 3, [level], true, [{ kind: "chest" }])
  player.update(fresh, 3)
  assert.deepEqual(
    tones.map((n) => n.hz),
    [348, 522]
  )
  assert.ok(tones[0].when < tones[1].when)
  tones.length = 0
  listeners.beat()
  assert.deepEqual(tones, [])
  listeners.beat()
  assert.ok(tones.some((n) => n.type === "sine" && n.hz === 494))
  tones.length = 0
  player.update(fresh, 3, [], true)
  player.update({ ...won, land: 5 }, 3, [], true)
  player.update({ ...arrival, land: 1 }, 3, [], true)
  player.update({ ...won, phase: "over", land: 2 }, 3, [], true)
  player.update(arrival, 3, [], true)
  assert.deepEqual(tones, [])
})

test("muting or hiding during travel consumes the arrival without replay", (t) => {
  const { player, listeners, tones, button } = recording(t)
  listeners.pointerdown()
  for (const hidden of [false, true]) {
    player.update(won, 3, [], true)
    if (hidden) {
      document.hidden = true
      listeners.visibilitychange()
    } else button.onclick()
    player.update(arrival, 3, [], true)
    listeners.beat()
    assert.deepEqual(tones, [])
    if (hidden) {
      document.hidden = false
      listeners.visibilitychange()
    } else button.onclick()
    player.update(arrival, 3)
    assert.ok(tones.every((n) => n.hz === 440))
    tones.length = 0
  }
})
