const cues = { hex: 92, hit: 75, slash: 175, burst: 100, dash: 360, heal: 720, arrow: 490, fire: 125, build: 210 }
export function sound(button) {
  let ctx,
    phase,
    beat = 0,
    latest = 0
  let enabled = localStorage.getItem("audio-siege") !== "off"
  function note(frequency, seconds, volume, type = "sine", end = frequency) {
    if (!enabled || !ctx) return
    const osc = ctx.createOscillator(),
      amp = ctx.createGain()
    const t = ctx.currentTime
    osc.type = type
    osc.frequency.setValueAtTime(frequency, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + seconds)
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(volume, t + 0.018)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
    osc.connect(amp).connect(ctx.destination)
    osc.start()
    osc.stop(t + seconds)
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
  }
  window.addEventListener("pointerdown", resume)
  window.addEventListener("keydown", resume)
  button.onclick = () => {
    enabled = !enabled
    localStorage.setItem("audio-siege", enabled ? "on" : "off")
    show()
    resume()
    note(440, 0.3, 0.04)
  }
  setInterval(() => {
    if (document.hidden || !enabled || !ctx) return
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
    update(view) {
      if (phase !== view.phase) {
        phase = view.phase
        beat = 0
        note(phase === "night" ? 110 : 294, 1, 0.05, "triangle", phase === "over" ? 65 : 220)
      }
      const fresh = view.effects.filter((e) => e.id > latest)
      for (const effect of fresh) latest = Math.max(latest, effect.id)
      for (const effect of fresh.slice(0, 3)) {
        const pitch = cues[effect.kind] || 200
        note(pitch, 0.22, 0.045, "triangle", pitch * (effect.kind === "heal" ? 2 : 0.35))
      }
    }
  }
}
