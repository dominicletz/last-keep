import { keep } from "./signals.js"

const palette = {
  x: "#131426",
  n: "#29304c",
  u: "#465371",
  i: "#7086a1",
  s: "#aac2cb",
  p: "#e4ece1",
  w: "#fffdeb",
  t: "#633330",
  d: "#82432a",
  o: "#b16b3f",
  c: "#e49b62",
  e: "#efbe79",
  f: "#ffe0a2",
  y: "#ffcf53",
  a: "#e6932c",
  b: "#24547e",
  B: "#3e9abf",
  C: "#75ffff",
  h: "#205241",
  g: "#408454",
  l: "#96c555",
  r: "#761f3b",
  D: "#a32840",
  R: "#dd3941",
  F: "#ff6243",
  P: "#ff9c6a"
}

function sprite(grid) {
  const rows = grid.trim().split("\n")
  const center = Math.floor(Math.max(...rows.map((row) => row.length)) / 2)
  return rows.flatMap((row, y) =>
    Array.from(row.matchAll(/([^.])\1*/g), (run) => ({
      color: palette[run[1]],
      x: (run.index - center) * 2,
      y: y * 2,
      width: run[0].length * 2
    }))
  )
}

function stamp(ctx, art, x, y, facing, box) {
  for (const p of art) box(ctx, p.color, x + (facing > 0 ? p.x : -p.x - p.width), y + p.y, p.width, 2)
}

const straw = sprite(`
.....xxxxxx
....xfyyyyaax
...xfyyyaaaax
...xRRRRRRrrx
.xxyyffyyyyyaaxx
xfyyyyyaaaaaaaax
.xxxtoodttoottx
...xttcfffffcx
...xtcfxcffxfx
...xtcfffcffcx
....xtcceeccx
...xbBbyyybbx
...xbBCBBsBbx
...xbbBBBBbbx
...xtddayddtx
...xxxxxxxxxx`)

const scarf = sprite(`
......xxxxxx
....xxPFFFFRxx
...xPFFFFRRRRrx
...xFFRRRRRrrxx
..xrRrrrrtttttx
.xxrrttodooottx
xRRrxtodootftcx
xRrxxtcfffffcx
.xxxtcfxcffxfx
...xtceffcffcx
...xttceeecctx
...xhlgfffghx
...xglgfwfggx
...xgggefeghx
...xhggcecghx
...xxxxxxxxxx`)

const log = sprite(`
..xxxxxxxxxxxx
.xccceeecccfyax
.xoooodooodfeox
.xddotddddoyyax
.xxfttttttxfcx
..xx.......xx`)

const stone = sprite(`
......xxxxx
...xxxppppisx
..xswpsssiuix
.xipsCCsiuuux
.xuissiuuuux
.xxfcttttxfcx
..xx.......xx`)

const airship = sprite(`
....................................xxxxxxxxxxxxxxxxx
..............................xxxxxxwrPPPPPPPPPPPPPrwxxxxxx
..........................xxxxwwwwwwwrPPPffffffPPPPrwwwwwwwxxxx
........................xxxPawwwwwwwwrPffPPPPPPPPPPrwwwwwwwwaPxxx
xxxxxxxx.............xxxPPPPawwwwwwwrPPPPPPPPPPPPPPPrwwwwwwwaPPPFxxx
xwfffayyxxxx.......xxPFFFfffwwwwwwwwrFFFFFFFFFFFFFFFrwwwwwwwwaFFFFFFxx
.xyyyyyrRRRrxxx..xxPFFFfPFFawwwwwwwwrFFFFFFFFFFFFFFFrwwwwwwwwaFFFFFFFFxx
.xaaaRRRFFFRRrrxxxtFFFFPFFFawwwwwwwwrFFFFFFxxxFFFFFFrwwwwwwwwaFFFFFFFFtxx
..xtRRRFFRRRRRrxwtFFFFFFFFFawwwffwwwrFFFFFxyfyxFFFFFrwwwwwwwwaFFPPFFFFFtfx
..xrrFRRRRrrryxwwtFFFFFFFFFawffwwwwwrFFFFFxyfyxFFFFFrwwwwwwwwaPPFFFFFFFteex
...xRRRrrrayyxwwwtFFFFFFFFFawfwwwwwwrFxyxFxyfyxFxyxFrwwwwwwwwaFFFFFFFFFteeex
...xrrraayffxwwwwtFFFFFFFFawwwwwwwwwrFxyyyyyyyyyyyxFrwwwwwwfffaFFFFFFFRteeeex
....xyyffyaxxxwwwtFFFFFFFFawwwwwwwwwrFxayyafffayyaaxrwwwwfffffaFFFFFFRRteeexxx
....xyaaadoxfxfftFFFFFFFFFawwwwwwwwwrFFxxyfwwwfyxxFFrwwfffffffaFFFFRRRRRteexyx
....xddddoxyyxfftFFFFFFFFFawwwwwwwwwrxxyyfwwwwwfyyxxrfffffffffaFFFRRRRRRteexfyx
.....xtttxxyaxfftFFFFFFFFFawwwwwwwxxyyyyfwwfffwwfyyyyxxfffffffaFRRRRRRRRtecxfyax
.........xyyaxyxtFFFFFFFFFawwwwwwwwxxaayyfwwwwwfyyaaxxffffffffaRRRRRRRRRtxyxyyyaxx
.........xfyaxfyxFFFFFFFFFafffffffffrxxxayfwwwfyaxxxrffffffffeaRRRRRRRRDxyfxyyywfxx
.......xxxyyaxwaxFFFFFFFFFxyxfffffffrFFxyyafffayyxFFrffffffexyxRRRRRRRDDxawxayaaxx
......xcaxaadxyxtFFFFFFFFxyfyxffffffrFxayxyyfyyxyaxFrffffeexyfyxRRRRRDDDtxyxaadx
......xottxadxxtyFFFFFFFFxawaxffffffrFxxFFxyfyxFFxxFrfeeeeexawaxRRRDDDDDytxxadtx
.....xtorRxdtxeetyRRFFFFFFxyxfffffffrFFFFFxyyxFFFFFFreeeeeeexyxRRDDDDDDytccxdtx
....xtrRRFrxxxeextyRRRRFyytxtyfffffftFFFFFyxaxyFRRRRteeeeeeytxtyyDDDDDytxooxtx
....xrRFFRrxeeeeextyyRyyttteftyyfffftFFFyytxRRtyyRRRteeeeyyteetttyyDyytxooootx
...xrrFFRryyxeeeexRttyttRRteeettyyeetRyyttRRRRRttyyRteeyyttecctDDttyttrxoootx
..xrRFFRryyaxxeeexRRRtRRRRRteeeettyyyyttRRRRRRRRRttyyyytteccctDDDDDtDrrxootx
..xRFRRryyax.xxcexRRRRRRRRRteeeeeettttRRRRRRRRRRRRRtttteccccctDDDDDrrrrxotx
.xRRRryyaxx..xfxcxRRRRRRRRRtefeeeeeetRRRFRRRRRRRRRRFtcccccccctRDDDrrrrrxtx
xrraayaxx....xftxxxDDDRRRRRteeeeeeeetRRRRRRRRRRRRRDDtcccccccctDDrrrrrrxxx
xyyyaxx.......xftxxDDDDDDDRteeeeeeeetRRRRRRRRRRDDDDDtcccccccctrrrrrrrrxxt
xxxxx........xxxt..xxDDDDDRtccceeeeetFRRRDDDDDDDRDDDtcccccceotrrrrrrxxft
............xwyax..x.xxxDDDDtccccccctDxxxxxxDDDDDxxDtcccccootrrrrxxx.xft
.............xyxft...t..xxxDtcccccccxxyyyyffffffffyyxxccooootrxxx...xft
.............xoxft...t....xxxxttttxxyaayyyyyyyyyyaaaayxxtttxxxxt....xft
.............xoxft...t........xxxxxtaaddoodooooddddddttxxxx...t.....xft
.............xoxxft...t........xft.xxxxxxxxyyyxxxxxxxxxxft....t....xft
.............xoxxft...t........xft........xffyxt......xft.....t....xft
.............xoxxft...t........xft........xayaxt......xft.....t....xft
.............xox.xft..txxxxxxxxxxxxxx.....xxxxxt......xft....t....xft
.............xox.xft..xsBBBBBBBBBBBBbx.........t......xft....t....xft
.............xox.xft.xsBBbbbbBbbbbbbbbx........t......xft....t...xft
.............xox..xfxsBBbBBCBbbBBbbBBnbx.......t......xft....t...xft
.............xox..xxsBBBBBbbbbbBbbbbbnnnx......t.....xft....t....xft.......xxx
.............xox..xxxxxxxxxxxxxxxxxxxxxxx.....t......xft....t...xft.......xyfyx
.............xox..xfxffyyyyyyyayyyyyyaax....xxxx.....xft....t...xft...xxxxxxxxxx
.............xox...xfxdxwwwxtxfffxtxffx....xyffyx....xft...t....xft.xxyyffffxxxxxx
............xxxxxxxxxxdxfyyxtxfyyxtxyyx....xyyyaax...xft...t...xftxxxxxxaaayxyyyaxx
...........xyffffyyayxdxfaaxtxfaaxtxaax....xabbayx...xft...t...xxxxyffyyxxyaxxxxyax
..........xxaoodaayyaxdxtttxtxtttxtxttx....xaByayx..xft....t..xxyxyadttyxfyyx..xox
.........xcyxdxxyyayaxxxxxxxxxxxxyyyyxffffxxxxxffxfxxxxxxxxxfxyyxyaaxyxaxyx....xox
.......xxxoaaxxxttttaxyyyyyyyffyyaaaayyyaayyyaayaayafyfyfyffxyaaxyaxyxyaxx....xxaxx
......xyyyxodoxtxttdaxaaaaaaayyaaaadtaaaaaadtaaaadtaayyyyyffaaooxyyayyaxx....xyffyyx
......xaadxootaxxodyaxayyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyydoddtxyaaaxx.....xfwwfyx
.......xxxttttttxxodayxaaxxxxaaaaaxxxxaaaaaxxxxaaaaaxxxxaaaaddttttxxxxx......xfwwfyx
.........xxxxxxxxxtdayxtxayyaxtttxayyaxtttxayyaxtttxayyaxtttdtttaayaxx.......xyffyax
.................xxodayxxyCCyxoooxyCCyxoooxyCCyxoooxyCCyxoootttaytax..........xxaxx
..................xtdayxxyBbyxdddxyBbyxdddxyBbyxdddxyBbyxdddttttaxx............xxx
...................xodayxaBBaxtttxaBBaxtttxaBBaxtttxaBBaxtttttxxxx
....................xtdayxaxxdddddxaxxdddddxaxxdddddxaxxddddddox
.....................xxxoooooooooooooooooooooooooooooooooooooxxx
.......................xxxyyyyyyfpyyayyfyyyyyyyyyaayyyyyyyyxxx
...........................xxxaaaaaaaaayaycyccyyaaaaaaaxxx
...............................xxxxxxxxxxxxxxxxxxxxxx
..................................xxxxxxxxxxxxxxxx`)

const confetti = ["#fffdeb", "#ffcf53", "#75ffff", "#ff6243"]

function villager(ctx, x, y, t, facing, person, load, { box, oval }) {
  const step = Math.sin(t * 0.016)
  const lift = load ? Math.abs(step) * 2 : Math.max(0, Math.sin(t * 0.007)) * 9
  const top = y - 36 - Math.round(lift)
  oval(ctx, x, y, 15, 5, "#10172788")
  for (const sign of [-1, 1]) {
    const boot = x + sign * (6 + (load ? Math.round(step * 2) : 1))
    box(ctx, "#131426", boot - 4, top + 31, 8, 6)
    box(ctx, "#82432a", boot - 2, top + 32, 4, 3)
    if (!load) {
      const arm = x + sign * 15
      const hand = top + 16 - Math.round(lift / 2)
      box(ctx, "#131426", arm - 4, hand, 8, 26 + top - hand)
      box(ctx, "#131426", x + sign * 11 - 4, top + 22, 8, 6)
      box(ctx, "#ffe0a2", arm - 2, hand + 2, 4, 5)
    }
  }
  stamp(ctx, person, x, top, facing, box)
  if (load) {
    stamp(ctx, load, x + 3 * facing, top + 21, facing, box)
    return
  }
  for (let i = 0; i < 7; i++) {
    const p = (t * 0.0007 + i / 7) % 1
    const u = x + Math.sin(i * 2.4 + p) * 20
    const v = y - 23 - Math.sin(Math.PI * p) * 42
    box(ctx, confetti[i % confetti.length], u, v, 4, 5)
  }
}

const keepYard = {
  feet: 64,
  doorstep: 39,
  walk: 124,
  stride: 40,
  cheer: 106,
  workers: [
    { person: straw, load: log, side: -1, door: -8, leave: 6 },
    { person: scarf, load: stone, side: 1, door: 8, leave: 4 }
  ]
}
const villageYard = {
  feet: 52,
  doorstep: 13,
  walk: 54,
  stride: 18,
  cheer: 54,
  workers: [
    { person: straw, load: log, side: -1, door: 4, leave: 6 },
    { person: scarf, load: log, side: 1, door: 36, leave: 4 }
  ]
}

function villagers(ctx, place, untilNight, won, t, view, tools) {
  const yard = place.kind === "village" ? villageYard : keepYard
  const feet = place.y + yard.feet
  const margin = yard.walk + yard.stride + 22
  if (place.x < view.x - margin || place.x > view.x + 1280 + margin || feet < view.y - 5 || feet > view.y + 800) return
  for (const { person, load, side, door, leave } of yard.workers) {
    const retreat = Math.max(0, (leave - untilNight) / 3)
    if (retreat >= 1) continue
    const time = t + 2000 + side * 1111 + place.x
    const turn = (time - retreat * 3000) * 0.00085
    const distance = won ? yard.cheer : yard.walk + Math.sin(turn) * yard.stride
    const x = place.x + Math.round(side * distance * (1 - retreat) + door * retreat)
    const y = feet - Math.round(retreat * (yard.feet - yard.doorstep))
    const facing = won || retreat > 0 || Math.cos(turn) < 0 ? -side : side
    villager(ctx, x, y, time, facing, person, won ? null : load, tools)
  }
}

function mooredShip(ctx, { x, y }, t, tools) {
  const { box, oval } = tools
  const rise = Math.round(Math.sin(t * 0.0025) * 4)
  const top = y - 144 + rise
  oval(ctx, x, y, 73, 13, "#10172744")
  oval(ctx, x, y, 56, 9, "#10172755")
  for (let i = 0; i <= 16; i++) {
    const u = x + 40 + i * 2
    const v = top + 108 + (30 - rise) * Math.sqrt(i / 16)
    box(ctx, "#131426", u, v, 3, 5)
    box(ctx, "#ffe0a2", u, v + 1, 2, 2)
  }
  box(ctx, "#131426", x + 65, y - 12, 12, 16)
  box(ctx, "#b16b3f", x + 68, y - 10, 6, 12)
  box(ctx, "#ffcf53", x + 66, y - 10, 10, 4)
  drawShip(ctx, x, top, t, tools)
}

function drawShip(ctx, x, top, t, { box, light }) {
  stamp(ctx, airship, x, top, 1, box)
  for (let i = 0; i < 13; i++) {
    const u = x - 60 - i * 2
    const v = top + 66 + Math.round(1.3 * Math.sin(i * 0.62 - t * 0.008)) * 2
    const height = 14 - Math.min(5, Math.floor(i / 2)) * 2
    box(ctx, "#761f3b", u, v, 2, height + 4)
    box(ctx, "#d33742", u, v + 2, 2, height)
    box(ctx, "#ffcf53", u, v, 2, 2)
  }
  const blade = Math.round(Math.abs(Math.cos(t * 0.013)) * 14)
  for (const sign of [-1, 1]) {
    const u = x - 70 + sign * Math.round(Math.sin(t * 0.013) * 3)
    const v = top + 104 + (sign > 0 ? 1 : -blade - 3)
    box(ctx, "#131426", u - 4, v, 8, blade + 4)
    box(ctx, "#e49b62", u - 2, v + 2, 4, blade)
  }
  box(ctx, "#ffcf53", x - 73, top + 101, 6, 6)
  light(ctx, x + 78, top + 106, 28 + Math.sin(t * 0.008) * 5, "#ffb43cbb")
  box(ctx, "#fffdeb", x + 76, top + 104, 4, 5)
  light(ctx, x - 23, top + 92, 23, "#ffb34788")
}

export function flyShip(ctx, berth, t, p, tools) {
  const x = berth.x + 660 * p ** 2
  const y = berth.y - p * 510
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  const size = 1 - 0.54 * p
  ctx.scale(size, size)
  drawShip(ctx, 0, -144, t, tools)
  ctx.restore()
}

export function paintPeace(ctx, state, t, view, tools) {
  if (state.phase === "night" || state.phase === "over") return
  const won = state.phase === "won"
  const untilNight = won || !state.dayLength ? Infinity : state.dayRemaining
  villagers(ctx, keep, untilNight, won, t, view, tools)
  for (const place of state.landmarks) {
    if (place.kind === "village" && place.claimed) villagers(ctx, place, untilNight, won, t, view, tools)
  }
  if (won && state.ship) {
    const { x, y } = state.ship
    if (x + 112 >= view.x && x - 90 <= view.x + 1280 && y + 13 >= view.y && y - 148 <= view.y + 720)
      mooredShip(ctx, state.ship, t, tools)
  }
}
