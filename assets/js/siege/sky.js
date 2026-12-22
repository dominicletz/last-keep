import { icon } from "./icons.js"

const sun = icon("sun")
const moon = icon("moon")
const skies = {
  dawn: ["#515083", "#fd9c66", "#ffe29a"],
  day: ["#206099", "#5cb1d7", "#ffedbb"],
  dusk: ["#442962", "#de664b", "#ffbc63"],
  night: ["#0b1236", "#454c83", "#8880a8"]
}

export function paintClock(clock, sky) {
  const x = sky.night ? 37 : Math.round(14 + sky.sun * 51)
  if (clock.dataset.sky === sky.stage && Number(clock.dataset.x) === x) return
  clock.dataset.sky = sky.stage
  clock.dataset.x = x
  clock.dataset.icon = sky.night ? "moon" : "sun"
  const ctx = clock.querySelector("canvas").getContext("2d")
  ctx.imageSmoothingEnabled = false
  const gradient = ctx.createLinearGradient(0, 0, 0, 32)
  skies[sky.stage].forEach((color, i) => gradient.addColorStop(i / 2, color))
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 80, 36)
  if (sky.night) {
    for (let i = 0; i < 17; i++) {
      ctx.fillStyle = i % 2 ? "#fff6b8" : "#ceeaff"
      ctx.fillRect((i * 43) % 80, 5 + ((i * 31) % 16), 1, 1)
    }
  }
  const elevation = sky.night ? 1 : Math.sin(sky.sun * Math.PI)
  ctx.drawImage(sky.night ? moon : sun, x - 10, 14 - Math.round(elevation * 11), 20, 20)
  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = sky.night ? "#20274e" : "#4e465c"
    ctx.fillRect(i, Math.round(25 + 4 * Math.sin(i / 7) + 2 * Math.cos(i * 0.6)), 1, 19)
    ctx.fillStyle = "#141a31"
    ctx.fillRect(i, Math.round(30 + 2 * Math.sin(i / 7)), 1, 14)
  }
  for (const i of [6, 12, 19, 52, 65, 72]) {
    const top = 19 + ((i * 31) % 9)
    for (let j = 0; j < 5; j++) ctx.fillRect(i - j, top + j * 2, 1 + j * 2, 4)
  }
}

export function shadeValley(ctx, view, sky, { box, light }) {
  ctx.save()
  ctx.translate(view.x, view.y)
  if (sky.night) box(ctx, "#10164b9e", 0, 0, 1280, 720)
  else {
    const x = 170 + sky.sun * 940
    light(ctx, x, 66, 646, "#ffed9325")
    light(ctx, 1280 - x, 548, 490, "#ffbd6815")
    if (sky.dawn) {
      ctx.globalAlpha = sky.dawn
      box(ctx, "#845d9342", 0, 0, 1280, 720)
      light(ctx, 30, 60, 890, "#ffb56f8b")
    }
    if (sky.dusk) {
      ctx.globalAlpha = Math.sin(sky.dusk * Math.PI)
      box(ctx, "#bb513337", 0, 0, 1280, 720)
      light(ctx, 1250, 60, 890, "#ffa237a8")
      ctx.globalAlpha = sky.dusk ** 2
      box(ctx, "#17184499", 0, 0, 1280, 720)
    }
  }
  ctx.globalAlpha = 1
  const shade = ctx.createRadialGradient(640, 360, 235, 640, 360, 735)
  shade.addColorStop(0, "#09072700")
  shade.addColorStop(1, sky.night ? "#0b0821ce" : "#0b192091")
  box(ctx, shade, 0, 0, 1280, 720)
  ctx.restore()
}

export function shadow(ctx, sky, x, y, height, radius) {
  if (sky.night) return
  const reach = 1 - 2 * sky.sun
  ctx.save()
  ctx.translate(x, y)
  ctx.transform(1, 0, reach, 0.35, 0, 0)
  ctx.fillStyle = "#12122c42"
  ctx.beginPath()
  ctx.ellipse(0, height * 0.43, radius, height * 0.55, 0, 0, 2 * Math.PI)
  ctx.fill()
  ctx.restore()
}
