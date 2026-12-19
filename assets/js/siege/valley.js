function painter(ctx, seed) {
  function roll(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed * n) / 4294967296)
  }
  function rect(c, x, y, w, h) {
    ctx.fillStyle = c
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  function oval(c, x, y, w, h) {
    for (let i = -h; i <= h; i++) {
      const span = Math.round(w * Math.sqrt(1 - (i * i) / (h + 0.4) ** 2))
      rect(c, x - span, y + i, span * 2 + 1, 1)
    }
  }
  function light(c, x, y, r) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, c)
    grad.addColorStop(1, c.slice(0, 7) + "00")
    rect(grad, x - r, y - r, r * 2, r * 2)
  }
  return { roll, rect, oval, light }
}

function stone({ rect, oval, roll }, x, y, w) {
  oval("#14303377", x + 2, y, w + 1, 2)
  const h = Math.ceil(w * 0.72)
  rect("#1a313b", x - w, y - h, w * 2, h + 1)
  rect("#3b525a", x - w + 1, y - h - 1, w * 2 - 2, h)
  rect("#6f8580", x - w + 1, y - h, w, h - 1)
  rect("#a9b392", x - w + 2, y - h - 1, w + roll(w), 1)
  rect("#455f56", x - w, y - 1, roll(w) + 1, 1)
}

const greens = [
  ["#0e2930", "#123535", "#195141", "#287352", "#509356", "#8fad58"],
  ["#0b2130", "#12313c", "#164450", "#20605a", "#408264", "#73a66a"],
  ["#0f272a", "#123831", "#235238", "#376e38", "#68933d", "#a6b649"]
]

function fir(p, x, y, h) {
  const { rect, oval, roll } = p
  const palette = greens[roll(3)]
  oval("#09182766", x + 6, y, h * 0.41, Math.ceil(h * 0.105))
  rect("#152534", x - 2, y - h / 2, 5, h / 2 + 1)
  rect("#77503a", x - 1, y - 6, 1, 6)
  for (let b = 0; b < 5; b++) {
    const width = Math.round(h * (0.325 - b * 0.05))
    const base = y - Math.floor(h * (0.105 + b * 0.166))
    const height = Math.round(h * (b === 4 ? 0.24 : 0.42))
    for (let d = -width; d <= width; d++) {
      const t = Math.abs(d / width)
      const foot = base - Math.round(4 * t) + roll(3) - Math.floor(Math.abs(d % 4) * 0.68)
      const crown = Math.round(base - height + (height - 7) * Math.pow(t, 0.83)) + roll(2)
      const shade = Math.min(4, Math.max(1, (d > 1 ? 1 : 2) + roll(2) + Math.floor(b / 3)))
      rect(palette[0], x + d, crown, 1, foot - crown + 2)
      rect(palette[1], x + d, crown, 1, foot - crown)
      rect(palette[shade], x + d, crown, 1, Math.floor((foot - crown) * 0.68) + roll(2))
      if (d < 1 || roll(3) === 0) rect(palette[Math.min(5, shade + 1)], x + d, crown, 1, roll(3) + 1)
    }
  }
}

function flowers({ rect, roll }, x, y) {
  const color = ["#f1cb65", "#c5c6e7", "#f5e7b6", "#ed8966"][roll(4)]
  for (let i = 0; i < 6; i++) {
    const u = x + roll(12),
      v = y + roll(5)
    rect("#24492f", u, v - 1, 1, 3)
    rect("#8ab447", u - 1, v, 1, 1)
    rect(color, u, v - 2, roll(2) + 1, 1)
  }
}

function landscape(p, ctx) {
  const { roll, rect, oval, light } = p
  const grass = ["#2b593c", "#336739", "#41763b", "#50853c", "#608c38", "#779941"]
  const dust = ["#7a5939", "#956b40", "#b2834b", "#c9985c", "#d7aa6e", "#e8bd7c"]
  const wave = Array.from({ length: 640 }, (_, x) => Math.sin(x * 0.08) * 3 + Math.sin(x * 0.036) * 5)
  for (let y = 0; y < 360; y += 2) {
    for (let x = 0; x < 640; x += 3) {
      const dx = Math.abs(x - 320)
      const dy = Math.abs(y - 180)
      const path = Math.abs(dy - dx * 0.383 + Math.sin((dx * Math.PI) / 128) * 6 + wave[x] * 0.43)
      const noise = Math.sin((x + y) * 0.038) + Math.cos(x * 0.054 - y * 0.089) + Math.sin((x - y) * 0.153) * 0.6
      const r = Math.hypot(dx, dy * 1.35)
      const road = path + noise * 2 + roll(4)
      let color
      if (r < 61 + roll(4) || road < 13)
        color = dust[Math.min(5, Math.max(0, Math.floor(4.5 + noise * 0.55 - road * 0.19) + roll(2)))]
      else if (road < 16) color = "#827437"
      else color = grass[Math.min(5, Math.max(0, Math.floor(2.4 + noise * 0.65) + roll(2)))]
      rect(color, x, y, 3, 2)
      if (!roll(4)) rect(roll(2) ? "#fbe79021" : "#2540312a", x, y, 1 + roll(4), 1)
    }
  }
  for (let i = 0; i < 5600; i++) {
    const x = roll(640),
      y = roll(360)
    const dx = Math.abs(x - 320),
      dy = Math.abs(y - 180)
    const path = Math.abs(dy - dx * 0.383 + Math.sin((dx * Math.PI) / 128) * 6 + wave[x] * 0.43)
    if (Math.hypot(dx, dy * 1.35) < 64) continue
    if (path < 15) {
      if (roll(4)) continue
      const width = roll(3) + 1
      rect("#83543888", x, y, width + 1, 2)
      rect("#f5cb8baa", x, y, width, 1)
    } else if (!roll(55)) flowers(p, x, y)
    else if (path < 24 && !roll(8)) stone(p, x, y, 2 + roll(3))
    else {
      rect("#1a442b77", x - 1, y, 4, 1)
      rect("#88a440", x, y - 2, 1, 2)
      rect(roll(4) ? "#6a9c33" : "#c3c750", x + 2, y - 1, 1, 1)
    }
  }
  light("#fff76c24", 232, 125, 179)
  light("#ffca5822", 435, 249, 150)
  for (let i = 0; i < 70; i++) {
    const x = roll(640),
      y = roll(360)
    if (Math.abs(Math.abs(y - 180) - Math.abs(x - 320) * 0.383) < 29 || Math.hypot(x - 320, y - 180) < 102) continue
    oval("#19383144", x, y, 14, 4)
    stone(p, x, y, 4 + roll(6))
    stone(p, x - 7, y + 2, 3)
    flowers(p, x + 2, y)
  }
  const forest = []
  for (let y = -10; y < 440; y += 10) {
    for (let x = -15; x < 665; x += 12) {
      const offset = wave[Math.max(0, Math.min(x, 639))] * 1.6
      if (y < 56 + offset || y > 351 + offset || x < 35 + Math.sin(y * 0.066) * 7 || x > 609 + Math.sin(y * 0.07) * 8) {
        forest.push([x + roll(11), y + roll(10), 30 + roll(35)])
      }
    }
  }
  for (const [x, y] of [
    [85, 48],
    [117, 59],
    [168, 60],
    [256, 71],
    [272, 64],
    [358, 80],
    [370, 75],
    [390, 70],
    [478, 65],
    [500, 70],
    [575, 56],
    [39, 180],
    [48, 195],
    [61, 213],
    [42, 206],
    [601, 202],
    [580, 197],
    [574, 183],
    [175, 331],
    [190, 343],
    [199, 335],
    [284, 327],
    [293, 319],
    [364, 343],
    [380, 335],
    [536, 335],
    [549, 326]
  ]) {
    forest.push([x, y, 36 + roll(19)])
  }
  forest.sort((a, b) => a[1] - b[1])
  const trees = Array.from({ length: 35 }, (_, i) => {
    const card = document.createElement("canvas")
    card.width = 72
    card.height = 80
    fir(painter(card.getContext("2d"), 4341 + i * 3674), 32, 70, 30 + i)
    return card
  })
  for (const [x, y, h] of forest) ctx.drawImage(trees[h - 30], x - 32, y - 70)
}

const ink = "#142237"
const stoneFace = ["#b8b2a1", "#d5c7aa", "#988f88", "#706d75", "#575869", "#45485d"]
function masonry(p, x, y, w, h) {
  const { rect, roll } = p
  rect(ink, x - 1, y - 1, w + 2, h + 2)
  rect("#514e58", x, y, w, h)
  for (let row = 0; row < h; row += 4) {
    for (let i = -(row % 8 ? 4 : 0); i < w; i += 8) {
      const l = Math.max(0, i)
      const span = Math.min(i + 8, w) - l
      const tone = l > w * 0.68 ? 3 : l > w * 0.45 ? 2 : 0
      rect(stoneFace[tone + roll(2)], x + l, y + row, span - 1, Math.min(h - row, 3))
      rect("#f4dbae77", x + l, y + row, span - 1, 1)
    }
  }
  rect("#34344a77", x, y, w, 3)
  rect("#262b3c55", x + w - 3, y, 3, h)
  rect("#20283877", x, y + h - 3, w, 3)
}
function roof({ rect, roll }, x, y, w, h) {
  for (let j = 0; j <= h; j++) {
    const span = Math.floor((j / h) * w) + 1
    const stripe = j % 4 === 0
    rect(ink, x - span - 1, y - h + j, span * 2 + 3, 3)
    rect(stripe ? "#22385e" : "#2e5282", x - span, y - h + j, span * 2 + 1, 1)
    rect(stripe ? "#335781" : "#4380ab", x - span, y - h + j, span, 1)
    rect("#83c0c6", x - span, y - h + j, Math.min(3, span), 1)
    if (span > 4) rect("#679bb9", x - span + roll(span), y - h + j, 2, 1)
    rect("#1b2b4a", x + Math.round(span * 0.68), y - h + j, Math.floor(span * 0.32), 1)
  }
  rect("#ecb553", x - 1, y - h - 2, 3, 3)
  rect("#fff2ac", x - 1, y - h - 2, 2, 1)
}
function windowSlit({ rect, light }, x, y) {
  rect(ink, x - 2, y, 5, 8)
  rect(ink, x - 1, y - 1, 3, 1)
  rect("#ee7d29", x - 1, y, 3, 6)
  rect("#fff598", x - 1, y + 1, 2, 4)
  rect("#e7d4a0", x - 3, y + 8, 7, 1)
  light("#ff9a3399", x, y + 3, 10)
}
function turret(p, x, y, w, h) {
  masonry(p, x - w, y - h, w * 2 + 1, h)
  masonry(p, x - w - 1, y - 4, w * 2 + 3, 5)
  masonry(p, x - w - 2, y - h, w * 2 + 5, 6)
  windowSlit(p, x - 2, y - h + 10)
  roof(p, x, y - h - 1, w + 4, w + 12)
}
function pennant({ rect }, x, y) {
  rect(ink, x, y, 9, 16)
  rect("#811c38", x + 1, y, 7, 17)
  rect("#dd3536", x + 1, y, 5, 16)
  for (let i = 0; i < 4; i++) rect("#d9a349", x + i, y + 16 + i, 9 - 2 * i, 1)
  rect("#ffde74", x + 4, y + 3, 1, 8)
  rect("#ffde74", x + 2, y + 5, 5, 2)
}
function castle(p) {
  const { oval, rect, roll } = p
  oval("#13232955", 325, 193, 53, 18)
  oval("#1b232999", 324, 192, 42, 15)
  for (let i = 0; i < 52; i++) {
    let a = (i / 52) * Math.PI * 2
    let x = 320 + Math.cos(a) * 48,
      y = 181 + Math.sin(a) * 31
    rect("#674e43", x - 3, y, 6, 4)
    rect(roll(3) ? "#b4a683" : "#d6bd90", x - 3, y, 6, 3)
  }
  masonry(p, 300, 142, 40, 44)
  turret(p, 320, 174, 13, 39)
  for (let x of [308, 325]) pennant(p, x, 152)
  masonry(p, 285, 171, 70, 23)
  for (let i = 0; i < 7; i++) masonry(p, 287 + 10 * i, 166, 6, 7)
  for (let x of [291, 349]) turret(p, x, 197, 9, 32)
  masonry(p, 307, 174, 26, 24)
  for (let i = 0; i < 3; i++) masonry(p, 307 + i * 10, 170, 6, 6)
  oval(ink, 320, 187, 9, 9)
  rect(ink, 311, 186, 19, 14)
  for (let i = -7; i <= 7; i++) {
    const top = 190 - Math.round(Math.sqrt(64 - i * i))
    rect(i % 3 ? "#8c4a31" : "#522b26", 320 + i, top, 1, 199 - top)
  }
  for (let y of [187, 195]) rect("#39202a", 313, y, 15, 2)
  rect("#eaaf50", 318, 190, 4, 3)
  for (let x of [303, 337]) windowSlit(p, x, 181)
}

export function paintValley() {
  const canvas = document.createElement("canvas")
  canvas.width = 640
  canvas.height = 360
  const ctx = canvas.getContext("2d")
  const p = painter(ctx, 23895)
  landscape(p, ctx)
  castle(p)
  return canvas
}

export function defense(ctx, site) {
  const p = painter(ctx, 187)
  const { rect, oval } = p
  const x = Math.round(site.x / 2),
    y = Math.round(site.y / 2)
  oval("#17213177", x + 2, y + 4, 25, 7)
  if (site.kind === "tower") {
    turret(p, x, y + 5, 10, 26)
    pennant(p, x + 1, y - 13)
  } else {
    for (let i = -3; i <= 3; i++) {
      const j = i * 7
      const k = i * Math.sign((x - 320) * (180 - y)) * 4
      rect(ink, x + k - 4, y + j - 10, 9, 18)
      for (let d = 0; d < 4; d++) rect(ink, x + k - d, y + j - 14 + d, d * 2 + 1, 1)
      rect("#814329", x + k - 3, y + j - 10, 7, 16)
      rect("#ca7f3c", x + k - 3, y + j - 10, 3, 15)
      rect("#ffce78", x + k - 2, y + j - 11, 4, 2)
      rect("#444257", x + k - 4, y + j - 4, 9, 3)
      rect("#9e9aa1", x + k - 3, y + j - 4, 6, 1)
    }
  }
}
