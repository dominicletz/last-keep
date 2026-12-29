const palette = {
  x: "#131426",
  u: "#465371",
  i: "#7086a1",
  s: "#aac2cb",
  p: "#e4ece1",
  w: "#fffdeb",
  t: "#633330",
  d: "#82432a",
  o: "#b16b3f",
  c: "#e49b62",
  f: "#ffe0a2",
  y: "#ffcf53",
  a: "#e6932c",
  b: "#24547e",
  B: "#3e9abf",
  C: "#75ffff",
  I: "#c5ffff",
  h: "#205241",
  g: "#408454",
  l: "#96c555",
  G: "#c6ea70",
  L: "#82ffd6",
  r: "#761f3b",
  R: "#d33742",
  F: "#ff6243",
  P: "#ffb9ac",
  v: "#543580",
  m: "#9662cc",
  M: "#e7adff",
  V: "#ffdaff"
}

const sprites = {
  ship: `
.....aywwya
...ywfRppRfy
..ywFRfwwfRFwy
.ywfFRfwwfRFfwy
.apfFRfppfRFfpa
.ysyRRayyaRRysy
..yaRaoaaoyaRa
...aoyyddyyoa
...t.d.oo.d.t
...d.dyyyyd.d
...d.yffffy.d.ay
.yyydyoyyoydyyya
.cyoooooooddooy
..dyddyyddyday
...oddddddddo
.....tttttt`,
  eye: `
.......y
...y...a....y
....a......a
......wwww
....wwpCCpww
..wwsCbbbbCsww
.wwpCbBwwBBbpww
wwpICBwwxCBbIpww
spwICBxxxBBbIwps
.spwCbBxxBBbwps
..spsCbbbbCsps
....ssICCIss
......ssss
...a...a....a
..y....y.....y`,
  scroll: `
...yyyyyyyyyyy
..ywfffffffffwy
..yfpppppppfyfy
..yfwwwwwwpfyya
..yfoooooowfy
..yfwwwwwwpfy
..yfoooowwpfy
..yfwwwwwwpfy
..yfoooooowfy
..yfwwwwwwpfy
..yfoooowwpfy
.yyffwwwwwpfy
ywffyyyyyyafy
yfayfffffffya
.aaaaaaaaaaa`,
  book: `
.
...ffff..ffff
..ywwwwyywwwwy
.yfwwpfyyfpwwfy
byfpddfyyfddpfyb
byfpwwfyyfwwpfyb
byfpddfyyfddpfyb
byfpwwfyyfwwpfyb
byfpddfyyfddpfyb
byfpwwfyyfwwpfyb
byffwwfyyfwwffyb
byyaaaaooaaaayyb
bBBBBBBaaBBBBBBb
bbbbbbbyybbbbbbb
.......RR
.......R`,
  boot: `
...uyyyyyyyyyy
...uywwfffffya
...uyaaaaaaayo
....uccoooood
....ucooddddt
....ucccooodt
....ucooddddt
...uoddyadddt
...uyyyyyyyyot
...uoooayyoocot
...uccooaaodcccy
...ucccooooodddy
...udddddddddddy
...uittttttttttu
...uisu..ussiuu`,
  door: `
...pppppppp
..psffffffsp
.psydooddoys
.ssyooooddyi
.psyooddodyi
.ssyooddo.yi.w
.psyood..u.y.ww
.ssyofywwwwwwwww
.psyoayyyyyyyyyy
.ssyood..u.y.yy
.psyooddodyi.y
.ssyooddodyi
.psyooddodyi
.ssyddddddyii
pppiiiiiissssp
iiiiuuuuuuuiii`,
  restart: `
.....pwwwww
...pwwwwpppw
..pwwyya..pww
.pwwy......pww
.wwy........ww
.wwy........wwy
.wwy......wwwwwy
.wwy.......wwyy
.pwy........yy
..wy.........y
..pwy
...pwwy.....yy
....pwwwyyyyy
.....pwwwwwy
.......yyy`,
  bloom: `
.......fw
......fwwy
....ffywwyff
...fwwyaaywwf
...ywwayyaawy
....ffyaayff
......ywwy
..GG...lg...GG
..GlG..lg..GlG
...glG.lg.GlG
....glllgllg
......glgg
.......lg
.....gllgg
....Glllggh`,
  crown: `
.......ww
......wyyw
.ww....yy....ww
.yy...wyyw...yy
.ywy..wyyw..ywy
.ywwywwyywwywwy
..ywwyyyyyywwy
..ywyyaaaayywy
..yyaaaCCaaayy
..yaaaCwwCaaay
...yaaaCCaaay
...ayyyyyyyya
...awwwwwwwwa
...aaaaaaaaaa`,
  sword: `
..............ww
............wwCI
...........wwCBs
..........wwCBs
.........wwCBs
........wwCBs
...y...wwCBs
...fy.wwCBs
...aywwCBs
....yyBBs
....byyB
...aybyyf
..ayt..yya
.yat.....a
yfy
ay`,
  might: `
....w.........ww
....y.......wwfy
...ywy.....wwfya
.wywwwyw..wwfya
...ywy...wwfya
....y...wwfya
...y...wwfya
...fy.wwfya
...aywwfya
....yyyao....f
....bwyB....ywy
...aybyyf....f
..ayt..yya
.yat.....a
yfy
ay`,
  haste: `
.
.............Iw
..........IIww
.......IIwwwILg
.....IwwwLLLgh
....IwwLLgh..L
...IwwLh.IIww
..IwwLIIwwwLg
..IwLIwwLLgh
.IwwILgg..IL
.IwLLIIwwLg
.IwLiwLLgh
.ILBiLLg
..B.Lh
....h`,
  vigor: `
.
..FFFF....FFFF
.FPPPPF..FPPFFR
FPwwPFFFPPFFFFRR
FPwFFFFFFFFFFFRR
FPFFFRRFFFFFRRRr
FFFFRRRRFFFRRRRr
.RFFRRRRRRRRRRr
..RFFRRRRRRRRr
...RFFRRRRRRr
....RFRRRRRr
.....RRRRRr
......RFRr
.......Rr`,
  star: `
.......wy
.......wy
......wffy
......wffy
.....wffffy
wwwwwwffffyyyyya
.fwffffwyyyyyya
..fwffwyyyyyaa
...fwffyyyyya
....wfyyyyya
....wfyyyyya
...wfyyaayyaa
...wfya..aaya
..wfa......aya
..fa........aa`,
  bow: `
...yyyf......www
..a...yya...wCCw
..p.....ya..CwBw
..s......yywB.C
..s......wBya
..s.....fB.ya
..s....fc...ya
..s...fc....ya
..i..fc......ya
..i.fc.......ya
..ifc........ya
.Gfc.........fa
.Gfiiisssspppf
.GGGl.......yy
gl`,
  staff: `
.........y...a
........ay.M..y
........y.VVM.y
.......yfVMVMym
........yVMmmy
........aymmyy
........myyy
.......wyy
......myo
.....Lao
.....yo
....yo
...yo
..yo
.my
MV`,
  bash: `
.......fw
.....ffwyyy
..ffwwwyyyyyya
.fwIIIiCCBBBBya
.fwICCwCCCBBbya
.fwCCCwCBBBBbya
.fICCwwwwBBBbya
.yIBBCwCBbbbbaa
.yIBBCwBbbbbbaa
..yCBBwBbbbbbya
..yCBbbbbbbba
...yCbbbbbba
....yCbbbba
.....yybba
.......ya`,
  volley: `
........ww.....w
.....wwwww...www
......wBs..wwwBw
.....wBs..wwCBsw
....fBs..wwCBs
...fc...wwCBs
.Gfc...ffBBs
.Gl...ffc.s
.....ffc......ww
...Gffc.....wwww
..GGfc......wCBw
..GfGG.....fBs.w
.GCl......fc
gg.......fc
.......Gfc
.......GGl`,
  frost: `
.......II
.....I.CC.I
...C.ICCCCI.C
.I.C..ICCI..C.I
..III..CC..III
.CCCCCwwwwCCCCC
....CwwCCwwC
.....wCwwCw
.....wCwwCw
....CwwCCwwC
.CCCCCwwwwCCCCC
..BBB..CC..BBB
.C.B..BCCB..B.C
...B.BCCCCB.B
.....C.CC.C
.......BB`,
  dash: `
.
.yy.....IC
.yfy....IIC
..yfy....IIC
...yfy....IIC
....yfy....IIC
.....yfy....IIC
.aya..yfy.B..IIC
......yya....ICB
.....yya....ICB
....yya....ICB
...yya....ICB
..yya....ICB
.yya....ICB
.aa.....BB`,
  rally: `
..fw
..yyFFFFRF
..caFPPFFFRRFFRF
..caFFwwFFFFRRr
..caFFwwFFFRRr
..caFwwwwwFRR
..caFwwwwwFRR
..caFFwwFFFRRr
..caFFwwFRRFRRr
..caRRRRrRRRRrrr
..ca......rrr
..co
..co
..co
..co
..ao`,
  storm: `
......Fy.y
.y.y..Fyya..y.y
.yya...fa...yya
..fa...fa....fa
..fa...fa....fa
..fa...fa....fa
..fa..wIw....fa
..fa.wIIIw...fa
..fa...IC....fa
.wIw...BC...wIw
wIIIw..BC..wIIIw
..IC...BB....IC
..BC....B....BC
..BC.........BC
..BB.........BB
...B..........B`,
  meteor: `
..............Fy
..........a..Fy
.........Fy.Fy
........Fy.Fya
......a.yyFya
.....Fyffyyy..a
....Fyfwyya..ya
...Fyfwwfyyyaa
..Fyfwyoocaaa
.Fyfwdouutcy
.Fwfoupiudaa
FywfosiuutF
FyffyduutF
.FyyfyooF
..FFFFF`,
  wall: `
.......fy
..f...yyya...f
.fyc..fcyo..fyc
fcyod.fcyo.fcyod
fcood.fcod.fcood
ypcyyyyfyyyyyppy
cixoooossioooxic
dtxddddttddddxtd
fcodd.fcod.fcodd
fcodd.fcod.fcodd
yypyyyyyfyyyyppy
cixoooossioooxic
dtxddddttddddxtd
fcodd.fcod.fcodd
coodd.codt.coodd`,
  tower: `
.......fy
......fyyy
......iCCB
.....ICBBCb
....ICBBCBBb
...ICBBBBBBBb
..ICBBBBBBBBBb
.pwwwwppppppiii
...fisyssiiuu
...suxxffxxbu
...suxxyaxxbu
...cocoyycood
...wssssiiiuu
...wpuiiuisuu
..pwwpssiiiiiu
..ssiiiuuuiuub`,
  repair: `
.....wwp
....wwppp....G
...wwppssi...G
..wwppispii.GGGG
...pifcywpsi.G
....sccospws
.....spuyipsi
.....fypu.ipsi
....fyot...psi
...fyot.....ii
..fyot.......u
.fyot
fyot
yot`,
  keep: `
.......y
.......cFFFFF
.......cFRRR
.......cRRRRR
.....wwwwww
.w.w.wsiuis.w.w
.wpw.wsxxis.wpw
.wwpwwsxxiswppp
.wiuwsppssissiu
.wxuwsyyyaisuxu
.wxuwyxxyyisuxu
.wsuyoxxayisiiu
.wpsydxxdyipisu
.pwwpuxxuipsisi
.wsssiuuiissiii`,
  horn: `
.........wf
........wfyy
........ffRry
........fyaRry
........wyaRRry
.......wfayRRry
......wfffayRRy
.f...wfwyyyaRry
wy..wfwyyyyaay
fywywyyyaya
.wffffyaa
..yfyyya
...aaaa`,
  sun: `
.......y
...y...f....y
....f..y...f
......yyya
..y.ywfyyya..f
...ywfffyyya
...wfwwffyya
yy.fwwfffyya.yy
...yffffyyya
...yffyyyyaa
..y.ayyyyaa..y
......aaa
....y..y...y
...f...f....y
.......y`,
  moon: `
.......w
.....wwp....f
...wwIp....fyf
..wwII......f
..wIC
.wwIC
.wICB.........I
.wICB....f
.wICB...fyf
.wICCB...f....I
..ICCCB......Iw
..ICCCCB...BIw
...ICCCCCCCCw
.....ICCCCC
......BBB`,
  map: `
.
....fy......fy
..fffyy...ffyyya
fffwfcyyffwffyya
wfwwwcyffwwwwcya
wfgyycoffRffRcya
wfwwfcaffRffRcya
wyywfcafffRRfcya
wylwfcaffRffRcya
wfwpfcayfRffRcya
wpwwfcfyfwfffcya
wfwwyoaywwfffcya
wfyy..oyyfwwf..a
yy.....oyyy
.........ya`,
  party: `
.
......yyya
.....yffyya
..pp.yfffya.pp
.ppps.yyyayppps
.pwpi.yyaa.pwpi
..si........si
.CCCC.yyyya.CCCC
ICCByyfwwfyyaBCC
ICB.yfwwfffyaaBC
BCC.yffffffyaaCB
bb.yyyyyyyyya.bb
...ayyyyyyyya
....aaaaaaaa`,
  recall: `
......CCBB
....ICCCCCC.
...IB...CCCB
..IC......CCB...
.IC....w...CCB.B
.IC...wIw..CCCCC
.C...wIIIw..CCC
.C..wIIIIIw..C
.BI.wwwIwww
.BI..wwIww...C
..B..wI.Iw...IC
..BC.wI.Iw..BC
...BC......CB
....BBICCCC
......BBB`,
  wood: `
.
...........cccc
.........cfyyocd
.......cfyyoodod
.....cfyyooddood
...cfyyooddoodd
.cffyooddooddco
fyycddooodccco
fowwyooodccood
yoydyycccodd.o
yoyaayoodd.oo
yoyddyooodo
.fyyaooood
..cyoodd
...dd`,
  stone: `
.
.......wwp
......wwpppi
.....wwppppii
....wwpssssyii
...psisssssiui
...sisssssiiiu
..wwiiiiiissiu
.pppsyuuupwpsi
pwwpppsuwwpppsu
wpssssiypssssiu
sssssiiissssiiu
.iiiuuuiiiiiuu
...uuu..uuuu`,
  mine: `
.
..iwwwsi..
...sppwwps
.....sppwsyy
.......iwfya
.......fyppsi
......fyoipwpi
.....fyo..iwps
....fyo....ipw
...fyo......is
..fyo.......ui
.fyo......ww
fyo......wpws
yo......wpssii
.........siuu`,
  village: `
.
.......fy...is
......fyyy..si
.....fyyyya.si
....fyaaayyasb
...fyaFFaayya
..fyaFRRRRaaya
.fyaRRRrRRRaaya
yyayyyyyyyyyaaya
..fcwcccccwcoo
..fcaycttcayco
..fcfwotdoffoo
..fcxxofdoxxoo
..cooooadocooo
..dddddxdddddd`,
  shrine: `
.......w
......wLw
.....wLLLI
....wLLILLB
.....ILLLB
......ILB
..L....B....L
.sf...IwI...fs
.pfi.pwwIs.ify
.wwwwpppppppsi
..uiisssssiiu
....cwwIIsi
....fwICBsi
...wwpppssii
..pwwwppssssiu
..iiiiiiiiiuuu`,
  ruin: `
.
.wwww.wwwwpp
.iyyy.ppyyyyis
..su....isuui
..wf.....wwsi
..wi.....wpui
..wi.....wpui
..si..M..wpui
..ui.MwM.wpui
..w...M..ws
..wi....ppui
.spui..spwwpui
wwsisssspppppsiu
pwuuisuuwwppsiii
..iuuu..uuiiiuu`,
  chest: `
.
...yyyyyyyyyy
..yfayowwwcyoy
.ywcyooycycodoy
.ywcyooycycodoy
.ywcyooycycodoy
.wywwwwwwwwwyyy
.yaaaawyyyaaaay
.yyrrryxxyoorry
.yaccoyxxyoccoy
.yfcocyayyocooy
.yfcoddddoocooy
.wwyyyyyyyyyyya
..aaaaaaaaaaaa`,
  hexer: `
......MVM
.....MVVVMM
....MVMMmmmM
...MVmvvvmmvM
...MmvxxxxmvM
..VmxxVVxVVxvM
..VmxxMMxMMxvM
..mvxxxxxxxxmv
.MvmxxMVMxxvmvM
.VMMmvMVMMvmMMV
..vvmMMVMmmvv
...mvvMVMvvm
..MVmvMMMvmVM
.VMMmmmmmmmmmV
..vvvvvxvvvvv`,
  lock: `
.....wwwww
....wpssspp
...wps...spi
...wp.....si
...wp.....si
...wp.....si
..wyyyyyyyyyya
..yffffyffffya
..yffyxxxyaaya
..yfyxxxxxaaya
..yyyaxxxaaaya
..yyaaaxaaaaya
..yyaaxxxaaaya
..yaaaaaaaaaaa
...oooooooooo`,
  gate: `
.......RF
......RFFR
.R..sppFFppi..R
.RFppisyyisiiFR
.psiiRFFFFRiiis
.ysiRFrrrrFRisy
.psiFrvmmvrFisi
.ysiFrmvvvrFisy
.psiFrmvvvrFisi
.ysiFrvmmvrFisy
.psiFrrvvrrFisi
.ysiFRrrrrRFisy
.psiuFFRRRRFusi
.pwsipppppppisi
wiiyyyiiiyyyiiiu`
}

export function icon(name) {
  const sprite = document.createElement("canvas")
  sprite.width = sprite.height = 16
  sprite.setAttribute("aria-hidden", "true")
  sprite.style.imageRendering = "pixelated"
  const context = sprite.getContext("2d")
  sprites[name]
    .trim()
    .split("\n")
    .forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === ".") continue
        context.fillStyle = palette[row[x]]
        context.fillRect(x, y, 1, 1)
      }
    })
  return sprite
}
