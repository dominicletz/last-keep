import { sailed } from "./signals.js"

const cues = { hex: 92, hit: 75, slash: 175, burst: 100, dash: 360, heal: 720, arrow: 490, fire: 125 }
const phrases = {
  level: [
    [0, 587, 0.56],
    [0.13, 740, 0.66],
    [0.27, 880, 0.95]
  ],
  might: [
    [0, 147, 0.43],
    [0.03, 294, 0.42],
    [0.09, 587, 0.6]
  ],
  haste: [
    [0, 880, 0.18],
    [0.065, 1175, 0.17],
    [0.13, 1568, 0.28]
  ],
  vigor: [
    [0, 330, 0.31],
    [0.16, 392, 0.35],
    [0.22, 523, 0.65]
  ]
}

const scores = {
  1: {
    voice: "triangle",
    sustain: 1.5,
    wind: 1,
    day: [
      293.7, 0, 440, 494, 370, 0, 329.6, 0, 246.9, 0, 370, 494, 329.6, 370, 0, 0, 293.7, 0, 370, 0, 440, 494, 0, 440,
      329.6, 0, 370, 0, 293.7, 0, 0, 0
    ],
    night: [147, 0, 175, 220, 131, 0, 165, 196, 147, 0, 220, 0, 175, 165, 147, 0],
    calls: [
      [0, 1910, 3250, 0.14],
      [0.18, 2950, 1680, 0.17]
    ]
  },
  2: {
    voice: "sine",
    sustain: 2.4,
    wind: 0.82,
    day: [
      494, 0, 0, 740, 587, 0, 0, 0, 370, 0, 494, 0, 554, 0, 0, 0, 659, 0, 0, 740, 987.8, 0, 0, 587, 554, 0, 370, 0, 494,
      0, 0, 0
    ],
    night: [123, 0, 0, 185, 247, 0, 220, 0, 196, 0, 0, 165, 185, 0, 123, 0],
    calls: [
      [0, 1976, 1974, 1.2],
      [0.29, 1480, 1478, 1.45]
    ]
  },
  3: {
    voice: "triangle",
    sustain: 0.7,
    wind: 0.45,
    day: [
      220, 0, 233, 220, 165, 0, 220, 0, 349, 0, 329.6, 0, 233, 220, 0, 0, 220, 0, 329.6, 349, 440, 0, 0, 349, 329.6, 0,
      233, 220, 165, 0, 0, 0
    ],
    night: [110, 117, 110, 0, 165, 0, 117, 0, 110, 0, 165, 175, 165, 117, 110, 0],
    calls: [
      [0, 815, 148, 0.07],
      [0.13, 1350, 285, 0.09],
      [0.48, 562, 74, 0.12]
    ]
  },
  4: {
    voice: "sine",
    sustain: 2.1,
    wind: 0.65,
    day: [
      311, 466, 0, 622, 523, 0, 466, 0, 349, 523, 0, 698, 622, 0, 523, 0, 415.3, 587, 0, 784, 698, 0, 622, 0, 466, 0,
      349, 0, 311, 0, 0, 0
    ],
    night: [156, 233, 0, 311, 208, 0, 233, 0, 175, 262, 0, 349, 233, 0, 156, 0],
    calls: [
      [0, 530, 1040, 0.22],
      [0.35, 361, 726, 0.3]
    ]
  },
  5: {
    voice: "triangle",
    sustain: 2.6,
    wind: 0.28,
    day: [
      165, 0, 0, 0, 246.9, 0, 311, 0, 293.7, 0, 0, 0, 196, 0, 0, 0, 165, 0, 0, 196, 246.9, 0, 329.6, 0, 311, 0, 246.9,
      0, 165, 0, 0, 0
    ],
    night: [165, 0, 0, 0, 156, 0, 123, 0, 98, 0, 0, 123, 156, 0, 165, 0],
    calls: [
      [0, 248, 243, 2.7],
      [0.09, 252, 245, 2.4]
    ]
  }
}
const twilight = [147, 0, 0, 0, 220, 0, 0, 0]
const peace = [
  659.3, 0, 784, 0, 523.3, 0, 0, 0, 349, 0, 523.3, 0, 659.3, 0, 0, 0, 329.6, 0, 494, 0, 587.3, 0, 523.3, 0, 261.6, 0, 0,
  0, 0, 0, 0, 0
]
const bells = { 12: 294, 6: 392, 2: 440 }
const landmarks = {
  mine: [1260, 890, 0.13],
  village: [330, 495, 0.38],
  ruin: [196, 262, 0.84],
  shrine: [698, 1047, 1.15]
}

export function sound(button) {
  let ctx, output, breeze, scene, hero
  let beat = 0,
    latest = 0,
    quietUntil = 0
  let enabled = localStorage.getItem("audio-siege") !== "off"
  const voices = new Set()
  const next = new Map()

  function ready(kind, spacing) {
    if (ctx.currentTime < next.get(kind)) return false
    next.set(kind, ctx.currentTime + spacing)
    return true
  }

  function stereo(pan) {
    if (!pan || !ctx.createStereoPanner) return output
    const node = ctx.createStereoPanner()
    node.pan.value = pan
    node.connect(output)
    return node
  }

  function direction(place) {
    if (!hero || !place) return output
    const x = place.x - hero.x,
      y = place.y - hero.y
    return stereo((0.88 * x) / Math.max(175, Math.hypot(x, y)))
  }

  function play(source, bus, t, seconds, volume, attack) {
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(volume, t + attack)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
    source.connect(amp).connect(bus)
    voices.add(source)
    source.onended = () => voices.delete(source)
    source.start(t)
    source.stop(t + seconds)
  }

  function note(hz, seconds, volume, type = "sine", end = hz, delay = 0, bus = output) {
    if (!bus || voices.size >= 32) return
    const osc = ctx.createOscillator()
    const t = ctx.currentTime + delay
    osc.type = type
    osc.frequency.setValueAtTime(hz, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + seconds)
    play(osc, bus, t, seconds, volume, Math.min(seconds / 10, 0.018))
  }

  function wind(rate) {
    if (!breeze) {
      breeze = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
      const data = breeze.getChannelData(0)
      let air = 0
      for (let i = 0; i < data.length; i++) {
        air += 0.11 * (Math.random() * 2 - 1 - air)
        data[i] = air
      }
    }
    const leaves = ctx.createBufferSource()
    leaves.buffer = breeze
    leaves.playbackRate.value = rate
    play(leaves, output, ctx.currentTime, 3, 0.032, 1.45)
  }

  function flourish(kind) {
    for (const [delay, hz, seconds] of phrases[kind]) {
      note(hz, seconds, 0.085, "triangle", hz, delay)
      note(hz * 2, seconds * 0.45, 0.014, "sine", hz * 2, delay)
    }
    if (kind !== "level") return
    next.set("music", ctx.currentTime + 1)
    switch (hero?.role) {
      case "knight":
        note(218, 0.53, 0.05, "triangle", 220, 0.32)
        note(291, 0.78, 0.052, "triangle", 294, 0.46)
        break
      case "ranger":
        note(650, 0.17, 0.038, "sine", 659, 0.34)
        note(549, 0.16, 0.036, "sine", 554, 0.42)
        note(583, 0.36, 0.044, "sine", 587, 0.5)
        break
      case "mage":
        note(988, 0.84, 0.028, "sine", 989, 0.35)
        note(1319, 0.8, 0.025, "sine", 1321, 0.46)
        note(1175, 1, 0.032, "sine", 1174, 0.57)
    }
  }

  function horn() {
    note(146, 0.46, 0.085, "triangle", 149)
    note(215, 0.92, 0.095, "triangle", 220, 0.28)
    note(430, 0.67, 0.024, "sine", 440, 0.28)
  }

  function hammer() {
    for (const delay of [0, 0.16]) {
      note(215, 0.15, 0.11, "triangle", 68, delay)
      note(1320, 0.09, 0.035, "sine", 950, delay)
    }
  }

  function landmark(kind, bus, claimed) {
    const [first, second, length] = landmarks[kind]
    const gain = claimed ? 0.062 : 0.022
    note(first, length, gain, "triangle", first, 0, bus)
    note(second, length * 1.2, gain * 0.7, "sine", second, 0.18, bus)
    if (claimed) note(first * 2, 0.66, 0.024, "sine", first * 2, 0.34, bus)
  }

  function nearby() {
    if (!hero || hero.hp === 0) return
    const close = (p) => Math.hypot(hero.x - p.x, hero.y - p.y) < 225
    const gate = scene.gates?.find((g) => g.hp && g.seals?.length && close(g))
    const place = scene.landmarks?.find((p) => (!p.claimed || p.kind === "village") && close(p))
    if (gate && ready("seal", 8)) {
      const bus = direction(gate)
      note(112, 1.35, 0.038, "triangle", 90, 0, bus)
      note(116, 1.1, 0.026, "sine", 88, 0.05, bus)
    } else if (place && ready(place.kind, 10)) landmark(place.kind, direction(place), false)
  }

  function music() {
    if (!scene || !output || document.hidden || ctx.currentTime < quietUntil || voices.size > 18) return
    if (ctx.currentTime < next.get("music")) return
    const night = scene.phase === "night"
    const won = scene.phase === "won"
    if (!night && !won && scene.phase !== "build") return
    const dusk = scene.phase === "build" && scene.dayLength > 0 && scene.dayRemaining <= 12
    const score = scores[scene.land] || scores[1]
    const melody = won ? peace : night ? score.night : dusk ? twilight : score.day
    const hz = melody[beat % melody.length]
    if (hz && (dusk || beat % 48 < 32)) {
      if (beat % 4 === 0) note(hz / 2, 1.9, 0.021, "triangle")
      if (won) note(hz, 2.5, 0.02)
      else note(hz, score.sustain, 0.017, score.voice)
    }
    if (night) {
      if (beat % 4 === 0 || beat % 8 === 5) {
        const source = scene.lanes?.[scene.retaliation] || scene.enemies?.[0] || scene.lanes?.find((p) => p.count)
        note(112, 0.54, 0.045, "sine", 42, 0, direction(source))
      }
    } else if (!dusk) {
      if (beat % 24 === 3) wind(score.wind)
      if (beat % 32 === 9 || beat % 32 === 28) {
        const side = beat % 32 === 9 ? -1 : 1
        const bus = stereo(side * 0.53)
        const pitch = side === 1 ? 1.125 : 1
        for (const [delay, from, to, seconds] of score.calls) {
          note(from * pitch, seconds, 0.009, "sine", to * pitch, delay, bus)
        }
      }
    }
    if (!night && !won) nearby()
    beat++
  }

  function liberate(gate) {
    silence()
    resume()
    quietUntil = ctx.currentTime + 1.48
    const bus = direction(gate)
    note(145, 0.21, 0.12, "triangle", 40, 0, bus)
    note(262, 0.86, 0.064, "triangle", 262, 0.55, bus)
    note(330, 0.94, 0.06, "triangle", 330, 0.7, bus)
    note(392, 1.02, 0.06, "triangle", 392, 0.84, bus)
    note(523, 1.42, 0.05, "sine", 523, 1.05, bus)
  }

  function signal(event) {
    const { kind, place, seconds } = event
    const cooldown = { alarm: 2.5, damage: 1.35, gateHit: 0.26, claim: 0.34 }
    if (!ready(kind === "bell" ? kind + seconds : kind, cooldown[kind] || 1)) return
    const bus = direction(event)
    switch (kind) {
      case "bell": {
        const hz = bells[seconds]
        quietUntil = Math.max(quietUntil, ctx.currentTime + 1.1)
        note(hz, 1.95, 0.095)
        note(hz / 2, 1.7, 0.035)
        note(hz * 2.67, 0.55, 0.026)
        note(hz * 4.12, 0.29, 0.012)
        break
      }
      case "alarm":
        note(196, 0.53, 0.074, "triangle", 165, 0, bus)
        note(147, 0.68, 0.078, "triangle", 123, 0.19, bus)
        break
      case "damage":
        for (const at of [0, 0.21]) {
          note(247, 0.33, 0.092, "triangle", 196, at, bus)
          note(125, 0.23, 0.078, "sine", 63, at, bus)
        }
        break
      case "claim":
        landmark(place, bus, true)
        next.set(place, ctx.currentTime + 10)
        break
      case "unlock":
        for (const [at, hz] of [
          [0, 1620],
          [0.07, 1140],
          [0.11, 1380],
          [0.2, 815]
        ]) {
          note(hz, 0.12, 0.037, "triangle", hz * 0.64, at, bus)
        }
        note(490, 0.55, 0.052, "sine", 490, 0.26, bus)
        break
      case "gateHit":
        note(180, 0.19, 0.086, "triangle", 65, 0, bus)
        note(1030, 0.13, 0.026, "sine", 715, 0, bus)
        break
      case "retaliate": {
        const at = Math.max(0, quietUntil - ctx.currentTime)
        note(165, 0.58, 0.065, "triangle", 110, at, bus)
        note(117, 0.67, 0.053, "sine", 55, at + 0.18, bus)
        break
      }
      case "chest":
        note(660, 0.3, 0.058, "triangle", 660, 0, bus)
        note(990, 0.62, 0.05, "sine", 990, 0.1, bus)
    }
  }

  function show() {
    button.setAttribute("aria-pressed", String(enabled))
    button.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 9h4l6-5v16l-6-5H2z"/><path d="' +
      (enabled ? "M15 8q4 4 0 8M18 5q7 7 0 14" : "M16 9l6 6m0-6l-6 6") +
      '"/></svg>'
  }
  show()

  function resume() {
    if (document.hidden || !enabled || !window.AudioContext) return
    ctx ||= new AudioContext()
    if (ctx.state === "suspended") ctx.resume()
    if (!output) {
      output = ctx.createGain()
      output.connect(ctx.destination)
    }
  }

  function silence() {
    if (!output) return
    const fading = output
    output = null
    fading.gain.setTargetAtTime(0, ctx.currentTime, 0.004)
    for (const voice of voices) voice.stop(ctx.currentTime + 0.035)
    voices.clear()
    setTimeout(() => fading.disconnect(), 40)
  }

  window.addEventListener("pointerdown", resume)
  window.addEventListener("keydown", resume)
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) silence()
    else if (ctx) resume()
  })
  button.onclick = () => {
    enabled = !enabled
    localStorage.setItem("audio-siege", enabled ? "on" : "off")
    show()
    if (enabled) {
      resume()
      note(440, 0.3, 0.04)
    } else silence()
  }
  setInterval(music, 410)
  return {
    update(view, myId, events = [], reset = false, signals = []) {
      const changed = scene?.phase !== view.phase
      const arrived = sailed(scene, view)
      scene = view
      hero = view.players?.find((p) => p.id === myId)
      if (changed || reset) beat = 0
      if (reset) {
        latest = 0
        quietUntil = 0
        next.clear()
        if (voices.size) {
          silence()
          resume()
        }
      }
      const fresh = view.effects.filter((e) => e.id > latest)
      for (const effect of fresh) latest = Math.max(latest, effect.id)
      if (document.hidden || !output) return
      if (reset) {
        if (arrived) {
          next.set("music", ctx.currentTime + 0.72)
          note(348, 0.36, 0.059, "triangle", 349)
          note(522, 0.76, 0.052, "triangle", 523, 0.21)
        }
        return
      }

      const road = signals.find((s) => s.kind === "liberate")
      if (road && ready("liberate", 0.5)) liberate(road)
      else if (changed && view.phase !== "won") {
        if (view.phase === "night") horn()
        else note(294, 1, 0.05, "triangle", view.phase === "over" ? 65 : 294)
      }
      for (const event of events) if (event.hero === myId) flourish(event.kind)
      for (const event of signals) {
        if (
          event.kind === "delivery" ||
          event.kind === "victory" ||
          event.kind === "liberate" ||
          (road && event.kind === "gateHit")
        )
          continue
        signal(event)
      }
      if (ctx.currentTime < quietUntil || signals.some((s) => s.kind === "chest" || s.kind === "gateHit")) return
      if (fresh.some((e) => e.kind === "build") && ready("hammer", 0.25)) hammer()
      const hits = fresh.filter((e) => e.kind !== "build").slice(0, 3)
      if (!hits.length || !ready("hits", 0.11)) return
      for (const effect of hits) {
        const pitch = cues[effect.kind] || 200
        note(pitch, 0.22, 0.045, "triangle", pitch * (effect.kind === "heal" ? 2 : 0.35), 0, direction(effect))
      }
    }
  }
}
