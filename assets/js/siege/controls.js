export function controls(command, choose, map) {
  const held = new Set()
  const movement = {
    KeyW: [0, -1],
    KeyS: [0, 1],
    KeyA: [-1, 0],
    KeyD: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowRight: [1, 0],
    ArrowLeft: [-1, 0]
  }
  const actions = { Space: "strike", KeyQ: "skill", KeyE: "dash", KeyR: "ultimate", KeyB: "recall", KeyF: "claim" }
  const builds = { Digit1: "wall", Digit2: "tower", Digit3: "repair", Escape: null }
  let direction = { x: 0, y: 0 }
  const resendMovement = () => command("move", direction)
  function move(x, y) {
    direction = { x, y }
    resendMovement()
  }
  function keyboardMove() {
    let x = 0,
      y = 0
    for (const code of held) {
      x += movement[code]?.[0] || 0
      y += movement[code]?.[1] || 0
    }
    move(Math.sign(x), Math.sign(y))
  }
  window.addEventListener("keydown", (event) => {
    const key = event.code
    if (key === "KeyM" && !event.repeat) return map()
    if (key === "Escape") map(false)
    if (event.ctrlKey || event.metaKey || event.altKey || !(movement[key] || actions[key] || key in builds)) return
    event.preventDefault()
    if (event.repeat) return
    held.add(key)
    if (movement[key]) keyboardMove()
    if (actions[key]) command(actions[key])
    if (key in builds) choose(builds[key])
  })
  window.addEventListener("keyup", (event) => {
    held.delete(event.code)
    if (movement[event.code]) keyboardMove()
  })
  for (const button of document.querySelectorAll("[data-kind]")) button.onclick = () => choose(button.dataset.kind)
  for (const button of document.querySelectorAll("[data-action]")) {
    const name = button.dataset.action
    button.onpointerdown = (event) => {
      button.setPointerCapture(event.pointerId)
      if (name === "strike") held.add("touch")
      command(name)
    }
    button.onlostpointercapture = () => {
      if (name === "strike") held.delete("touch")
    }
    button.onclick = (event) => {
      if (!event.detail) command(name)
    }
  }
  const striking = () => held.has("touch") || held.has("Space")
  setInterval(() => {
    if (striking()) command("strike")
  }, 50)
  const stick = document.querySelector("#stick")
  function steer(event) {
    if (!stick.hasPointerCapture(event.pointerId)) return
    const box = stick.getBoundingClientRect()
    const dx = event.clientX - box.left - box.width / 2
    const dy = event.clientY - box.top - box.height / 2
    const scale = Math.max(box.width * 0.3, Math.hypot(dx, dy))
    stick.firstElementChild.style.transform = "translate(" + (dx / scale) * 80 + "%," + (dy / scale) * 80 + "%)"
    move(dx / scale, dy / scale)
  }
  stick.onpointerdown = (event) => {
    stick.setPointerCapture(event.pointerId)
    steer(event)
  }
  stick.onpointermove = steer
  stick.onlostpointercapture = () => {
    stick.firstElementChild.style.transform = ""
    move(0, 0)
  }
  window.addEventListener("blur", () => {
    held.clear()
    move(0, 0)
  })
  return { striking, resendMovement }
}
