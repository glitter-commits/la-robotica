import { makeAvatar } from './hud/avatar.js'
import { icons } from './hud/icons.js'
import { stations, tracks } from './lounge.js'
import './lounge.css'

// Short original loops, started only by a tap and stopped on exit.
function player() {
  let audio, timer
  const queue = []
  function stop() {
    clearInterval(timer)
    timer = null
    queue.length = 0
  }
  function play(track, onStart) {
    if (!window.AudioContext) return
    if (timer) {
      if (queue.length === tracks.length) queue.shift()
      queue.push(track)
      return
    }
    onStart(track)
    audio ??= new AudioContext()
    audio.resume()
    const phrase = [
      [220, 330, 440, 330, 262, 392, 330, 294],
      [196, 294, 392, 494, 440, 330, 247, 294],
      [165, 330, 392, 494, 587, 494, 392, 330],
    ][track]
    let beat = 0
    function note() {
      if (beat && beat % phrase.length === 0 && queue.length) {
        clearInterval(timer)
        timer = null
        play(queue.shift(), onStart)
        return
      }
      const voice = audio.createOscillator()
      const gain = audio.createGain()
      const now = audio.currentTime
      voice.frequency.value = phrase[beat++ % phrase.length]
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(0.045, now + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45)
      voice.connect(gain).connect(audio.destination)
      voice.start()
      voice.stop(now + 0.46)
    }
    note()
    timer = setInterval(note, [310, 405, 235][track])
  }
  return { play, stop }
}

export function mountLounge(room, cards) {
  const music = player()
  let selected = room.crew[0]
  const toggle = document.createElement('button')
  toggle.className = 'dock-btn'
  toggle.id = 'lounge-toggle'
  toggle.textContent = 'Lounge'
  toggle.setAttribute('aria-haspopup', 'dialog')
  document.querySelector('.dock').append(toggle)

  const panel = document.createElement('dialog')
  panel.id = 'lounge'
  panel.setAttribute('aria-labelledby', 'lounge-title')
  panel.innerHTML = `
    <header><h2 id="lounge-title">Crew lounge</h2>
      <button class="sound" aria-label="Stop music" hidden></button>
      <button aria-label="Close lounge" class="leave">${icons.close}</button></header>
    <div class="floor">${stations.map((name, i) => `
      <div class="zone"><strong>${['♠','♫','☾','☕'][i]} &nbsp;${name}</strong><small></small></div>
    `).join('')}</div>
    <section class="vibe">
      <div class="portrait"></div>
      <div><small>Resident vibe</small><b></b><span class="mood"></span></div>
      <div class="energy"><label for="chaos"></label><progress id="chaos" max="100"></progress></div>
    </section>
    <div class="plays">
      <button data-play="track">Queue track</button>
      <button data-play="banter">Start banter</button>
      <button data-play="props">Move props</button>
      <button data-play="deal">Deal cards</button>
    </div>
    <footer><small>Lounge activity</small><div role="status"></div><div class="previous"></div></footer>`
  document.body.append(panel)
  const find = selector => panel.querySelector(selector)
  const floor = find('.floor')
  const sound = find('.sound')
  const tokens = room.crew.map(person => {
    const button = document.createElement('button')
    button.className = 'token'
    button.append(makeAvatar(person, 'sm'))
    button.onclick = () => {
      selected = person
      paint()
    }
    floor.append(button)
    return button
  })

  function paint() {
    const slots = [0, 0, 0, 0]
    panel.querySelectorAll('.zone small').forEach((node, i) => {
      node.textContent = room.props[i]
    })
    tokens.forEach((button, i) => {
      const p = room.crew[i]
      const slot = slots[p.station]++
      button.style.left = `calc(${p.station % 2 * 50}% + ${14 + slot % 3 * 39}px)`
      button.style.top = (Math.floor(p.station / 2) * 134 + 50 + Math.floor(slot / 3) * 36) + 'px'
      button.title = p.name + ' · ' + stations[p.station]
      button.setAttribute('aria-label', button.title)
      button.setAttribute('aria-pressed', String(selected === p))
    })
    if (find('.portrait').dataset.id !== selected.id) {
      find('.portrait').replaceChildren(makeAvatar(selected))
      find('.portrait').dataset.id = selected.id
    }
    find('.vibe b').textContent = selected.name
    find('.mood').textContent = selected.mood + ' · ' + stations[selected.station]
    find('.energy label').textContent = 'Chaos ' + selected.chaos
    find('progress').value = selected.chaos
    find('[role=status]').textContent = room.news[0]
    find('.previous').textContent = room.news[1] ?? ''
  }

  toggle.onclick = () => {
    paint()
    panel.showModal()
  }
  panel.onkeydown = event => event.stopPropagation()
  panel.onclose = () => {
    music.stop()
    sound.hidden = true
  }
  find('.leave').onclick = () => panel.close()
  sound.onclick = () => {
    music.stop()
    sound.hidden = true
  }
  find('.plays').onclick = event => {
    const action = event.target.dataset.play
    if (!action) return
    if (action === 'deal') {
      panel.close()
      cards.deal(room.guests(selected))
      return
    }
    room.trigger(action, selected)
    if (action === 'track') {
      music.play(room.track, track => {
        sound.textContent = 'Stop · ' + tracks[track]
      })
      sound.hidden = false
    }
    paint()
  }
  setInterval(() => {
    if (document.hidden) return
    room.tick()
    if (panel.open) paint()
  }, 3000)
}
