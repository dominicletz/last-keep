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

export function sound(button) {
  let ctx,
    output,
    phase,
    beat = 0,
    latest = 0
  let enabled = localStorage.getItem("audio-siege") !== "off"
  function note(frequency, seconds, volume, type = "sine", end = frequency, delay = 0) {
    if (!output) return
    const osc = ctx.createOscillator(),
      amp = ctx.createGain()
    const t = ctx.currentTime + delay
    osc.type = type
    osc.frequency.setValueAtTime(frequency, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + seconds)
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(volume, t + Math.min(seconds / 10, 0.018))
    amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
    osc.connect(amp).connect(output)
    osc.start(t)
    osc.stop(t + seconds)
  }
  function flourish(kind) {
    for (const [delay, hz, seconds] of phrases[kind]) {
      note(hz, seconds, 0.085, "triangle", hz, delay)
      note(hz * 2, seconds * 0.45, 0.014, "sine", hz * 2, delay)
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
  function show() {
    button.setAttribute("aria-pressed", String(enabled))
    button.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 9h4l6-5v16l-6-5H2z"/><path d="' +
      (enabled ? "M15 8q4 4 0 8M18 5q7 7 0 14" : "M16 9l6 6m0-6l-6 6") +
      '"/></svg>'
  }
  show()
  function resume() {
    if (!enabled || !window.AudioContext) return
    ctx ||= new AudioContext()
    if (ctx.state === "suspended") ctx.resume()
    if (!output) {
      output = ctx.createGain()
      output.connect(ctx.destination)
    }
  }
  window.addEventListener("pointerdown", resume)
  window.addEventListener("keydown", resume)
  button.onclick = () => {
    enabled = !enabled
    localStorage.setItem("audio-siege", enabled ? "on" : "off")
    show()
    if (enabled) {
      resume()
      note(440, 0.3, 0.04)
    } else if (output) {
      const fading = output
      output = null
      fading.gain.setTargetAtTime(0, ctx.currentTime, 0.004)
      setTimeout(() => fading.disconnect(), 40)
    }
  }
  setInterval(() => {
    if (document.hidden || !output) return
    const dark = phase === "night"
    const melody = dark
      ? [147, 220, 175, 220, 131, 196, 165, 196]
      : [294, 440, 523, 659, 392, 0, 330, 440, 262, 392, 494, 0, 330, 392, 294, 0]
    const pitch = melody[beat % melody.length]
    if (beat % 4 === 0) note(pitch / 2, 1.9, 0.05, "triangle")
    if (pitch) note(pitch, 1, 0.024)
    if (dark) note(95, 0.22, 0.07, "sine", 39)
    beat++
  }, 410)
  return {
    update(view, myId, events = [], reset = false) {
      const changed = phase !== view.phase
      phase = view.phase
      if (changed || reset) beat = 0
      if (reset) latest = 0
      const fresh = view.effects.filter((e) => e.id > latest)
      for (const effect of fresh) latest = Math.max(latest, effect.id)
      if (reset || document.hidden || !output) return

      if (changed) {
        if (phase === "night") horn()
        else note(294, 1, 0.05, "triangle", phase === "over" ? 65 : 294)
      }
      for (const event of events) if (event.hero === myId) flourish(event.kind)
      if (fresh.some((e) => e.kind === "build")) hammer()
      for (const effect of fresh.filter((e) => e.kind !== "build").slice(0, 3)) {
        const pitch = cues[effect.kind] || 200
        note(pitch, 0.22, 0.045, "triangle", pitch * (effect.kind === "heal" ? 2 : 0.35))
      }
    }
  }
}
