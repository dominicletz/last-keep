export function partyLabels(players, myId, view, symbols, heightOf, widthOf) {
  const living = players.filter(
    (p) => p.hp > 0 && p.x >= view.x && p.x <= view.x + 1280 && p.y > view.y && p.y < view.y + 740
  )
  const tags = living.map((hero) => ({
    hero,
    x: Math.round(hero.x),
    top: Math.round(hero.y + 10 - heightOf(hero.role)),
    nameY: null,
    barY: null
  }))
  const occupied = tags.map(({ hero, x, top }) => ({ x, top, bottom: hero.y + 22, width: 62 }))

  function reserve(x, top, bottom, width) {
    if (top < view.y + 74 || bottom > view.y + 636) return false
    if (occupied.some((r) => top <= r.bottom && bottom >= r.top && Math.abs(x - r.x) < (width + r.width) / 2 + 5))
      return false
    occupied.push({ x, top, bottom, width })
    return true
  }

  tags.sort((a, b) => Number(b.hero.id === myId) - Number(a.hero.id === myId))
  for (const tag of tags) {
    const { hero, x, top } = tag
    if (hero.hp === hero.maxHp) continue
    tag.barY = reserve(x, top - 13, top - 4, 64) ? top - 11 : Math.round(hero.y + 17)
  }
  if (!symbols && players.length > 1) {
    for (const tag of tags) {
      const { hero, x, top, barY } = tag
      const y = top - (barY === null ? 16 : 27)
      const width = Math.min(145, widthOf(hero.name))
      if (reserve(x, y - 11, y + 11, width)) tag.nameY = y
    }
  }
  return tags.filter((tag) => tag.nameY !== null || tag.barY !== null)
}
