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

function fir(p, x, y, h, foliage) {
  const { rect, oval, roll } = p
  const palette = foliage || greens[roll(3)]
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

const regions = [
  {
    turf: ["#2b593c", "#336739", "#41763b", "#50853c", "#608c38", "#779941"],
    water: "#287b82",
    foam: "#6dccbb",
    leaf: "#b7c54b"
  },
  {
    turf: ["#5785a1", "#7ca3bd", "#9bbfd6", "#b1d3e2", "#c8dfef", "#dceff6"],
    water: "#418eb6",
    foam: "#bdfeff",
    leaf: "#f2ffff",
    fir: ["#182d45", "#214364", "#376279", "#6f9cab", "#afced2", "#eef5fc"]
  },
  {
    turf: ["#443440", "#54363d", "#6c3e3a", "#884d39", "#9c5535", "#b6703a"],
    water: "#ce4223",
    foam: "#ffc451",
    leaf: "#ffa533",
    fir: ["#271c31", "#412332", "#731f24", "#ae3f24", "#e26a23", "#ffae3e"]
  },
  {
    turf: ["#133b4b", "#185863", "#1f6b6c", "#35837b", "#509780", "#7fad87"],
    water: "#1d4e77",
    foam: "#6ecbcc",
    leaf: "#aacc8b",
    fir: ["#0d2038", "#103451", "#145059", "#23746e", "#358f79", "#84c88c"]
  },
  {
    turf: ["#322238", "#392a4e", "#45345c", "#58426c", "#6b5282", "#795a8b"],
    water: "#291d4b",
    foam: "#a678db",
    leaf: "#d480ee",
    fir: ["#130f29", "#201837", "#2e2453", "#422969", "#753580", "#b558a7"]
  }
]

export function roadOffset(x) {
  const dx = Math.abs(x - 320)
  return (
    dx * 0.383 +
    Math.max(0, dx - 256) * 0.24 -
    Math.sin((dx * Math.PI) / 128) * 6 -
    Math.sin(x * 0.08) * 1.3 -
    Math.sin(x * 0.036) * 2
  )
}

function landscape(p, ctx, land, seed) {
  const { roll, rect, oval, light } = p
  const region = regions[land - 1]
  const dust = ["#7a5939", "#956b40", "#b2834b", "#c9985c", "#d7aa6e", "#e8bd7c"]
  const phase = seed % 100
  const road = Array.from({ length: 2048 }, (_, i) => roadOffset(i - 704))
  const stream = Array.from(
    { length: 1280 },
    (_, i) => 472 + Math.sin(i * 0.029 + phase) * 21 + Math.cos(i * 0.013) * 29
  )
  const path = (x, y) => Math.abs(Math.abs(y - 180) - road[x + 704])
  const bank = (x, y) => Math.abs(Math.abs(x - 320) - stream[y + 460]) - (land === 4 ? 47 : 21)
  const shade = (n) => Math.min(5, Math.max(0, Math.floor(n)))
  const image = ctx.createImageData(2048, 1280)
  const pixels = new Uint32Array(image.data.buffer)
  const pixel = (hex) =>
    new Uint32Array(
      new Uint8Array([
        ...hex
          .slice(1)
          .match(/../g)
          .map((pair) => parseInt(pair, 16)),
        255
      ]).buffer
    )[0]
  const soil = dust.map(pixel)
  const meadow = region.turf.map(pixel)
  const river = [region.water, region.foam, "#aa936e"].map(pixel)
  for (let y = -460; y < 820; y += 2) {
    let i = (y + 460) * 2048
    for (let x = -704; x < 1344; x += 4) {
      const noise = Math.sin((x + y) * 0.038) + Math.cos(x * 0.054 - y * 0.089) + Math.sin((x - y) * 0.153) * 0.6
      const water = bank(x, y) + noise * 1.5
      const trail = path(x, y) + noise * 2 + roll(4)
      let color
      if (water < 4) {
        color = river[water < -2 ? 0 : water < 0 ? 1 : 2]
      } else {
        const keep = (x - 320) ** 2 + ((y - 180) * 1.35) ** 2 < 3900
        color =
          keep || trail < 14
            ? soil[shade(4.5 + noise * 0.55 - trail * 0.19 + roll(2))]
            : meadow[shade(2.4 + noise * 0.65 + roll(2))]
      }
      pixels[i++] = color
      pixels[i++] = color
      pixels[i++] = color
      pixels[i++] = color
    }
    pixels.copyWithin(i, i - 2048, i)
  }
  ctx.putImageData(image, 0, 0)
  for (let i = 0; i < 36000; i++) {
    const x = roll(2048) - 704,
      y = roll(1280) - 460
    if (bank(x, y) < -1) rect("#e7fff941", x, y, 3 + roll(7), 1)
    else rect(roll(2) ? "#fbe79030" : "#2540312a", x, y, 1 + roll(4), 1)
  }
  for (let i = 0; i < 50000; i++) {
    const x = roll(2048) - 704,
      y = roll(1280) - 460
    if (bank(x, y) < 2 || (x - 320) ** 2 + ((y - 180) * 1.35) ** 2 < 3900) continue
    const d = path(x, y)
    if (d < 15) {
      const w = roll(3) + 1
      rect("#83543888", x, y, w + 1, 2)
      rect("#f5cb8baa", x, y, w, 1)
    } else if (!roll(55)) flowers(p, x, y)
    else if (!roll(120)) {
      stone(p, x, y, 4 + roll(7))
      stone(p, x - 7, y + 2, 3)
    } else {
      rect("#17332865", x - 1, y, 4, 1)
      rect(region.leaf, x, y - 2, 1, 2)
      rect(roll(3) ? "#0e273777" : region.leaf, x + 2, y - 1, 1, 1)
    }
  }
  for (const sign of [-1, 1]) {
    for (let x = -480; x < 1120; x += 5) {
      const y = Math.round(180 + sign * road[x + 704])
      if (bank(x, y) > 12) continue
      rect("#261e2b", x, y - 13, 5, 30)
      rect("#643c2d", x, y - 12, 5, 26)
      rect(roll(3) ? "#bf7644" : "#c88a50", x, y - 11, 4, 24)
      rect("#ecb16a", x, y - 11, 4, 2)
      if (x % 20 === 0)
        for (const edge of [y - 12, y + 13]) {
          rect("#30182d", x, edge - 8, 5, 10)
          rect("#fdcb74", x, edge - 8, 4, 3)
        }
    }
  }
  light("#fff76c24", 232, 125, 179)
  light("#ffca5822", 435, 249, 150)
  const trees = Array.from({ length: 35 }, (_, i) => {
    const card = document.createElement("canvas")
    card.width = 72
    card.height = 80
    fir(painter(card.getContext("2d"), 4341 + i * 3674), 32, 70, 30 + i, region.fir)
    return card
  })
  for (let y = -460; y < 820; y += 12)
    for (let x = -704; x < 1344; x += 14) {
      const dx = Math.abs(x - 320),
        dy = Math.abs(y - 180)
      if ((dx < 280 && dy < 143) || path(x, y - 20) < 38 || bank(x, y) < 6) continue
      const thicket = Math.sin(x * 0.042 + phase) + Math.sin(y * 0.075 + x * 0.01) + Math.cos((y - x) * 0.019)
      if (thicket < 0.56 && roll(28)) continue
      ctx.drawImage(trees[roll(35)], x - 32 + roll(12), y - 70 + roll(10))
    }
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

export function paintValley(land = 1, seed = 23895) {
  const canvas = document.createElement("canvas")
  canvas.width = 2048
  canvas.height = 1280
  const ctx = canvas.getContext("2d")
  ctx.translate(704, 460)
  const p = painter(ctx, seed)
  landscape(p, ctx, land, seed)
  castle(p)
  for (const x of [-704, 1334]) {
    masonry(p, x, -460, 10, 1280)
    for (let y = -460; y < 820; y += 24) masonry(p, x, y, 10, 9)
  }
  for (const y of [-460, 810]) {
    masonry(p, -704, y, 2048, 10)
    for (let x = -704; x < 1344; x += 24) masonry(p, x, y, 10, 9)
  }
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

export function monument(kind, claimed) {
  const sprite = document.createElement("canvas")
  sprite.width = 108
  sprite.height = 88
  const ctx = sprite.getContext("2d")
  ctx.translate(54, 73)
  const p = painter(ctx, 307)
  const { rect, oval, roll, light } = p
  oval("#11183455", 4, 1, 44, 12)
  oval("#534636", 0, 1, 41, 10)
  oval("#827256", 0, 0, 39, 9)
  for (let i = 0; i < 24; i++) {
    const a = (2 * Math.PI * i) / 24
    rect(roll(2) ? "#ad9c7e" : "#94806d", Math.cos(a) * 38 - 2, Math.sin(a) * 9, 5, 2)
  }
  oval("#37273199", 0, -1, 35, 9)
  if (kind === "village") {
    for (const [x, y] of [
      [-17, -6],
      [18, -9],
      [2, 4]
    ]) {
      rect(ink, x - 12, y - 17, 25, 18)
      rect("#c4a06f", x - 11, y - 13, 22, 13)
      rect("#442a2c", x - 4, y - 8, 6, 9)
      rect("#936039", x - 3, y - 7, 4, 8)
      for (let j = 0; j < 14; j++) {
        rect("#442531", x - j - 3, y + j - 29, j * 2 + 5, 3)
        rect(claimed ? "#c44232" : "#795643", x - j - 2, y + j - 29, j * 2 + 3, 1)
        rect(claimed ? "#ea813a" : "#cea05f", x - j - 2, y + j - 29, j + 2, 1)
      }
      for (let j = 1; j <= 4; j++) rect("#3b233466", x - j * 3 - 1, y - 16 - j * 3, j * 6 + 2, 1)
      for (const post of [-10, -6, 9]) rect("#59352d", x + post, y - 13, 1, 13)
      rect("#382532", x + 5, y - 9, 5, 6)
      if (claimed) {
        rect("#ffc34d", x + 6, y - 8, 3, 4)
        light("#ff9a3399", x + 7, y - 6, 9)
      }
    }
    if (claimed) turret(p, -29, 1, 7, 26)
  } else if (kind === "gate") {
    for (let i = 0; i < 13; i++) stone(p, -32 + roll(64), roll(9) - 4, 3 + roll(6))
    if (!claimed) {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 13; i++) {
          const x = side * (21 + Math.round(9 * Math.sin(i * 0.25)))
          const y = -i * 4
          rect("#170f28", x - 6, y - 6, 13, 9)
          rect("#392138", x - 5, y - 5, 11, 6)
          rect("#763444", x - 5, y - 5, 10, 1)
          rect("#cb3c45", x - side * 5, y - 5, 2, 6)
          if (i % 2 === 0) rect("#fc924c", x - 1, y - 4, 2, 3)
        }
        for (let j = 0; j < 16; j++)
          rect("#25152f", side * (32 + Math.round(j * 0.5)) - 4 + (j >> 2), -25 - j, 9 - 2 * (j >> 2), 1)
      }
      for (let i = 0; i < 23; i++) {
        rect("#24162c", -i - 2, i - 68, i * 2 + 4, 2)
        rect("#613045", -i - 2, i - 68, 3, 1)
      }
      oval("#e44239", 0, -56, 6, 4)
      oval("#ffcf62", 0, -56, 3, 3)
      rect("#6f1938", -1, -59, 2, 6)
    }
  } else if (kind === "mine") {
    for (let j = 0; j < 26; j++) stone(p, roll(58) - 29, -roll(15), 6 + roll(9))
    oval("#121627", 0, -10, 13, 11)
    rect("#121627", -13, -11, 27, 11)
    for (const x of [-15, 13]) {
      rect("#402335", x - 2, -21, 6, 24)
      rect("#b4683d", x, -21, 3, 23)
      rect("#f2b274", x, -19, 1, 19)
    }
    rect("#45212d", -20, -24, 42, 6)
    rect("#ce8752", -19, -23, 40, 3)
    for (const x of [-6, 6]) rect("#d3b897", x, -6, 2, 16)
    for (const y of [0, 4, 8]) rect("#694934", -8, y, 17, 2)
    if (!claimed)
      for (let j = 0; j < 10; j++) {
        const x = 17 + roll(12),
          y = -9 - roll(9)
        rect("#4ccae0", x, y, 4, 5)
        rect("#e7ffff", x, y, 2, 4)
      }
  } else {
    for (const x of [-22, 16]) {
      const h = kind === "shrine" ? 25 : 14 + roll(21)
      masonry(p, x, -h, 7, h)
      masonry(p, x - 2, -h, 11, 5)
      masonry(p, x - 2, -3, 11, 5)
    }
    masonry(p, -13, -5, 27, 9)
    masonry(p, -9, -11, 19, 6)
    if (kind === "shrine") {
      masonry(p, -28, -31, 57, 6)
      roof(p, 0, -32, 32, 14)
    } else {
      for (let i = 0; i < 12; i++) stone(p, roll(44) - 22, roll(6), 3)
    }
    if (!claimed) {
      const color = kind === "shrine" ? "#8bffdf" : "#ffcd56"
      for (let i = -6; i <= 6; i++) {
        const span = Math.round((6 - Math.abs(i)) * 0.7)
        rect(color, -span, -18 + i, 2 * span + 1, 1)
        rect("#fffeda", -span, -18 + i, span, 1)
      }
      light(color + "b0", 0, -18, 18)
    }
  }
  if (claimed) {
    rect("#30233b", 23, -39, 2, 40)
    rect("#258782", 25, -38, 15, 12)
    rect("#55e6bd", 25, -38, 15, 2)
    rect("#edffd0", 30, -33, 6, 2)
    rect("#edffd0", 32, -35, 2, 6)
  }
  return sprite
}
