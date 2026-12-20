function earned(hero) {
  return hero.points + hero.might + hero.haste + hero.vigor
}

export function rewards(before, view) {
  const events = []
  if (!before || before.terrainSeed !== view.terrainSeed) return events
  for (const hero of view.players) {
    const previous = before.players.find((p) => p.id === hero.id)
    if (!previous) continue
    if (earned(hero) > earned(previous)) events.push({ hero: hero.id, kind: "level" })
    for (const kind of ["might", "haste", "vigor"]) {
      if (hero[kind] > previous[kind]) events.push({ hero: hero.id, kind })
    }
  }
  return events
}
