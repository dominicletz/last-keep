import { icon } from "./icons.js"

export const lands = ["Greenlands", "Frostlands", "Ashlands", "Drowned Kingdom", "Dark Citadel"]

const islands = [
  ["#426754", "#a9cf61", "#284441"],
  ["#55789c", "#e7fcff", "#adcfe4"],
  ["#9a4939", "#ffae3e", "#55333f"],
  ["#2d6c77", "#8ce1ca", "#243e59"],
  ["#593970", "#cf9bea", "#2c213e"]
]

function route(canvas, land, won) {
  const ctx = canvas.getContext("2d")
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const destination = won ? Math.min(land + 1, lands.length) : land
  const paint = (color, x, y, w, h) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  for (let i = 0; i < islands.length; i++) {
    const [base, bright, dark] = islands[i]
    const x = 20 + i * 38
    const y = 31 + (i % 2) * 3
    ctx.globalAlpha = i < destination ? 1 : 0.34
    if (i)
      for (let j = 0; j < 4; j++)
        paint(i < land || (won && i === land) ? "#ffe79b" : "#64748b", x - 25 + 4 * j, y - 2, 2, 1)
    for (let n = 0; n < 6; n++) paint(n % 2 ? dark : base, x - 12 + 2 * n, y + n, 24 - 4 * n, 1)
    paint(base, x - 14, y - 3, 28, 4)
    paint(bright, x - 13, y - 3, 26, 2)
    if (i === 4) {
      for (const u of [-7, 0, 7]) {
        const h = u === 0 ? 16 : 10
        paint(dark, x + u - 3, y - 3 - h, 6, h)
        paint(base, x + u - 3, y - 3 - h, 2, h)
        paint(bright, x + u - 1, y - 1 - h, 2, 3)
        paint(bright, x + u - 3, y - h - 4, 6, 1)
      }
    } else if (i === 3) {
      for (let j = 0; j < 3; j++) {
        paint(dark, x - 8 + j * 7, y - 12, 4, 10)
        paint(bright, x - 8 + j * 7, y - 11, 1, 7)
      }
      paint(base, x - 10, y - 14, 22, 3)
      paint(bright, x - 10, y - 14, 22, 1)
      paint("#5cb6dd", x - 14, y - 4, 28, 2)
      paint("#b9f4f3", x - 7, y - 1, 8, 1)
    } else {
      for (const dir of [-1, 1]) {
        const u = x + dir * 5
        const height = dir === 1 ? 12 : 9
        for (let l = 0; l < height; l++) {
          const w = i === 0 ? (l % 4) + 1 + Math.floor(l / 4) : Math.floor(l * 0.68) + 1
          paint(i !== 0 && l < 4 ? bright : base, u - w, y - height + l - 3, w, 1)
          paint(i === 1 && l < 3 ? bright : dark, u, y - height + l - 3, w, 1)
        }
      }
      if (i === 2) {
        paint(bright, x + 2, y - 15, 6, 1)
        for (let l = 0; l < 7; l++) paint(bright, x + 3 - Math.floor(l / 3), y - 14 + l, 1, 1)
      }
    }
    if (i + 1 < destination || (won && i + 1 === land)) {
      paint("#f3cc77", x - 11, y - 15, 1, 12)
      paint("#ed604c", x - 10, y - 15, 5, 3)
    }
  }
  ctx.globalAlpha = 1
  const end = land === lands.length
  const mark = icon(won ? (end ? "crown" : "ship") : "keep")
  const destX = 20 + (destination - 1) * 38
  ctx.drawImage(mark, destX - 8, 0, 16, 16)
  if (!won) {
    for (let k = 0; k < 12; k++) {
      paint("#ef644b", Math.round(destX - 10 + k * 1.6), 2 + k, 3, 2)
      paint("#ef644b", Math.round(destX + 8 - k * 1.6), 2 + k, 3, 2)
    }
  }
}

export function showOutcome(view) {
  const dialog = document.querySelector("#end")
  const restart = dialog.querySelector("#restart")
  const won = view.phase === "won"
  const next = lands[view.land]
  let title, description, action
  if (won) {
    title = next ? view.landName + " liberated" : "The five lands are free"
    description = next
      ? "Sail with your party and keep your upgrades, or stay to explore."
      : "Your party has freed the Dark Citadel. A new campaign starts everyone in Greenlands without upgrades."
    action = next ? "Sail to " + next : "New campaign"
  } else {
    title = "Keep fallen"
    const best = Math.max(view.wave, Number(localStorage.getItem("bestNight")) || 0)
    localStorage.setItem("bestNight", best)
    description = "Night " + view.wave + " · " + view.kills + " slain · Best night " + best
    action = "Fight again"
  }
  dialog.querySelector("h2").textContent = title
  dialog.querySelector("p").textContent = description
  dialog.querySelector("#stay").hidden = !won
  restart.setAttribute("aria-label", action)
  restart.querySelector("span").textContent = action
  restart.querySelector("canvas")?.remove()
  restart.prepend(icon(won && next ? "ship" : "restart"))
  route(dialog.querySelector("canvas#route"), view.land, won)
  dialog.oncancel = (e) => {
    if (!won) e.preventDefault()
  }
  dialog.showModal()
}
