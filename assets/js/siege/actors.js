const palette = {
  x: "#131426",
  n: "#29304c",
  u: "#465371",
  i: "#7086a1",
  s: "#aac2cb",
  p: "#e4ece1",
  w: "#fffdeb",
  t: "#633330",
  o: "#b16b3f",
  c: "#e49b62",
  f: "#ffe0a2",
  d: "#82432a",
  a: "#e6932c",
  y: "#ffcf53",
  b: "#24547e",
  B: "#3e9abf",
  C: "#75ffff",
  l: "#96c555",
  g: "#408454",
  h: "#205241",
  G: "#c6ea70",
  r: "#761f3b",
  R: "#d33742",
  F: "#ff6243",
  v: "#543580",
  m: "#9662cc",
  M: "#e7adff",
  V: "#ffdaff"
}

const sprites = {
  knight: `
.......xxxxxxx
.....xxFRRRRFxx
....xFRRrxxRrrx
...xFRrx...xrrx
...xRrx.xxxxxxxx
...xrx.xpppsypsix
...xx.xppsisypssix
......xpssisysssix..xx
.....xssppppyyppssxxwx
.....xinuunixyxunixwpx
.....xnxxCCxyxCCxxxpsx
.....xiunnnxyxnnuxxpsx
....xrisisixyxsiixxpsx
...xprxxxxssyssxxpxpix
..xpsxxRRRxxxxxRipsiix
.xsxxayyyaxrRrxxixayax
.xayppBBByaxusssxxyyax
.xaysByBBbaxxaaxxixtx
.xayByyyBbaxoyytx.xax
.xaybByBbbaxssssx..x
..xaybbbbaxxsiiixx
...xayyyaxtxxxrrrx
....xxxxxix..xusix
.....xuuuux..xuiiux
.....xxxxxx..xxxxxx`,
  ranger: `
..............xx
.............xyx
...........xxyax
.......xxxxyaxxx
......xGGlyaxhx
.....xGlggghhhx
....xGlgggggghhx...xx
...xGlglllllgghhx.xax
...xlgghhhhhlgghx.xdxx
...xghhtooffthghx.xfxdx
..xlhotofffffohhx.xfxax
..xghocxxffxxchhx.xf.xax
...xghcxxffxxthx..xf.xdx
.xx.xghtccccthhxx.xf.xdx
.xix.xylGGllgyxxlxxfxoax
..xixlxggyyghxlgxxftxxax
...xixttgaghtxxhxofoxxdx
..xgxixttghttx.xxdxf.xax
..xhxoyyyayyox....xf.xdx
.xghxfxttgghhx....xfxax
.xhhxtxlghhghhx...xfxdx
.xhhxxhxxxxxxxx...xdxx
.xxx.xttox..xttx..xax
....xdootx..xootx..x
....xxxxxx..xxxxx`,
  mage: `
.............xxx
............xMmmxx
...........xMmvvmx
..........xMmvxvx
.........xMmmvx.x...x
........xMmymvvx...xCx
.......xMmyyyvvx..xBCBx
......xMmvvavvvx..xCwCx
.....xyaaaaaaaayx.xBCBx
...xxmMMMMMMMMmmxxxyyyx
..xMmmvvvvvvvvvvmxxyayx
..xxvvxxxxxxxttux..xax
....xsxxCCxxCCxix..xox
....xsuxxxxxxxuix..xox
....xpsussssiispx..xox
...xyxpsssssiixyxx.xox
..xMmvxpsppiixvmmxxfcx
..xmvvvxpspixvvvmxxcox
..xmvxmmvxixvamvxx.xox
..xfcxmyxxyyavvx...xox
...xxvmmvayavvvx...xox
...xvmvmvayavvmvx..xox
..xvmmvvvayavvvvx..xox
..xyyyyyyyyyyyyyyx.xax
..xxxxxxxxxxxxxxxx..x`,
  goblin: `
.......xxxxx
.....xxGGlllxx
.x..xGlgglggggx..x
.xxxxlgGlgggggxxxx
.xGlgggggggggggllx
..xlgxgggggggxglx..xx
...xglxxxxgxxxxgx.xpx
....xgyFxhgxFygx.xpix
....xglglllgghgx.xsix
.....xwxxxxxxwhx.xiux
....xhtwxxxxwthxxxyyx
...xgxttRRRRtdxglxox
..xlghxddRrtthxxxxtx
..xghxxaaayaatx
...xxxtthtthttx
....xghxxxxtghx
....xxxx..xxxxx`,
  wolf: `
.............xx...xx
............xpix.xix
...xx.......xpitxiixx
..xpix.....xpsittuuiix
..xiuxxxxxxpsuunnnuuux
...xupsspppsiuxxxnuixxx
....xiissssiunnRFunpsix
....xusiuuuunnunnisxxx
....xuuuununuxisppwwx
....xunxxxunxxsiuuxx
....xnx..xux.xux.xux
...xiux..xux.xuix.xuix
...xxxx..xxx.xxxx.xxxx`,
  hexer: `
..........xxx
...xx....xMVmx....xx
..xpx..xxxmMmxxx..xpx
..xpsxxvvmMVmmvxxspx
..xppsvmxmmMmmxvmppx
...xpsxxxaaaaaxxxpx
....xvxxxwwwwpxxxvx
....xmxpwwwwwwwpxmx
....xvxpxxxwxxxpxvx
.M..xxxpMVxxVMxpxxx..M
mVM..xvxpwwxwwpxvx..MVm
MVV..xvmxpxpxpxmvx..VVM
xmmxxxvmmxxxxxmvvxxxmmx
xpmmMVxvammmavxVMmmmpx
.xppxvxxvayayvxxvxppx
..xx.xvvmxVMxmvx..xx
.....xmvvxMmxvvx
....xMvvmvxvmmvmx
....xmmvvmxmvvmMx
...xMmvxmMvmxxvmx
...xmx.xmxvmx.xmx
...xx..xx.xmx..x
...........x`,
  ogre: `
........xxxxxx
..xx...xiisssux...xx
..xsxxxusaayssuxxxpx
..xisuxsssayssuxusix
...xixaayyyayyyaxix....xxx
....xxhoutttouhhxx....xssix
.....xxFyhghyFhxx....xpsusix
.....xhlglGlgghhx....xisssix
....xwghhggghhgwx....xuuuiux
...xxgwxxxxxxwghxx....xxoxx
..xpgghhxxxxhhghuix....xox
.xisssgghhhhhgtuiisx...xox
.xuuiixttgggttxuuuuix..xox
.xlllgxgtaaathxglgghxxxllgx
.xlgghxggtatggxxhhggglxgghx
.xghhhxaayyyyaaxxxxxxxxgghx
..xxxxxttyyyyttx.......xox
......xttttttttx.......xdx
......xlhxxxxxlhx.......x
.....xgggx..xgggx
.....xxxxx..xxxxx`,
  boss: `
..xx..............xx
..xpx......x.....xpx
..xppx..x.xyx.x.xpsx
...xpsxxaxayaxaxspx
...xipxyyyyyyyyxpix
....xxuuuuayauuuxx
....xunxxxayaxxxnux
...xxuFRFxayaFRFuxx
...xinuunxyyyxnunix...x
..xpsxxxxxxaxxxxxxpx.xax
.xixuixrxnxnxnxrxsux.xpx
.xuiuuxRrxxxxxRrxuixxpsix
.xanaxxFRRRRRRrrxayaxpsix
.xrRixuuxRaayrxuuxrixpsix
.xRrixuuiuyyauiuuxriwpiix
.xRruxniiuayauinnxrixpiix
.xRrrxaayayyyayaaxrrxpiix
.xRrxxuunxyyyxnuuxrrxyyyx
.xRrxiunxxayaxxnuixxxxyx
xRRrxaaaaxxaxxaaaarrrxox
xRrxiuuuxxxxxxxuuuxrrxox
xrrxiuunxrrrrrxnuuxrrxyx
xxxxynnnxxxxxxxnnnyxxxx
...xxxxxx.....xxxxx`
}

const cards = new Map()
function card(role) {
  if (cards.has(role)) return cards.get(role)
  const rows = sprites[role].trim().split("\n")
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(...rows.map((row) => row.length))
  canvas.height = rows.length
  const ctx = canvas.getContext("2d")
  rows.forEach((row, y) =>
    [...row].forEach((char, x) => {
      if (!palette[char]) return
      ctx.fillStyle = palette[char]
      ctx.fillRect(x, y, 1, 1)
    })
  )
  cards.set(role, canvas)
  return canvas
}

const sizes = { knight: 2.5, ranger: 2.5, mage: 2.5, goblin: 2.3, ogre: 3, hexer: 2.7, wolf: 2.4, boss: 3.5 }

export function figureHeight(role) {
  return Math.round(card(role).height * sizes[role])
}

export function figure(ctx, role, x, y, t, facing = 1, scale = sizes[role], pace = 0) {
  const sprite = card(role)
  const w = Math.round(sprite.width * scale)
  const h = Math.round(sprite.height * scale)
  const breathing = Math.round((Math.sin(t * 0.004) + 1) * 0.36 * scale)
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.scale(facing, 1)
  ctx.imageSmoothingEnabled = false
  if (pace) {
    ctx.translate(0, -Math.abs(pace) * 4)
    ctx.rotate(pace * 0.08)
  }
  ctx.drawImage(sprite, -Math.floor(w / 2), -h + breathing, w, h - breathing)
  ctx.restore()
}

export function portrait(ctx, role, timeMs) {
  figure(ctx, role, 48, 92, timeMs, 1, 3.55)
}
