import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const lane = JSON.parse(readFileSync(new URL('./data/lantern-lane.json', import.meta.url), 'utf8'))
const rooms = JSON.parse(readFileSync(new URL('./data/web-interiors.json', import.meta.url), 'utf8'))

test('web rooms are keyed by resident id, never house numbers', () => {
  const ids = new Set(lane.homes.map((home) => home.id))
  const houses = new Set(lane.homes.map((home) => String(home.house)))
  for (const [id, room] of Object.entries(rooms.rooms)) {
    assert.equal(ids.has(id), true, `${id} should be a resident`)
    assert.equal(houses.has(id), false, `${id} must not be a house number`)
    assert.equal(typeof room.glb, 'string')
    assert.equal(room.glb.includes('wheatley_personality_sphere'), false)
  }
})

test('the seven staged interiors are wired', () => {
  const glbs = new Set(Object.values(rooms.rooms).map((room) => room.glb))
  for (const name of [
    'cobalt-loft',
    'loft2-interior',
    'loft6-interior',
    'loft16-interior',
    'modern-bedroom',
    'interior-isometric-type',
    'low-poly-isometric-rooms',
  ]) {
    assert.equal(glbs.has(name), true, `${name} should be visitable`)
  }
})
