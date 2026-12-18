import { footprintGap, variantFor } from "./footprint.js"
import { pictureCell } from "./world_biome.js"

const RELIC = {
  heartwood: "Heartwood +HP",
  whetstone: "Whetstone +10%",
  swiftness: "Swiftness +8%",
  banner: "Banner revive",
  granary: "Granary +food"
}

const PLURAL = { goblin: "goblins", wolf: "wolves", troll: "trolls", bat: "bats", boss: "bosses" }

// The caption HUD locked 15 glass slots: wave, relics, stock, roster, heart,
// four skills, and six builds. The keep sign, relic lines, three sacks, the
// heart, and the roster sit in the yard. The glass keeps the four skills and
// six builds.
export const CAPTION_GLASS = 15
export const CHROME_BUDGET = 10

export const SACK_SPOT = {
  wood: { x: 52, y: 18 },
  food: { x: 72, y: 46 },
  gold: { x: 34, y: 48 }
}

export const KEEP_SIGN = { x: 110, y: -90 }
export const RELIC_SIGN = { x: -120, y: -48 }

export function chromeCount(root) {
  if (!root || typeof root.querySelectorAll !== "function") return 0
  return root.querySelectorAll("[data-chrome]").length
}

export const waveClock = /^(Frenzy in \d+s|Frenzy waits|Frenzied\. They are faster)$/

// A place event clears the armed build once per snapshot tick.
// Refreshing that same snapshot must not cancel the next arm.
export function consumePlace(snap, seenTick) {
  const placed = (snap.events || []).some((ev) => ev.type === "place")
  if (!placed || snap.tick === seenTick) return { clear: false, seenTick }
  return { clear: true, seenTick: snap.tick }
}

export function clockText(snap) {
  if (!snap || snap.hold) return "Waiting to start"
  const ms = Number(snap.phase_ms)
  const seconds = Math.ceil((Number.isFinite(ms) ? ms : 0) / 1000)
  if (snap.phase === "build") return `Night in ${seconds}s`
  if (snap.enraged) return "Frenzied. They are faster"
  if (seconds <= 0) return "Frenzy waits"
  return `Frenzy in ${seconds}s`
}

export function waveLabel(shown) {
  const wave = Math.max(1, Number(shown) || 1)
  return `Wave ${wave}`
}

export function nextLine(phase, hints) {
  if (phase !== "build" || !hints || hints.length === 0) return ""
  const parts = hints.map((hint) => packWord(hint))
  return `Next: ${parts.join(", ")}`
}

const BUILD_FACE = {
  wall: ["1", "Wall"],
  tower: ["2", "Tower"],
  trap: ["3", "Trap"],
  field: ["4", "Field"],
  forge: ["5", "Forge"],
  mage_tower: ["6", "Spire"]
}

// Crops of variant a for all six build slots.
export const BUILD_ICON = {
  wall: "/images/ui/build-wall.png",
  tower: "/images/ui/build-tower.png",
  trap: "/images/ui/build-trap.png",
  field: "/images/ui/build-field.png",
  forge: "/images/ui/build-forge.png",
  mage_tower: "/images/ui/build-mage_tower.png"
}

export const SACK_ICON = {
  wood: "/images/ui/wood.png",
  food: "/images/ui/food.png",
  gold: "/images/ui/gold.png"
}

export function wallUsesStone(resources, stoneCost) {
  const needWood = Number(stoneCost?.wood) || 4
  const needStone = Number(stoneCost?.stone) || 8
  return (Number(resources?.stone) || 0) >= needStone && (Number(resources?.wood) || 0) >= needWood
}

export function buildFace(kind, cost, touch, opts = null) {
  const row = BUILD_FACE[kind] || ["", "Build"]
  const label = kind === "wall" && opts?.stoneWall ? "Stone Wall" : row[1]
  const title = touch ? label : `${row[0]} ${label}`
  const icon = BUILD_ICON[kind] || ""
  if (!cost) return { title, price: "", icon }
  const wood = Number(cost.wood) || 0
  const gold = Number(cost.gold) || 0
  const stone = Number(cost.stone) || 0
  if (touch) {
    const parts = [`${wood}w`]
    if (gold) parts.push(`${gold}g`)
    if (stone) parts.push(`${stone}s`)
    return { title, price: parts.join(" "), icon }
  }
  const parts = [`${wood} wood`]
  if (gold) parts.push(`${gold} gold`)
  if (stone) parts.push(`${stone} stone`)
  return { title, price: parts.join(" "), icon }
}

export function sackLine(resources = {}, touch = false) {
  return ["wood", "food", "gold"].map((key) => ({
    key,
    text: sackText(key, resources[key], resources, touch),
    icon: SACK_ICON[key],
    x: SACK_SPOT[key].x,
    y: SACK_SPOT[key].y
  }))
}

export function seatSacks(spots, view, boxes, keep, extra) {
  const seated = []
  const obstacles = []
  if (keep) obstacles.push(keep)
  for (const block of extra || []) if (block) obstacles.push(block)
  for (let i = 0; i < (spots || []).length; i += 1) {
    const spot = spots[i]
    const box = boxes?.[i] || { width: 0, height: 0 }
    if (!spot || !(view?.width > 0) || !(view?.height > 0)) {
      seated.push(spot)
      continue
    }
    const placed = seatPin(spot, view, box, obstacles, "sack")
    seated.push({ ...spot, left: placed.left, top: placed.top })
    obstacles.push(pinRect(placed, box, "sack"))
  }
  return seated
}

function sackText(key, value, resources = {}, touch = false) {
  const count = Number(value) || 0
  const name = `${key[0].toUpperCase()}${key.slice(1)} ${count}`
  if (key === "wood") {
    const stone = Number(resources?.stone) || 0
    return stone > 0 ? `${name}\nStone ${stone}` : name
  }
  if (key === "food") return touch ? `${name}\nFeast 10` : `${name}\nFeast 10 · [F] 5`
  return name
}

export function hintBeacon(hint, radius = 520) {
  const angle = Number(hint?.angle) || 0
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
    label: packWord(hint)
  }
}

export function hintBeacons(hints, radius = 520) {
  const bearings = new Map()
  for (const hint of hints || []) {
    if (!hint?.kind) continue
    const beacon = bearings.get(hint.angle)
    if (beacon) beacon.label += ` · ${packWord(hint)}`
    else bearings.set(hint.angle, hintBeacon(hint, radius))
  }
  return [...bearings.values()]
}

export function rosterAnchor(players) {
  const list = players || []
  if (list.length === 0) return { x: -150, y: 40 }
  const x = list.reduce((sum, player) => sum + (Number(player.x) || 0), 0) / list.length
  const y = list.reduce((sum, player) => sum + (Number(player.y) || 0), 0) / list.length
  return { x: x - 280, y: y - 50 }
}

function packWord(hint) {
  const count = hint?.count || 1
  const kind = hint?.kind || "monster"
  const word = count === 1 ? kind : PLURAL[kind] || `${kind}s`
  return `${count} ${word}`
}

export function ignoreFocusClick(wasFocused) {
  return wasFocused === false
}

export function showReason(previous, next, now, holdMs = 2200, restick = false) {
  if (!next) return { text: "", until: 0 }
  if (restick || !previous || next !== previous.text) return { text: next, until: now + holdMs }
  return previous
}

export function reasonOpen(entry, now) {
  return !!(entry && entry.text && now < entry.until)
}

const BUILD_FOOT = { wall: 16, stone_wall: 16, tower: 16, trap: 15, field: 16, forge: 18, mage_tower: 18 }

function snapBuild(value) {
  const stepped = value / 36
  const rounded = stepped < 0 ? -Math.round(Math.abs(stepped)) : Math.round(stepped)
  return rounded * 36
}

function landHeld(x, y, claimed) {
  if (Math.hypot(x, y) <= 400) return true
  if (!Array.isArray(claimed) || claimed.length === 0) return false
  const cx = Math.floor(x / 512)
  const cy = Math.floor(y / 512)
  return claimed.some((chunk) => chunk && chunk.cx === cx && chunk.cy === cy)
}

export function placementReason(me, aim, resources, world = null) {
  if (!me || !aim) return ""
  const sx = world ? snapBuild(aim.x) : aim.x
  const sy = world ? snapBuild(aim.y) : aim.y
  const reach = me.range || 160
  if (Math.hypot(sx - me.x, sy - me.y) > reach) return "Too far"
  if (world && !landHeld(sx, sy, world.claimed)) return "The land is not held."
  if (footprintGap("keep", variantFor("keep", me.town || 0), sx, sy) < 6) return "Too close to the keep"
  if (world && Array.isArray(world.buildings)) {
    const foot = BUILD_FOOT[world.kind] || 16
    const blocked = world.buildings.some((b) => Math.hypot((b.x || 0) - sx, (b.y || 0) - sy) < (b.r || 16) + foot - 6)
    if (blocked) return "Blocked"
  }
  if (world && world.kind === "field" && Number.isInteger(world.seed)) {
    if (pictureCell(world.seed, world.attempt || 0, sx, sy) !== "meadow") return "Not meadow"
  }
  const wood = resources?.wood ?? 0
  const gold = resources?.gold ?? 0
  const stone = resources?.stone ?? 0
  if (me.cost && wood < (me.cost.wood || 0)) return "Not enough wood"
  if (me.cost && gold < (me.cost.gold || 0)) return "Not enough gold"
  if (me.cost && stone < (me.cost.stone || 0)) return "Not enough stone"
  return ""
}

export function meteorLocked(me, snap) {
  return me?.hero === "mage" && !snap?.mage_tower
}

export function partyLine(room) {
  if (!room || !room.code) return ""
  const wave = Math.max(1, Number(room.shown_wave ?? room.wave) || 1)
  const members = (room.party || []).map((member) => {
    const role = member.hero ? member.hero.charAt(0).toUpperCase() + member.hero.slice(1) : ""
    return role ? `${member.name} (${role})` : member.name
  })
  const roster = members.length ? `In keep: ${members.join(", ")}` : "Keep is empty"
  return `Keep ${room.code} · Wave ${wave} · ${roster}`
}

export function raiseLabel(upgrade) {
  if (!upgrade) return "The keep is as high as it goes"
  return `Raise the keep  ${upgrade.wood} wood ${upgrade.gold} gold`
}

export function fortifyLabel(fortify) {
  if (!fortify) return "The keep is as high as it goes"
  return `Fortify keep (+${fortify.hp} HP)  ${fortify.wood} wood ${fortify.gold} gold`
}

export function fortifyReady(fortify, resources, hero, town = 4) {
  if (!fortify) return false
  if ((resources?.wood ?? 0) < fortify.wood || (resources?.gold ?? 0) < fortify.gold) return false
  return raiseInRange(hero, town)
}

export const RAISE_REACH = 100

export function raiseInRange(hero, town = 0) {
  const x = Number(hero?.x)
  const y = Number(hero?.y)
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false
  if (Math.hypot(x, y) < RAISE_REACH) return true
  const rank = Number.isFinite(town) ? town : 0
  return footprintGap("keep", variantFor("keep", rank), x, y) <= 22
}

export function raiseReady(upgrade, resources, hero, town = 0) {
  if (!upgrade) return false
  if ((resources?.wood ?? 0) < upgrade.wood || (resources?.gold ?? 0) < upgrade.gold) return false
  return raiseInRange(hero, town)
}

export function raiseHint(hero, upgrade, town = 0, resources = null) {
  if (!upgrade) return ""
  if (!raiseInRange(hero, town)) return "Walk to the keep"
  if (resources) {
    if ((resources.gold ?? 0) < upgrade.gold) return `Need ${upgrade.gold} gold`
    if ((resources.wood ?? 0) < upgrade.wood) return `Need ${upgrade.wood} wood`
  }
  return ""
}

const CALL_GAP = Math.PI / 3.6

export function edgeCalls(monsters) {
  const rows = []
  for (const monster of monsters || []) {
    if (!Number.isFinite(monster?.x) || !Number.isFinite(monster?.y)) continue
    rows.push({
      x: monster.x,
      y: monster.y,
      kind: monster.kind,
      angle: Math.atan2(monster.y, monster.x)
    })
  }
  rows.sort((a, b) => a.angle - b.angle)
  const groups = []
  for (const row of rows) {
    const last = groups[groups.length - 1]
    if (last && last.kind === row.kind && row.angle - last.end < CALL_GAP) {
      last.x += row.x
      last.y += row.y
      last.count += 1
      last.end = row.angle
    } else {
      groups.push({ x: row.x, y: row.y, kind: row.kind, count: 1, angle: row.angle, end: row.angle })
    }
  }
  if (groups.length > 1) {
    const first = groups[0]
    const last = groups[groups.length - 1]
    const wrap = first.angle + Math.PI * 2 - last.end
    if (first.kind === last.kind && wrap < CALL_GAP) {
      first.x += last.x
      first.y += last.y
      first.count += last.count
      groups.pop()
    }
  }
  return groups.map((row) => {
    const word = row.count === 1 ? row.kind : PLURAL[row.kind] || `${row.kind}s`
    return {
      x: row.x / row.count,
      y: row.y / row.count,
      label: row.count === 1 ? word : `${row.count} ${word}`
    }
  })
}

const CALL_WIDTH = 0.1
const CALL_HEIGHT = 0.05

function callHits(left, top, end, roster) {
  if (!roster || !(roster.right > roster.left) || !(roster.bottom > roster.top)) return false
  const boxLeft = end ? left - CALL_WIDTH : left
  const boxRight = end ? left : left + CALL_WIDTH
  return boxRight > roster.left && boxLeft < roster.right && top + CALL_HEIGHT > roster.top && top < roster.bottom
}

export function callAnchor(x, y, roster, bar) {
  let left = clamp(x, 0.06, 0.94)
  let top = clamp(y, 0.08, 0.78)
  let end = left > 0.5
  const barBottom = Number(bar?.bottom) || 0
  if (barBottom > 0 && top < barBottom + 0.03) top = barBottom + 0.05
  if (callHits(left, top, end, roster)) {
    const parkLeft = roster.left - 0.012
    // A left-hand roster used to shove the call to its left edge and then
    // clamp that point back onto the names. The label grew right, through them.
    if (parkLeft >= 0.04 && parkLeft - CALL_WIDTH >= 0.02) {
      left = parkLeft
      end = true
    } else {
      left = roster.right + 0.012
      end = false
    }
  }
  left = clamp(left, 0.04, 0.96)
  top = clamp(top, 0.06, 0.78)
  if (callHits(left, top, end, roster)) top = clamp(roster.bottom + 0.04, 0.06, 0.78)
  return { left, top, end }
}

export function spreadCalls(anchors) {
  const placed = []
  for (const anchor of anchors || []) {
    let top = anchor.top
    for (const other of placed) {
      if (Math.abs(other.left - anchor.left) < 0.14 && Math.abs(other.top - top) < 0.055) {
        top = Math.min(0.78, other.top + 0.07)
      }
    }
    placed.push({ ...anchor, top })
  }
  return placed
}

export function waveAnchor(hero) {
  if (!hero || !Number.isFinite(hero.x) || !Number.isFinite(hero.y)) return { x: KEEP_SIGN.x, y: KEEP_SIGN.y }
  return { x: hero.x - 64, y: hero.y - 64 }
}

function pinMetrics(box, anchor) {
  const width = box?.width || 0
  const height = box?.height || 0
  if (anchor === "corner") return { shiftX: 0, shiftY: 0, tailX: width, tailY: height, hang: 0 }
  if (anchor === "sack") return { shiftX: width / 2, shiftY: height, tailX: width / 2, tailY: 0, hang: 1 }
  return { shiftX: width / 2, shiftY: height * 1.2, tailX: width / 2, tailY: 0, hang: 1.2 }
}

function pinLimits(view, box, anchor, floor, cap) {
  const { shiftX, shiftY, tailX, tailY } = pinMetrics(box, anchor)
  const corner = anchor === "corner"
  const minX = 8 + shiftX
  const maxX = Math.max(minX, view.width - 8 - tailX)
  const minY = Math.max(8 + shiftY, (Number(floor) || 0) + shiftY)
  let maxY = Math.max(minY, view.height - (corner ? 8 + tailY : 72))
  if (Number.isFinite(cap)) maxY = Math.max(minY, Math.min(maxY, cap))
  return { minX, maxX, minY, maxY }
}

export function captionCap(anchor, box, limit) {
  const height = box?.height || 0
  if (anchor === "corner") return limit - height
  if (anchor === "sack") return limit
  return limit + height * 0.2
}

export function seatCaptions(roster, relic, view, limit, floor = 0, extra) {
  const rosterBox = roster?.box || { width: 0, height: 0 }
  const relicBox = relic?.box || { width: 0, height: 0 }
  const blocks = (extra || []).filter(Boolean)
  const rosterSpot = roster?.spot
    ? seatPin(roster.spot, view, rosterBox, blocks, "corner", floor, captionCap("corner", rosterBox, limit))
    : null
  const relicBlocks = rosterSpot ? [...blocks, pinRect(rosterSpot, rosterBox, "corner")] : blocks
  const relicSpot = relic?.spot
    ? seatPin(relic.spot, view, relicBox, relicBlocks, "chip", floor, captionCap("chip", relicBox, limit))
    : null
  return { roster: rosterSpot, relic: relicSpot }
}

export function seatPhoneHud({ view, sacks, boxes, keep, heart, controls, roster, relic, limit, floor }) {
  const fixed = [...(controls || []), heart].filter(Boolean)
  const seated = seatSacks(sacks, view, boxes, keep, fixed)
  const sackRects = seated.map((spot, i) => (spot ? pinRect(spot, boxes?.[i] || { width: 0, height: 0 }, "sack") : null)).filter(Boolean)
  const captions = seatCaptions(roster, relic, view, limit, floor, [...fixed, keep, ...sackRects].filter(Boolean))
  return { sacks: seated, roster: captions.roster, relic: captions.relic }
}

export function callRect(anchor, box, view) {
  const width = box?.width || 0
  const height = box?.height || 0
  const x = (Number(anchor?.left) || 0) * (view?.width || 0)
  const y = (Number(anchor?.top) || 0) * (view?.height || 0)
  if (anchor?.end) return { left: x - width, top: y, right: x, bottom: y + height }
  return { left: x, top: y, right: x + width, bottom: y + height }
}

export function parkCall(anchor, box, obstacles, view) {
  const parked = parkRect(callRect(anchor, box, view), obstacles, {
    left: 4,
    top: 4,
    right: Math.max(4, (view?.width || 0) - 4),
    bottom: Math.max(4, (view?.height || 0) - 4)
  })
  const width = view?.width || 1
  const height = view?.height || 1
  return { left: parked.left / width, top: parked.top / height, end: false, label: anchor?.label }
}

export function parkRect(rect, obstacles, bounds) {
  const width = Math.max(0, (rect?.right || 0) - (rect?.left || 0))
  const height = Math.max(0, (rect?.bottom || 0) - (rect?.top || 0))
  const minL = bounds?.left || 0
  const minT = bounds?.top || 0
  const maxL = Math.max(minL, (bounds?.right || minL) - width)
  const maxT = Math.max(minT, (bounds?.bottom || minT) - height)
  const home = {
    left: clamp(rect?.left, minL, maxL),
    top: clamp(rect?.top, minT, maxT)
  }
  home.right = home.left + width
  home.bottom = home.top + height
  const blocks = (obstacles || []).filter((block) => block && block.right > block.left && block.bottom > block.top)
  const hit = (box) => {
    let area = 0
    for (const block of blocks) {
      area += overlapArea(box, {
        left: block.left - 1,
        top: block.top - 1,
        right: block.right + 1,
        bottom: block.bottom + 1
      })
    }
    return area
  }
  if (hit(home) === 0) return home
  let best = home
  let bestArea = hit(home)
  let bestDist = Infinity
  const consider = (left, top) => {
    const x = clamp(left, minL, maxL)
    const y = clamp(top, minT, maxT)
    const box = { left: x, top: y, right: x + width, bottom: y + height }
    const area = hit(box)
    const dist = (x - home.left) ** 2 + (y - home.top) ** 2
    if (area < bestArea || (area === bestArea && dist < bestDist)) {
      best = box
      bestArea = area
      bestDist = dist
    }
    return box
  }
  // Push clear of each block, then a coarse grid. The 4px sweep runs only
  // when those two still overlap something.
  let current = home
  for (let pass = 0; pass < 8 && hit(current) > 0; pass += 1) {
    let moved = false
    for (const block of blocks) {
      if (!rectsOverlap(current, block)) continue
      const options = [
        consider(current.left, block.top - height),
        consider(current.left, block.bottom),
        consider(block.left - width, current.top),
        consider(block.right, current.top)
      ]
      for (const box of options) {
        if (hit(box) < hit(current)) {
          current = box
          moved = true
        }
      }
    }
    if (!moved) break
  }
  if (bestArea === 0) return best
  const step = 16
  const stepsX = Math.max(1, Math.ceil((maxL - minL) / step))
  const stepsY = Math.max(1, Math.ceil((maxT - minT) / step))
  for (let ix = 0; ix <= stepsX; ix += 1) {
    const left = minL + ((maxL - minL) * ix) / stepsX
    for (let iy = 0; iy <= stepsY; iy += 1) {
      const top = minT + ((maxT - minT) * iy) / stepsY
      consider(left, top)
    }
  }
  if (bestArea > 0) {
    const fine = 4
    const fineX = Math.max(1, Math.ceil((maxL - minL) / fine))
    const fineY = Math.max(1, Math.ceil((maxT - minT) / fine))
    for (let ix = 0; ix <= fineX; ix += 1) {
      const left = minL + ((maxL - minL) * ix) / fineX
      for (let iy = 0; iy <= fineY; iy += 1) {
        const top = minT + ((maxT - minT) * iy) / fineY
        consider(left, top)
      }
    }
  }
  return best
}

export function pinRect(spot, box, anchor = "chip") {
  const width = box?.width || 0
  const height = box?.height || 0
  const left = Number(spot?.left) || 0
  const top = Number(spot?.top) || 0
  const { hang } = pinMetrics(box, anchor)
  if (anchor === "corner") return { left, top, right: left + width, bottom: top + height }
  const x = left - width / 2
  const y = top - height * hang
  return { left: x, top: y, right: x + width, bottom: y + height }
}

export function rectsOverlap(a, b) {
  if (!a || !b) return false
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}

function overlapArea(a, b) {
  const width = Math.min(a.right, b.right) - Math.max(a.left, b.left)
  const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
  if (width <= 0 || height <= 0) return 0
  return width * height
}

export function visiblePin(spot, view, box, anchor = "chip", floor = 0, cap = Infinity) {
  if (!spot || !(view?.width > 0) || !(view?.height > 0)) return spot
  const { minX, maxX, minY, maxY } = pinLimits(view, box, anchor, floor, cap)
  return {
    left: clamp(spot.left, minX, maxX),
    top: clamp(spot.top, minY, maxY)
  }
}

function visualBounds(view, box, anchor, floor, cap) {
  const { minX, maxX, minY, maxY } = pinLimits(view, box, anchor, floor, cap)
  const { shiftX, shiftY } = pinMetrics(box, anchor)
  const width = box?.width || 0
  const height = box?.height || 0
  return {
    left: minX - shiftX,
    top: minY - shiftY,
    right: maxX - shiftX + width,
    bottom: maxY - shiftY + height
  }
}

function spotFromRect(rect, box, anchor) {
  const { shiftX, shiftY } = pinMetrics(box, anchor)
  return { left: rect.left + shiftX, top: rect.top + shiftY }
}

export function seatPin(spot, view, box, obstacles, anchor = "chip", floor = 0, cap = Infinity) {
  const home = visiblePin(spot, view, box, anchor, floor, cap)
  if (!home || !(view?.width > 0) || !(view?.height > 0)) return home
  const parked = parkRect(pinRect(home, box, anchor), obstacles, visualBounds(view, box, anchor, floor, cap))
  return spotFromRect(parked, box, anchor)
}

export function rangeRingState(armed, range) {
  const radius = Number(range) || 0
  const on = !!armed && radius > 0
  return { on, radius: on ? radius : 0 }
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, Number(value) || 0))
}

export function bonusCopy(snap) {
  return {
    forge: snap?.forge ? "Forge is lit +15%" : "Forge +15%",
    spire: snap?.mage_tower ? "Spire lit · recover faster" : "Spire · recover faster",
    relics: (snap?.relics || []).map((name) => RELIC[name] || name)
  }
}

// A per-paint memo for layout reads. get(key, read) calls read once per key
// until drop(key) or clear(). reads counts the calls that reached the DOM.
export function rectMemo() {
  const seen = new Map()
  const memo = {
    reads: 0,
    get(key, read) {
      if (seen.has(key)) return seen.get(key)
      memo.reads += 1
      const value = read()
      seen.set(key, value)
      return value
    },
    // A node that moved or changed text reads fresh next time.
    drop(key) {
      seen.delete(key)
    },
    clear() {
      seen.clear()
    }
  }
  return memo
}

// Everything the pinned captions are seated from: the scene, where the camera
// puts the keep and the hero, the window, and the text that sizes the pins.
// Two paints with equal keys seat every caption in the same spot, so the
// second one reads no layout at all. The countdown and cooldowns tick every
// snapshot but only change text inside fixed boxes.
export function hudLayoutKey({ scene, keepPoint, heroPoint, width, height, armed, look, text, controls }) {
  const point = (p) => (p ? `${Math.round(p.x * 4096)},${Math.round(p.y * 4096)},${p.behind ? 1 : 0}` : "-")
  return [scene, point(keepPoint), point(heroPoint), width, height, armed || "", look || "", text || "", controls || ""].join("|")
}

// The fixed controls the captions are seated around, as a string read from
// attributes and text only, so building it forces no layout. A control that
// shows, hides, or changes its words (a cooldown, the context button) moves
// the captions on the next pass.
export const SEAT_CONTROLS =
  ".hud-top, .builds, .skills, [data-touch-pad], [data-touch], [data-touch-context], [data-volume], [data-raise], [data-copy], [data-mute], [data-start], .stick"

// Where a HUD pass left its nodes, from inline style and hidden only.
export function seatedLook(nodes) {
  let out = ""
  for (const node of nodes) out += `${node.hidden ? 0 : 1}${node.style.cssText}|`
  return out
}

export function controlsLook(nodes) {
  let out = ""
  for (const node of nodes) out += `${node.hidden ? 0 : 1}${node.className}:${node.textContent}|`
  return out
}
