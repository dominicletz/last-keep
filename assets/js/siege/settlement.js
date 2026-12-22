function logs(ctx, x, y, width, count, box) {
  if (!width || !count) return
  const n = Math.min(width, count)
  for (let j = 0; j < 4; j++) {
    const left = x + j * 4 + 4
    const top = y - 10 - j * 2
    box(ctx, "#30212c", left, top, n * 12 + 2, 14)
    box(ctx, "#82432a", left, top + 2, n * 12, 10)
    box(ctx, "#b16b3f", left, top + 2, n * 12, 5)
    box(ctx, "#e49b62", left, top + 2, n * 12, 2)
  }
  for (let i = 0; i < n; i++) {
    box(ctx, "#633330", x + i * 12 + 12, y - 12, 4, 2)
    box(ctx, "#633330", x + i * 12 + 16, y - 14, 4, 2)
  }
  logs(ctx, x + 6, y - 8, width - 1, count - n, box)
  for (let i = 0; i < n; i++) {
    const a = x + i * 12
    box(ctx, "#30212c", a + 2, y - 10, 8, 14)
    box(ctx, "#30212c", a, y - 8, 12, 10)
    box(ctx, "#d98a42", a + 2, y - 6, 8, 6)
    box(ctx, "#f7b443", a + 4, y - 8, 4, 10)
    box(ctx, "#ffe0a2", a + 2, y - 6, 8, 4)
    box(ctx, "#fff4bf", a + 4, y - 8, 4, 2)
    box(ctx, "#a76132", a + 4, y - 6, 4, 4)
    box(ctx, "#f7b443", a + 6, y - 6, 2, 2)
  }
}

function ore(ctx, x, y, box) {
  box(ctx, "#142237", x - 8, y - 8, 16, 10)
  box(ctx, "#142237", x - 6, y - 12, 12, 4)
  box(ctx, "#7086a1", x - 6, y - 8, 12, 8)
  box(ctx, "#aac2cb", x - 6, y - 8, 8, 6)
  box(ctx, "#e4ece1", x - 4, y - 10, 8, 4)
  box(ctx, "#fffdeb", x - 4, y - 10, 4, 2)
  box(ctx, "#465371", x + 2, y - 2, 4, 2)
  box(ctx, "#4ccae0", x - 4, y - 6, 4, 4)
  box(ctx, "#e7ffff", x - 4, y - 6, 2, 2)
}

function wagon(ctx, x, y, w, box) {
  box(ctx, "#142237", x - w, y - 14, w * 2, 16)
  box(ctx, "#465371", x - w + 2, y - 12, w * 2 - 4, 12)
  box(ctx, "#7086a1", x - w + 2, y - 12, w * 2 - 4, 6)
  box(ctx, "#aac2cb", x - w, y - 14, w * 2, 2)
  for (const sign of [-1, 1]) {
    const u = x + sign * (w - 8)
    box(ctx, "#142237", u - 4, y - 6, 8, 12)
    box(ctx, "#142237", u - 6, y - 4, 12, 8)
    box(ctx, "#82432a", u - 4, y - 4, 8, 8)
    box(ctx, "#ffe0a2", u - 2, y - 2, 4, 4)
    box(ctx, "#e4ece1", u - 2, y - 10, 4, 2)
  }
}

export function stockpiles(ctx, { wood, stone }, t, { box, oval }) {
  oval(ctx, 470, 374, 42, 8, "#14223780")
  box(ctx, "#291528", 432, 368, 68, 8)
  box(ctx, "#b16b3f", 434, 370, 64, 4)
  logs(ctx, 436, 368, 5, wood, box)
  for (const x of [430, 496]) {
    box(ctx, "#291528", x, 354, 8, 24)
    box(ctx, "#b16b3f", x + 2, 356, 4, 20)
    box(ctx, "#ffe0a2", x + 2, 356, 4, 2)
    box(ctx, "#7086a1", x + 2, 368, 4, 4)
  }

  oval(ctx, 810, 374, 39, 8, "#14223780")
  box(ctx, "#291528", 772, 354, 76, 8)
  box(ctx, "#b16b3f", 774, 356, 72, 4)
  for (let row = 0; row < 3 && stone > 0; row++) {
    const n = Math.min(stone, 4 - row)
    for (let j = 0; j < n; j++) ore(ctx, 810 - (n - 1) * 7 + j * 14, 362 - row * 10, box)
    stone -= n
  }
  wagon(ctx, 810, 374, 32, box)
}

function sparks(ctx, x, y, t, color, box) {
  for (let i = 0; i < 7; i++) {
    const h = (i * 17 + t * 0.021) % 46
    const u = x + Math.sin(i * 83 + t * 0.002) * 21
    const v = y - h
    box(ctx, color, u, v, 3, 3)
    if (h > 18 && h < 28) {
      box(ctx, "#fffad8", u - 2, v + 1, 7, 1)
      box(ctx, "#fffad8", u + 1, v - 2, 1, 7)
    }
  }
}

export function animatePlace(ctx, { kind, x, y, claimed }, t, { box, oval, light }) {
  const pulse = Math.sin(t * 0.003 + x)
  if (kind === "mine") {
    const cart = y + (claimed ? 15 : 2 + pulse * 7)
    if (!claimed) {
      ore(ctx, x - 5, cart - 13, box)
      ore(ctx, x + 5, cart - 13, box)
      sparks(ctx, x + 48, y - 25, t, "#8cdff7", box)
    } else {
      box(ctx, "#f5ad48", x - 16, y - 27, 5, 9)
      light(ctx, x - 14, y - 21, 22 + 7 * pulse, "#ffaf3cad")
      box(ctx, "#fff1bd", x - 15, y - 27 + pulse * 2, 3, 4)
    }
    wagon(ctx, x, cart, 16, box)
  } else if (kind === "village") {
    logs(ctx, x - 48, y + 9, 3, claimed ? 6 : 1, box)
    if (!claimed) {
      ore(ctx, x + 7, y + 14 + pulse * 3, box)
      ore(ctx, x + 23, y + 14 + pulse * 3, box)
      light(ctx, x + 15, y + 10, 34, "#aae8ff55")
    } else {
      for (let i = 0; i < 7; i++) {
        const rise = (i * 7 + t * 0.017) % 47
        const u = x + 24 + rise * 0.4 + Math.sin(i + t * 0.001) * 3
        box(ctx, "#ffedd857", u, y - 67 - rise, 6 + rise * 0.2, 7)
      }
      light(ctx, x + 17, y - 5, 45 + pulse * 4, "#ffc5617a")
      for (let i = 0; i < 7; i++) {
        box(ctx, "#42dfac", x + 49 + i * 4, y - 74 + Math.sin(i * 0.6 - t * 0.006) * 2, 4, 3)
      }
    }
  } else {
    const shrine = kind === "shrine"
    const color = shrine ? "#87ffc8" : "#ffd878"
    if (!claimed) {
      light(ctx, x, y - 36, 55 + pulse * 10, color + "66")
      sparks(ctx, x, y - 19, t, color, box)
    } else {
      for (const sign of [-1, 1]) {
        const u = x + sign * 36
        const v = y - (shrine ? 60 : 48)
        box(ctx, color, u - 3, v + 3 * pulse, 6, 6)
        light(ctx, u, v, 19, color + "99")
      }
    }
    if (shrine) oval(ctx, x, y + 7, 41 + pulse * 10, 11 + pulse * 4, null, "#8fffc890")
  }
}
