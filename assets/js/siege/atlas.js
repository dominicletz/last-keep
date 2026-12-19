const names = { mine: "Mine", village: "Village", ruin: "Ruins", shrine: "Shrine" }
const colors = ["#315544", "#3c596b", "#743e36", "#225466", "#503a5d"]

export function nearby(view, hero) {
  return view.landmarks.find((p) => !p.claimed && Math.hypot(p.x - hero.x, p.y - hero.y) <= 100)
}

export function paintChart(canvas, view, id, large, terrain, waypoint) {
  const ctx = canvas.getContext("2d")
  const tile = canvas.width / 32
  const x = (p) => ((p.x + 1408) / 128) * tile
  const y = (p) => ((p.y + 920) / 128) * tile
  ctx.fillStyle = "#0a1725"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = colors[view.land - 1]
  for (const n of view.explored) ctx.fillRect((n % 32) * tile, Math.floor(n / 32) * tile, tile, tile)
  if (large && terrain) {
    ctx.save()
    ctx.beginPath()
    for (const n of view.explored) ctx.rect((n % 32) * tile, Math.floor(n / 32) * tile, tile, tile)
    ctx.clip()
    ctx.globalAlpha = 0.72
    ctx.drawImage(terrain, 0, 0, canvas.width, canvas.height)
    ctx.restore()
  }
  if (large) {
    ctx.strokeStyle = "#ffe5aa0e"
    for (let i = 0; i < 32; i++) for (let j = 0; j < 20; j++) ctx.strokeRect(i * tile, j * tile, tile, tile)
  }
  function mark(p, color, r, text, diamond = false) {
    ctx.save()
    ctx.translate(x(p), y(p))
    ctx.fillStyle = color
    ctx.strokeStyle = "#071019"
    ctx.lineWidth = large ? 3 : 1
    ctx.beginPath()
    if (diamond) {
      ctx.rotate(Math.PI / 4)
      ctx.rect(-r, -r, r * 2, r * 2)
      ctx.rotate(-Math.PI / 4)
    } else ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fill()
    if (large && text) {
      ctx.textAlign = "center"
      ctx.font = canvas.clientWidth < 500 ? "bold 19px Georgia" : "bold 14px Georgia"
      const dx = Math.min(canvas.width - x(p) - 42, Math.max(42 - x(p), 0))
      const above = view.players.some((hero) => Math.abs(x(hero) - x(p)) < 40 && Math.abs(y(hero) - y(p) + 16) < 12)
      const dy = y(p) < 28 || above ? 26 : -16
      ctx.strokeText(text, dx, dy)
      ctx.fillStyle = "#fff1cd"
      ctx.fillText(text, dx, dy)
    }
    ctx.restore()
  }
  for (const p of view.landmarks)
    mark(
      p,
      p.claimed ? "#8ae5a4" : "#ffd8a1",
      large ? 5 : 2,
      p.claimed && p.kind === "village" ? "Outpost" : names[p.kind],
      true
    )
  for (const p of view.gates) mark(p, p.hp ? "#ff5178" : "#8ae5a4", large ? 9 : 4, p.hp ? "Gate" : "Secured", true)
  mark({ x: 640, y: 360 }, "#ffebc5", large ? 9 : 4, "Keep", true)
  for (const p of view.enemies) mark(p, "#ff785f", large ? 3 : 1)
  for (const p of view.players) if (p.id !== id) mark(p, "#7ad7ff", large ? 5 : 2)
  if (waypoint) mark(waypoint, "#83f7f5", large ? 6 : 3, "Target", true)
  mark(
    view.players.find((p) => p.id === id),
    "#ffd139",
    large ? 7 : 4
  )
}
