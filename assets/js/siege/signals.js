export const keep = { x: 640, y: 360 }

export function daylight(view) {
  const night = view.phase === "night" || view.phase === "over"
  const timed = view.phase === "build" && view.dayLength > 0
  const sun = timed ? 1 - view.dayRemaining / view.dayLength : 0.46
  const dusk = timed ? Math.max(0, 1 - view.dayRemaining / 18) : 0
  const dawn = timed ? Math.max(0, 1 - sun * 6) : 0
  const stage = night ? "night" : dusk > 0 ? "dusk" : dawn > 0 ? "dawn" : "day"
  return { stage, sun, dusk, dawn, night }
}

export function threat(view) {
  if (view.phase !== "night") return
  return view.enemies.find((e) => Math.hypot(e.x - keep.x, e.y - keep.y) < 225 || (e.tx === keep.x && e.ty === keep.y))
}

export function sailed(before, view) {
  return (
    before?.phase === "won" &&
    view.phase === "build" &&
    view.terrainSeed !== before.terrainSeed &&
    view.land === before.land + 1
  )
}

export function landSignals(before, view) {
  if (sailed(before, view)) return [{ kind: "sail", ...before.ship }]
  if (!before || before.terrainSeed !== view.terrainSeed || before.land !== view.land) return []
  const signals = []
  if (view.phase === "build" && before.phase === "build") {
    const seconds = [2, 6, 12].find((s) => view.dayRemaining <= s && before.dayRemaining > s)
    if (seconds) signals.push({ kind: "bell", ...keep, seconds })
    if (before.cache && !view.cache) signals.push({ kind: "chest", ...before.cache })
  }
  if (before.phase === "night" && view.phase === "build" && view.outpostIncome > 0)
    signals.push({ kind: "delivery", amount: view.outpostIncome })
  if (view.hp < before.hp) signals.push({ kind: "damage", ...keep })
  const attacker = threat(view)
  if (attacker && !threat(before)) signals.push({ kind: "alarm", x: attacker.x, y: attacker.y, lane: attacker.lane })
  for (const { id, kind, x, y, claimed } of view.landmarks) {
    if (claimed && before.landmarks.some((p) => p.id === id && !p.claimed))
      signals.push({ kind: "claim", place: kind, x, y })
  }
  for (const { id, hp, seals, x, y } of view.gates) {
    const was = before.gates.find((g) => g.id === id)
    if (!was?.hp) continue
    if (hp < was.hp) signals.push({ kind: hp ? "gateHit" : "liberate", x, y, lane: id })
    const removed = was.seals.filter((key) => !seals.includes(key))
    if (hp && removed.length) signals.push({ kind: "unlock", x, y, seals: removed })
  }
  if (view.liberated > before.liberated && view.retaliation != null) {
    const lane = view.retaliation
    const { x, y } = view.gates.find((g) => g.id === lane) || view.lanes[lane]
    signals.push({ kind: "retaliate", x, y, lane })
  }
  if (view.phase === "won" && before.phase !== "won") signals.push({ kind: "victory" })
  return signals
}

export function boardingPosition({ x, y }, players, hero, camera) {
  const slots = [
    [x + 132, y - 62],
    [x, y - 195],
    [x - 134, y - 62],
    [x, y + 68]
  ]
  const visible = slots.filter(([, v]) => v > camera.y + 60 && v < camera.y + 663)
  const clear = ([u, v], p) =>
    Math.abs(u - p.x) > 84 || p.y < v - 51 || p.y > v + (p.id === hero.id && p.points ? 220 : 130)
  return (
    visible.find((slot) => players.every((p) => clear(slot, p))) ||
    visible.find((slot) => clear(slot, hero)) ||
    visible[0]
  )
}

export function sealPosition({ x, y }, count, players, camera) {
  const offset = 85 + count * 21
  const slots = [
    [x, y - 163],
    [x, y + 52],
    [x - offset, y - 38],
    [x + offset, y - 38],
    [x - offset, y + 32],
    [x + offset, y + 32]
  ]
  const visible = slots.filter(
    ([u, v]) => u > camera.x + 82 && u < camera.x + 1198 && v > camera.y + 148 && v < camera.y + 551
  )
  return (
    visible.find(
      ([u, v]) => !players.some((p) => Math.abs(p.x - u) < 52 + count * 21 && p.y > v - 38 && p.y < v + 172)
    ) ||
    visible[0] ||
    slots[1]
  )
}
