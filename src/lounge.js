export const stations = ['Card table', 'Music deck', 'Balcony', 'Kitchen']
export const tracks = ['Velvet Static', 'After Hours', 'Neon Rain']
const props = ['Lamp', 'Disco ball', 'Beanbag', 'Snack cart']
const routines = ['cuts the deck', 'checks the mix', 'takes in the view', 'makes toast']

export function createLounge(residents) {
  const crew = ['nyx', 'glados', 'wheatley', 'dirk', 'gwenyth', 'bon-scott'].map((id, i) => {
    const { name, color } = residents.find(person => person.id === id)
    return { id, name, color, station: i % 4, chaos: 15 + i * 8, mood: 'Relaxed', seated: false }
  })
  let turn = 0
  let pending = []
  const room = {
    crew, props: [...props], track: -1,
    news: ['Nyx cuts the deck. Who’s in?'],
  }

  function log(line) {
    room.news.unshift(line)
    room.news.length = Math.min(room.news.length, 3)
  }

  function move(person, station, mood, change) {
    person.station = station
    person.chaos = Math.max(0, Math.min(100, person.chaos + change))
    person.mood = mood
  }

  function tick() {
    if (pending.length) {
      pending.shift()()
      return
    }
    const person = crew[turn++ % crew.length]
    if (person.seated) return
    // High energy sends residents outside to cool off. The disco ball draws a crowd.
    const next = person.chaos >= 75 && person.station !== 2 ? 2 : (person.station + 1) % 4
    const dancing = room.props[next] === 'Disco ball' && room.track >= 0
    move(person, next, next === 2 ? 'Peaceful' : dancing ? 'Dancing' : ['Curious', 'Grooving', '', 'Cosy'][next],
      next === 2 ? -35 : dancing ? 24 : next === 3 ? -10 : 12)
    log(person.name + ' ' + (dancing && next !== 2 ? 'dances under the disco ball' : routines[next]) + '.')
  }

  function trigger(action, person) {
    const friends = crew.filter(other => other !== person && !other.seated)
    if (person.seated || friends.length < 2) return
    const [reply, echo] = friends.sort((a, b) =>
      Number(b.station === person.station) - Number(a.station === person.station) || b.chaos - a.chaos)
    const wild = person.chaos >= 60
    const station = person.station
    if (action === 'track') {
      room.track = (room.track + 1) % tracks.length
      move(person, 1, 'Mixing', 15)
      log(person.name + ' cues ' + tracks[room.track] + '.')
      pending = [
        () => { move(reply, 1, 'Dancing', 22); log(reply.name + ' starts a dance-off.') },
        () => { move(echo, 3, 'Inspired', 18); log(echo.name + ' adds a spoon solo.') },
      ]
    } else if (action === 'banter') {
      move(person, station, 'Cheeky', 20)
      log(person.name + (wild ? ' dares the crew to sing.' : ' asks who ate the last cookie.'))
      pending = [
        () => { move(reply, station, 'Amused', 15); log(reply.name + (wild ? ' belts out the chorus.' : ' points at the crumbs.')) },
        () => { move(echo, wild ? 1 : 3, 'Giddy', 25); log(echo.name + (wild ? ' demands an encore.' : ' hides the evidence.')) },
      ]
    } else if (action === 'props') {
      room.props.unshift(room.props.pop())
      const prop = room.props[station]
      move(person, station, 'Mischievous', 18)
      log(person.name + ' moves the ' + prop.toLowerCase() + '.')
      pending = [
        () => { move(reply, station, 'Curious', 10); log(reply.name + ' inspects the new setup.') },
        () => { move(echo, room.props.indexOf('Snack cart'), 'Delighted', 12); log(echo.name + ' tracks down the snack cart.') },
      ]
    }
  }

  function guests(host) {
    return [host, ...crew.filter(p => p !== host).sort((a, b) => b.chaos - a.chaos).slice(0, 2)]
      .map(({ id, name }) => ({ id, name, bot: true }))
  }

  function seat(players) {
    pending = []
    for (const p of crew) {
      p.seated = players.some(player => player.id === p.id)
      if (p.seated) move(p, 0, 'Playing', 12)
      else if (p.station === 0) move(p, 3, 'Spectating', 5)
    }
    log(crew.filter(p => p.seated).map(p => p.name).join(', ') + ' join Nova.')
  }

  function release(winner) {
    const players = crew.filter(p => p.seated)
    if (!players.length) return
    const champion = players.find(p => p.id === winner)
    for (const p of players) {
      p.seated = false
      move(p, 0, !winner ? 'Relaxed' : p === champion ? 'Triumphant' : 'Rattled', !winner ? -10 : p === champion ? 25 : 10)
    }
    log(winner ? (champion?.name ?? 'Nova') + ' wins the round!' : 'The crew packs up the cards.')
    const friend = players.find(p => p !== champion)
    if (friend) pending = [() => {
      move(friend, 3, 'Cosy', -15)
      log(friend.name + ' puts the kettle on.')
    }]
  }
  return Object.assign(room, { trigger, tick, guests, seat, release })
}
