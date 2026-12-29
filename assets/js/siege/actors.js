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

const gear = {
  knight: {
    might: [
      [
        18,
        4,
        `
..xx
.xwx
.xwfx
xwfax
xwyax
xwfax
xwfax
xwyax
xwyax
xwyax
xwpax`
      ],
      [
        17,
        1,
        `
....x
...xwx
...xwfx
..xwfax
..xwyax
..xwyax`
      ],
      [
        16,
        5,
        `
...xwfFx
..xwyFyx
..xwyFax
..xwfFyax
..xwyyFax
..xwfyFax
.xxwyFaxx
.xywfyax
.xywpyyx
.xyyffyax
.xayFRyax
..xayyax`
      ]
    ],
    vigor: [
      [
        2,
        15,
        `
..xyyyax
.xyBBBbyax
.yFFbFFbax
.yFwFFRrax
.ybFRRbbax
.xybRbbax
..xyyyax`
      ],
      [
        0,
        13,
        `
...xyyyyyx
..xypppppax
.xypBBBBBbax
xyBBffBFFbbax
xyBFwFFFRbbax
xybbFRRRbbax
.xybbFRbbax
..xybbRbax
...xyyyax
....xxxx`
      ],
      [
        5,
        6,
        `
......xyx
..xyyyfFfyyyx
xyffyyyRyyyffax
xayaxxxxxyyaax`
      ]
    ]
  },
  ranger: {
    might: [
      [
        18,
        5,
        `
.xxx
xfyx
xfax
xfxax
xCxwyx
xCxxax
xC..xyx
xC..xax
xC..xyx
xC..xax
xC..xyx
.f..xax
xC..xyx
xC..xax
xCxwyx
xCxax
xfyyx
xfyx
xax`
      ],
      [
        17,
        13,
        `
........x
.......xyfx
xfyyyyywwwyx
.......xyfx
........x`
      ],
      [
        17,
        2,
        `
..xx
.xyyx
.xwfyx
.xyyfxx
.xfaxax
.xf.xfyx
.xC..xyx
.xC..xax
.xC..xyx
.xC..xax
.xC..xyxxFx
.xC..xaxFFyx
.xC..xyFfwyyx
.xffyyywwwwwyx
.xC..xyFfwyyx
.xC..xaxFFyx
.xC..xyxxFx
.xC.xfyx
.xfxyyx
.xfyyx
.xyyx
.xax
..x`
      ]
    ],
    vigor: [
      [
        5,
        14,
        `
.xyGGGGyx
xyFFFwFRyx
xyRFFFRRyx
.xyRRRyx
..xyRyx
...xyx`
      ],
      [
        0,
        13,
        `
...xyyx......xyyx
..xypsax....xypiax
.xysibx......xyibx
.xyyax........xyax
..xx...........xx`
      ],
      [
        4,
        5,
        `
.....x
...xyfyx
.xyyfRFyyx
xyaxxaxxxayx`
      ]
    ]
  },
  mage: {
    might: [
      [
        17,
        2,
        `
...x
..xwx
.xwCfx
xwCfyax
xCfwyax
xCfyFax
xByFrax
xayyya
xxyayxx`
      ],
      [
        17,
        1,
        `
...x
..xwx
.xwffx
.xwfyx
xywfyax
xyffFax
xyFyRax
xayRayx
.xayax
..xyx
..xfx
..xyx
..xfx
..xyx
..xfx`
      ],
      [
        17,
        0,
        `
x..x..x
xyxwxyx
xywfwyx
xyffyax
xywFyax
xyfRFax
xayFayx
xyayyyx
xxyayxx
.xaya
.xxyx
.xyfx
.xayx
.xyfx
.xayx`
      ]
    ],
    vigor: [
      [
        5,
        16,
        `
xyx.....xyx
xyay...yayx
.xyFFbFFyx
..yFwFFRy
...yRRRy
....xyx`
      ],
      [
        0,
        15,
        `
...xyyx.....xyyyx
..xyppax....xyppax
.xysibx......xysibx
.xyyax........xyyax
..xx...........xxx`
      ],
      [
        4,
        5,
        `
......x
.....xyx
....xyfyx
.xyyfFRFyyax
xyppayyappyyx`
      ]
    ]
  }
}

const boots = [
  [
    4,
    22,
    `
.xCCBCx.xCCBCx
.xwBBbx.xwBBbx
.xxxxx..xxxxx`
  ],
  [
    2,
    21,
    `
xx.....xx
xwCCx..xwCCx
.xwBBxx.xwBBxx
..xxxx...xxxx`
  ],
  [
    0,
    20,
    `
xx......xx
xwCCx...xwCCx
.xwwCBx..xwwCBx
..xxCwwx..xxCwwx
....xxxx....xxxx`
  ]
]

function trail(ctx, t, haste, scale) {
  const size = Math.round(scale)
  for (let i = 0; i <= haste; i++) {
    const phase = t / 275 + i / (haste + 1)
    const age = phase - Math.floor(phase)
    const x = Math.round((-7 - age * 12) * scale)
    const y = Math.round((-1 - (i % 2) - age * age * 5) * scale)
    ctx.fillStyle = palette.B
    ctx.fillRect(x, y, (5 - Math.round(age * 3)) * size, size)
    ctx.fillStyle = palette.C
    ctx.fillRect(x + size, y, size, size)
  }
}

function equip(ctx, layers, rank) {
  const count = Math.min(layers.length, rank)
  for (let i = 0; i < count; i++) {
    const [x, y, sprite] = layers[i]
    ctx.drawImage(card(sprite), x, y)
  }
}

const cards = new Map()
function card(sprite) {
  if (cards.has(sprite)) return cards.get(sprite)
  const rows = sprite.trim().split("\n")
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
  cards.set(sprite, canvas)
  return canvas
}

const sizes = { knight: 2.5, ranger: 2.5, mage: 2.5, goblin: 2.3, ogre: 3, hexer: 2.7, wolf: 2.4, boss: 3.5 }

export function figureHeight(role) {
  return Math.round(card(sprites[role]).height * sizes[role])
}

export function figure(ctx, role, x, y, t, facing = 1, scale = sizes[role], pace = 0, hero = null) {
  const sprite = card(sprites[role])
  const w = Math.round(sprite.width * scale)
  const breathing = Math.round((Math.sin(t * 0.004) + 1) * 0.36 * scale)
  const h = Math.round(sprite.height * scale) - breathing
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.scale(facing, 1)
  ctx.imageSmoothingEnabled = false
  if (pace) {
    if (hero?.haste) trail(ctx, t, Math.min(boots.length, hero.haste), scale)
    ctx.translate(0, -Math.abs(pace) * 4)
    ctx.rotate(pace * 0.08)
  }
  const left = -Math.floor(w / 2)
  ctx.drawImage(sprite, left, -h, w, h)
  if (hero && gear[role]) {
    ctx.translate(left, -h)
    ctx.scale(w / sprite.width, h / sprite.height)
    equip(ctx, boots, hero.haste)
    equip(ctx, gear[role].vigor, hero.vigor)
    equip(ctx, gear[role].might, hero.might)
  }
  ctx.restore()
}

export function portrait(ctx, role, timeMs) {
  figure(ctx, role, 48, 92, timeMs, 1, 3.55)
}
