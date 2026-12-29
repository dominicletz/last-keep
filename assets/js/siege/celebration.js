import { icon } from "./icons.js"

const colors = { level: "#ffce46", might: "#ff8348", haste: "#62edff", vigor: "#ff6880" }

const crests = { knight: icon("bash"), ranger: icon("volley"), mage: icon("frost") }

function glint(ctx, x, y, size, color) {
  x = Math.round(x)
  y = Math.round(y)
  ctx.fillStyle = color
  ctx.fillRect(x - 1, y - size, 3, 2 * size)
  ctx.fillRect(x - size, y - 1, 2 * size, 3)
  ctx.fillStyle = "#fffde6"
  ctx.fillRect(x - 2, y - 2, 4, 4)
}

function halo(ctx, radius, color) {
  ctx.beginPath()
  const gap = Math.asin(Math.min(1, 26 / radius))
  ctx.ellipse(0, 0, radius, radius * 0.4, 0, -Math.PI / 2 + gap, 1.5 * Math.PI - gap)
  ctx.strokeStyle = "#56213766"
  ctx.lineWidth = 6
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = 3
  ctx.stroke()
}

function radiance(ctx, p, color, mine, role) {
  const lift = 1 - (1 - p) ** 3
  const radius = 30 + (mine ? 69 : 29) * lift
  halo(ctx, radius, color)
  if (mine) halo(ctx, radius - 7, "#fffaca")
  for (let i = 0; i < (mine ? 18 : 6); i++) {
    const age = (p * 1.7 + i * 0.31) % 1
    const a = i * 2.4 + age
    const x = Math.cos(a) * (radius * 0.67 + 5)
    const y = Math.sin(a) * 21 - age * 109
    if (Math.abs(x) < 24 && y < -9 && y > -70) continue
    const pulse = Math.sin(age * Math.PI)
    if (i % 3 === 0) glint(ctx, x, y, Math.ceil(pulse * 7), color)
    else {
      ctx.fillStyle = i % 2 ? color : "#fffbd5"
      ctx.fillRect(Math.round(x), Math.round(y), 3, Math.ceil(pulse * 13))
    }
  }
  const size = mine ? 32 : 20
  const x = mine ? 46 + 26 * lift : 38 + 13 * lift
  ctx.imageSmoothingEnabled = false
  for (const sign of [-1, 1]) {
    ctx.save()
    ctx.scale(sign, 1)
    if (role === "knight") {
      ctx.translate(x, -22 - Math.sin(Math.PI * lift) * 29)
      ctx.rotate(0.5 * (1 - lift))
    } else if (role === "ranger") {
      ctx.translate(x + lift * 9, -17 - 71 * p)
    } else {
      ctx.translate(x, -36 - 19 * Math.sin(p * Math.PI * 2))
      ctx.rotate(Math.PI * p)
    }
    ctx.drawImage(crests[role], -size / 2, -size / 2, size, size)
    ctx.restore()
  }
}

function slash(ctx, p, color) {
  ctx.translate(0, -29)
  ctx.rotate(Math.PI * (1.72 * (1 - (1 - p) ** 3) - 0.86))
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(-50, -39)
  ctx.quadraticCurveTo(59, -110, 70, 0)
  ctx.quadraticCurveTo(45, -72, -50, -39)
  ctx.fill()
  ctx.fillStyle = "#fff4cb"
  ctx.beginPath()
  ctx.moveTo(-12, -57)
  ctx.quadraticCurveTo(62, -86, 70, 0)
  ctx.quadraticCurveTo(49, -77, -12, -57)
  ctx.fill()
  glint(ctx, 70, 0, 10, color)
}

function wings(ctx, p, color) {
  for (const sign of [-1, 1]) {
    ctx.save()
    ctx.scale(sign, 1)
    ctx.translate(24 + Math.round(30 * p), -21)
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 10 - row * 2; i++) {
        const y = row * 10 - Math.round(i * i * (0.25 + 0.25 * p))
        ctx.fillStyle = color
        ctx.fillRect(4 * i, y, 4, 8)
        ctx.fillStyle = "#eaffff"
        ctx.fillRect(4 * i, y, 4, 3)
      }
    }
    ctx.restore()
  }
}

function hearts(ctx, p, color) {
  for (const sign of [-1, 1]) {
    const x = sign * Math.round(40 + Math.sin(p * Math.PI) * 15)
    const y = Math.round(-p * 68 - (sign === 1 ? 14 : 0))
    ctx.fillStyle = "#831e43"
    ctx.fillRect(x - 12, y - 5, 24, 10)
    ctx.fillStyle = color
    ctx.fillRect(x - 9, y - 8, 6, 3)
    ctx.fillRect(x + 3, y - 8, 6, 3)
    for (let i = 0; i < 4; i++) ctx.fillRect(x - 10 + i * 3, y - 5 + i * 4, 20 - i * 6, 4)
    ctx.fillStyle = "#fff1da"
    ctx.fillRect(x - 7, y - 5, 4, 4)
  }
}

export function celebrate(ctx, hero, kind, p, mine) {
  if (p < 0 || p >= 1) return
  const color = colors[kind]
  ctx.save()
  ctx.translate(Math.round(hero.x), Math.round(hero.y) + 10)
  ctx.globalAlpha *= Math.min(1, (1 - p) * 2.2) * (mine ? 1 : 0.44)
  const glow = ctx.createRadialGradient(0, -26, 0, 0, -26, 76)
  glow.addColorStop(0, color + "66")
  glow.addColorStop(1, color + "00")
  ctx.fillStyle = glow
  ctx.fillRect(-76, -102, 152, 152)
  if (kind === "level") radiance(ctx, p, color, mine, hero.role)
  else if (!mine) halo(ctx, 28 + p * 27, color)
  else if (kind === "might") slash(ctx, p, color)
  else if (kind === "haste") wings(ctx, p, color)
  else if (kind === "vigor") hearts(ctx, p, color)
  ctx.restore()
}
