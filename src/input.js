const MOVE_KEYS = new Set([
  'w',
  'a',
  's',
  'd',
  'arrowup',
  'arrowdown',
  'arrowleft',
  'arrowright',
])

function axis(negative, positive) {
  return (positive ? 1 : 0) - (negative ? 1 : 0)
}

export function axesFromStick(nx, ny) {
  if (Math.hypot(nx, ny) < 0.18) return { x: 0, z: 0 }
  return { x: nx, z: -ny }
}

export function createInput() {
  const pressed = new Set()
  const touch = {
    active: false,
    x: 0,
    z: 0,
    run: false,
    wave: false,
  }
  let waveEdge = false

  function onKeyDown(event) {
    const key = event.key.toLowerCase()
    if (MOVE_KEYS.has(key) || key === 'shift' || key === 'e' || key === ' ') {
      event.preventDefault()
    }
    if (event.repeat) return
    pressed.add(key)
    if (key === 'e') waveEdge = true
  }

  function onKeyUp(event) {
    pressed.delete(event.key.toLowerCase())
  }

  function onBlur() {
    pressed.clear()
    touch.run = false
    touch.wave = false
  }

  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)

  function keyboard() {
    return {
      x: axis(pressed.has('a') || pressed.has('arrowleft'), pressed.has('d') || pressed.has('arrowright')),
      z: axis(pressed.has('s') || pressed.has('arrowdown'), pressed.has('w') || pressed.has('arrowup')),
      run: pressed.has('shift'),
      wave: pressed.has('e'),
    }
  }

  function snapshot() {
    const keys = keyboard()
    const wavePressed = waveEdge
    waveEdge = false
    return {
      x: touch.active ? touch.x : keys.x,
      z: touch.active ? touch.z : keys.z,
      run: keys.run || touch.run,
      wave: keys.wave || touch.wave,
      wavePressed,
    }
  }

  function attachTouch(stick, knob, runButton, waveButton) {
    let pointerId = null

    function travelRadius() {
      const stickRect = stick.getBoundingClientRect()
      const knobRect = knob.getBoundingClientRect()
      return Math.max(12, (stickRect.width - knobRect.width) / 2)
    }

    function place(event) {
      const rect = stick.getBoundingClientRect()
      const maxRadius = travelRadius()
      const dx = event.clientX - (rect.left + rect.width / 2)
      const dy = event.clientY - (rect.top + rect.height / 2)
      const distance = Math.hypot(dx, dy) || 1
      const scale = distance > maxRadius ? maxRadius / distance : 1
      const knobX = dx * scale
      const knobY = dy * scale
      knob.style.transform = `translate(${knobX}px, ${knobY}px)`
      const nx = knobX / maxRadius
      const ny = knobY / maxRadius
      const axes = axesFromStick(nx, ny)
      touch.x = axes.x
      touch.z = axes.z
      touch.active = true
    }

    function end(event) {
      if (event.pointerId !== pointerId) return
      pointerId = null
      touch.active = false
      touch.x = 0
      touch.z = 0
      knob.style.transform = 'translate(0px, 0px)'
    }

    stick.addEventListener('pointerdown', (event) => {
      pointerId = event.pointerId
      stick.setPointerCapture(event.pointerId)
      place(event)
    })
    stick.addEventListener('pointermove', (event) => {
      if (event.pointerId !== pointerId) return
      place(event)
    })
    stick.addEventListener('pointerup', end)
    stick.addEventListener('pointercancel', end)

    function hold(button, key) {
      const down = (event) => {
        event.preventDefault()
      touch[key] = true
      if (key === 'wave') waveEdge = true
      button.classList.add('held')
      }
      const up = () => {
        touch[key] = false
        button.classList.remove('held')
      }
      button.addEventListener('pointerdown', down)
      button.addEventListener('pointerup', up)
      button.addEventListener('pointercancel', up)
    }

    hold(runButton, 'run')
    hold(waveButton, 'wave')
  }

  return { snapshot, attachTouch }
}
