import { boardingPosition, daylight, keep, threat } from "./signals.js"
import { paintClock } from "./sky.js"
import { icon } from "./icons.js"
import { nearby } from "./atlas.js"
import { showOutcome } from "./voyage.js"

const $ = (selector) => document.querySelector(selector)
const touch = matchMedia("(pointer: coarse)")
const abilities = {
  knight: ["sword", "bash", "Shield bash", "rally", "Rally"],
  ranger: ["bow", "volley", "Volley", "storm", "Arrow storm"],
  mage: ["staff", "frost", "Frost nova", "meteor", "Meteor"]
}
const claims = {
  mine: "Mine · +2 stone",
  village: "Reclaim · 2 stone",
  shrine: "Heal party and keep",
  ruin: "Search ruins"
}
const conditions = { dawn: "Survive night one", night: "Survive night two", outpost: "Reclaim a village" }
const builds = ["wall", "tower", "repair"]
const perks = ["might", "haste", "vigor"]

function glyph(node, symbol) {
  const old = node.querySelector(":scope > canvas")
  if (old && node.dataset.icon === symbol) return
  node.dataset.icon = symbol
  if (old) old.replaceWith(icon(symbol))
  else node.prepend(icon(symbol))
}

function position(node, x, y) {
  node.style.left = x / 12.8 + "%"
  node.style.top = y / 7.2 + "%"
}

function cooldown(button, remaining, total, reset) {
  if (remaining > 0) {
    button.dataset.cd = remaining
    button.style.setProperty("--shade", (remaining / total) * 360 + "deg")
    button.classList.remove("ready")
  } else if (button.dataset.cd) {
    delete button.dataset.cd
    if (!reset && button.dataset.action !== "strike") button.classList.add("ready")
  }
}

function inspect(button, preview) {
  const details = $("#details")
  let timer, inspected
  function show() {
    details.textContent = button.getAttribute("aria-label")
    details.hidden = false
    preview(button)
  }
  function hide() {
    clearTimeout(timer)
    details.hidden = true
    preview(null)
  }
  button.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "mouse") show()
  })
  button.addEventListener("focus", () => {
    if (button.matches(":focus-visible")) show()
  })
  button.addEventListener("pointerleave", hide)
  button.addEventListener("blur", hide)
  button.addEventListener("pointercancel", hide)
  button.addEventListener("pointerdown", (e) => {
    inspected = false
    if (e.pointerType === "mouse") return
    timer = setTimeout(() => {
      inspected = true
      show()
    }, 360)
  })
  button.addEventListener("pointerup", hide)
  button.addEventListener(
    "click",
    (e) => {
      if (inspected && e.detail) e.stopImmediatePropagation()
      inspected = false
      hide()
    },
    true
  )
  button.oncontextmenu = (e) => e.preventDefault()
}

export function createHud(command, message, paintMap) {
  const field = $("#field")
  const atlas = $("#atlas")
  const notice = $("#details")
  const star = $("#star")
  const picker = $("#perks")
  const pad = $("#builds")
  const forge = $("#maintenance")
  const target = $("#target")
  const beacon = $("#beacon")
  const claim = $("#claim")
  const recall = $("#recall")
  const sail = $("#sail")
  const mode = $("#symbol-mode")
  const clock = $("#clock")
  const strike = $('[data-action="strike"]')
  const skill = $('[data-action="skill"]')
  const ultimate = $('[data-action="ultimate"]')
  const powers = [...document.querySelectorAll("#combat button"), recall]
  const offers = [...document.querySelectorAll("[data-kind]")]
  const choices = [...picker.querySelectorAll("button")]
  let state,
    me,
    focus,
    camera = { x: 0, y: 0 },
    hovered,
    preview,
    signal,
    gate
  let purseUntil = 0
  let alarmUntil = 0
  let retaliationUntil = 0
  let symbols = localStorage.getItem("siege-symbols") === "on"

  for (const node of document.querySelectorAll("[data-icon]")) glyph(node, node.dataset.icon)
  function displayMode() {
    $("#match").classList.toggle("symbols", symbols)
    mode.setAttribute("aria-pressed", String(symbols))
    glyph(mode, symbols ? "scroll" : "eye")
    if (!atlas.hidden) paintMap(symbols)
  }
  displayMode()
  mode.onclick = () => {
    symbols = !symbols
    localStorage.setItem("siege-symbols", symbols ? "on" : "off")
    displayMode()
  }
  for (const button of document.querySelectorAll("#match .coin")) {
    inspect(button, (current) => {
      preview = current?.dataset.kind || current?.dataset.upgrade
    })
  }

  function show(panel) {
    focus = panel
    notice.hidden = true
    preview = null
    atlas.hidden = panel?.type !== "atlas"
    picker.hidden = panel?.type !== "perks"
    pad.hidden = panel?.type !== "site"
    forge.hidden = panel?.type !== "keep"
    if (!atlas.hidden) paintMap(symbols)
    if (!picker.hidden) {
      const x = me.x - camera.x,
        y = me.y - camera.y
      const above = touch.matches && y > 400 && (x < 555 || x > 680)
      position(picker, Math.min(780, Math.max(480, x)), above ? y - 186 : Math.min(584, y + 100))
    }
    if (!pad.hidden) {
      const site = state.sites[panel.id]
      const x = site.x - camera.x,
        y = site.y - camera.y
      position(pad, Math.max(166, Math.min(1114, x)), Math.min(540, Math.max(146, y < 230 ? y + 108 : y - 112)))
    }
  }

  function available() {
    return state && state.phase !== "over" && me.hp > 0
  }
  function map(open = atlas.hidden) {
    show(open && state && state.phase !== "over" ? { type: "atlas" } : null)
  }
  function upgrade(kind) {
    if (!available() || !me.points || (kind === "haste" && !me.canHaste)) return
    command("upgrade", { kind })
    show(null)
  }
  function openStar() {
    if (available() && me.points) show(picker.hidden ? { type: "perks" } : null)
  }
  function buy(kind, site) {
    if (!available() || state.ship) return
    if (state.wood < state.costs[kind]) return message("Need more timber", "wood")
    if (kind === "repair" && state.hp === state.maxHp) return message("Keep at full health", "vigor")
    if (site && state.enemies.some((e) => Math.hypot(e.x - site.x, e.y - site.y) < 40))
      return message("Clear the site first", "sword")
    command("build", { kind, site: site?.id })
    show(null)
  }
  function board() {
    if (!me.canSail) return
    show(null)
    command("move", { x: 0, y: 0 })
    showOutcome(state)
  }
  function shortcut(key) {
    if (key === "Escape") return show(null)
    if (key === "KeyM") return map()
    if (!available()) return
    if (key === "KeyU") return openStar()
    if (key === "KeyF") {
      if (focus) return
      return me.canSail ? board() : command("claim")
    }
    const n = Number(key.slice(-1)) - 1
    if (!picker.hidden) return upgrade(perks[n])
    if (state.ship) return
    const kind = builds[n]
    if (kind === "repair") return buy(kind)
    if (focus?.type === "site") return buy(kind, state.sites[focus.id])
    if (state.wood < state.costs[kind]) return message("Need more timber", "wood")
    show(focus?.kind === kind ? null : { type: "armed", kind })
  }
  function point(event) {
    const rect = field.getBoundingClientRect()
    const x = camera.x + ((event.clientX - rect.left) * 1280) / rect.width
    const y = camera.y + ((event.clientY - rect.top) * 720) / rect.height
    return { x, y }
  }
  function siteAt(event) {
    const { x, y } = point(event)
    return state.sites.find((s) => Math.hypot(s.x - x, s.y - y) < 52)
  }

  field.onpointermove = (event) => (hovered = state.ship ? null : siteAt(event)?.id)
  field.onpointerleave = () => (hovered = null)
  field.onpointerdown = (event) => {
    if (!available()) return show(null)
    if (state.ship) {
      const { x, y } = point(event)
      const { ship } = state
      if (!focus && me.canSail && Math.abs(x - ship.x) < 90 && y >= ship.y - 148 && y <= ship.y + 8) return board()
      return show(null)
    }
    const site = siteAt(event)
    if (!site) {
      if (focus) show(null)
      else command("strike")
    } else if (site.kind) {
      show(null)
      message(site.hp + " / " + site.maxHp, site.kind)
    } else if (focus?.type === "armed") buy(focus.kind, site)
    else show(focus?.id === site.id ? null : { type: "site", id: site.id })
  }
  for (const button of offers) {
    button.onclick = () => buy(button.dataset.kind, state.sites[focus?.id])
  }
  for (const button of choices) button.onclick = () => upgrade(button.dataset.upgrade)
  star.onclick = openStar
  sail.onclick = board
  $("#horn").onclick = () => {
    show(null)
    command("start")
  }
  $("#keep").onclick = () => show(forge.hidden ? { type: "keep" } : null)
  $("#map-toggle").onclick = () => map()
  $("#close-map").onclick = () => map(false)
  $("#instructions").onclick = () => $("#guide").showModal()

  function prices() {
    for (const button of offers) {
      const kind = button.dataset.kind
      const cost = state.costs[kind]
      const label = kind[0].toUpperCase() + kind.slice(1)
      button.setAttribute("aria-label", label + " · " + cost + " timber")
      button.disabled = state.wood < cost || (kind === "repair" && state.hp === state.maxHp)
      const row = button.querySelector(".cost")
      row.replaceChildren()
      for (let i = 0; i < cost; i++) {
        const log = document.createElement("i")
        if (i < state.wood) log.className = "paid"
        row.append(log)
      }
    }
  }

  function observe(view, hero, before, now, changes) {
    state = view
    me = hero
    const reset = before?.terrainSeed !== state.terrainSeed
    const { phase, wave, wood, stone, hp, maxHp, time } = state
    const finished = phase === "over"
    const peace = !!view.ship
    if (reset) {
      alarmUntil = retaliationUntil = 0
      const [weapon, special, skillName, power, powerName] = abilities[me.role]
      glyph(strike, weapon)
      glyph(skill, special)
      skill.setAttribute("aria-label", skillName)
      glyph(ultimate, power)
      ultimate.setAttribute("aria-label", powerName)
      hovered = null
    }
    if (
      reset ||
      finished ||
      (peace && !before.ship) ||
      (!me.hp && atlas.hidden) ||
      (!me.points && !picker.hidden) ||
      (focus?.type === "site" && state.sites[focus.id].kind)
    )
      show(null)
    if (reset || phase !== before.phase) {
      $("#match").classList.toggle("peace", peace)
      $("#combat").hidden = peace
      if (peace) hovered = null
    }
    if (reset || wood !== before.wood || stone !== before.stone) purseUntil = now + 2400
    if (reset || wood !== before.wood || hp !== before.hp) prices()
    const updating = focus && focus.type !== "perks"
    $("#stores").hidden = !updating && now > purseUntil
    $("#stock").textContent = wood
    $("#stone").textContent = stone
    $("#health").textContent = hp + " / " + maxHp
    $("#meter").max = maxHp
    $("#meter").value = hp
    $("#keep").setAttribute("aria-label", "Keep · " + hp + " / " + maxHp + " · Repair")
    $("#keep").classList.toggle("damaged", hp < maxHp)
    $("#invite").setAttribute("aria-label", "Invite · " + view.players.length)
    $("#invite b").textContent = view.players.length
    $("#progress").textContent = view.liberated + "/4"
    $("#map-toggle").setAttribute("aria-label", "Map · " + view.landName + " · " + view.liberated + "/4")
    const night = phase === "night"
    const sky = daylight(view)
    paintClock(clock, sky)
    const bell = changes.find((s) => s.kind === "bell")
    if (bell) {
      clock.dataset.bell = bell.seconds
      clock.animate([{ boxShadow: "0 0 0 2px #fff3a7, 0 0 12px 4px #ff9833" }, { boxShadow: "0 0 0 13px #fff3a700" }], {
        duration: 1000
      })
    }
    if (sky.stage !== "dusk" || time > 12) delete clock.dataset.bell
    clock.setAttribute("aria-label", (night ? "Night " : "Prepare ") + wave + (time ? " · " + time + "s" : ""))
    clock.querySelector("b").textContent = time ? time + "s" : wave
    $("#horn").hidden = phase !== "build"
    ultimate.disabled = !night
    for (const button of powers) {
      const key = button.dataset.action
      cooldown(button, me[key], me.durations[key], reset)
    }
    star.hidden = !available() || !me.points || !!focus
    star.querySelector("b").textContent = me.points > 1 ? me.points : ""
    star.setAttribute("aria-label", "Level up ×" + me.points)
    choices[1].disabled = !me.canHaste
    recall.hidden = !available() || (peace ? me.canSail : Math.hypot(me.x - keep.x, me.y - keep.y) < 300)
    recall.disabled = !!me.recall
    sail.hidden = !me.canSail || !!focus
    const location = nearby(view, me)
    claim.hidden = !available() || !location || !!focus
    if (location) {
      const locked = location.kind === "village" && stone < 2
      $("#stones").hidden = location.kind !== "village"
      claim.classList.toggle("short", locked)
      glyph(claim, locked ? "lock" : location.kind)
      claim.setAttribute("aria-label", locked ? "Need 2 stone · Find a mine" : claims[location.kind])
    }
    if (changes.some((s) => s.kind === "damage")) alarmUntil = now + 1500
    if (changes.some((s) => s.kind === "retaliate")) retaliationUntil = now + 2800
    const danger = night && (threat(state) || now < alarmUntil)
    $("#keep").classList.toggle("alarm", !!danger)
    const far = Math.hypot(me.x - keep.x, me.y - keep.y) > 540
    const road = state.lanes[state.retaliation]
    if (peace) signal = me.canSail ? null : { ...state.ship, kind: "ship" }
    else if (danger && far) signal = { ...keep, kind: "keep" }
    else if (road && now < retaliationUntil) signal = { ...road, kind: "gate" }
    else signal = state.enemies.find((e) => e.kind === "hexer") || state.cache
    beacon.hidden = !signal || finished
    if (signal) {
      glyph(beacon, signal.kind || "chest")
      const names = { hexer: "Hexer", keep: "Keep under attack", gate: "Retaliation", ship: "Skyship · Return home" }
      beacon.setAttribute("aria-label", names[signal.kind] || "Dawn chest · +4 timber")
    }
    gate = view.gates.find((g) => g.hp && Math.hypot(me.x - g.x, me.y - g.y) < 410)
    target.hidden = !gate || !available()
    if (gate) {
      const sealed = gate.seals.length > 0
      const ready = me.gateTarget === gate.id
      target.dataset.state = sealed ? "sealed" : ready ? "ready" : "approach"
      target.setAttribute("aria-label", sealed ? "Sealed gate" : ready ? "Strike gate" : "Move closer")
      target.dataset.seals = gate.seals.join(" ")
      target.setAttribute("aria-description", gate.seals.map((key) => conditions[key]).join(" · "))
    }
    strike.classList.toggle("locked-on", me.gateTarget != null)
    if (!atlas.hidden) paintMap(symbols)
  }

  function place(scene, player, lens) {
    camera = lens
    const x = player.x - lens.x,
      y = player.y - lens.y
    if (!star.hidden) {
      const high = y < (touch.matches ? 294 : 230)
      position(star, high ? x - 112 : x, high ? Math.max(164, y - 32) : y - (touch.matches ? 134 : 120))
    }
    if (!claim.hidden) position(claim, x + (touch.matches ? 102 : 80), y - 18)
    if (!sail.hidden) {
      const [u, v] = boardingPosition(scene.ship, scene.players, player, lens)
      position(sail, u - lens.x, v - lens.y)
    }
    if (!beacon.hidden) {
      const u = signal.x - lens.x,
        v = signal.y - lens.y
      const height = signal.kind === "ship" ? 166 : signal.kind ? 83 : 38
      const offscreen = u < 18 || u > 1262 || v < height + 12 || v > 700
      beacon.classList.toggle("remote", offscreen)
      const angle = offscreen ? Math.atan2(v - 360, u - 640) : Math.PI / 2
      beacon.style.setProperty("--angle", angle + "rad")
      position(
        beacon,
        offscreen ? 640 + Math.cos(angle) * 560 : u,
        offscreen ? 360 + Math.sin(angle) * 243 : v - height
      )
    }
    if (!target.hidden) position(target, gate.x - lens.x, gate.y - lens.y - 42)
    if (focus?.type === "site") {
      const site = scene.sites[focus.id]
      if (Math.abs(site.x - lens.x - 640) > 620 || Math.abs(site.y - lens.y - 360) > 350) show(null)
    }
  }

  return {
    observe,
    place,
    shortcut,
    map,
    get symbols() {
      return symbols
    },
    get reach() {
      if (!gate) return me.reach
      if (me.gateTarget != null) return state.gateReach
      const enemy = state.enemies.some((e) => Math.hypot(me.x - e.x, me.y - e.y) <= me.reach)
      return enemy ? me.reach : state.gateReach
    },
    get hover() {
      return focus?.id ?? hovered
    },
    get chosen() {
      return focus?.kind || (focus?.type === "site" ? preview : null)
    },
    get perk() {
      return focus?.type === "perks" && preview
    }
  }
}
