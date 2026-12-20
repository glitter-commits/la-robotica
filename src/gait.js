// How each resident walks. Built from their personality (energy, tempo, sway) plus a
// small stable jitter from their id, so no two neighbours stride the same way.
// A resident can override any value with a "gait" object in personalities.json.

function hash(id) {
  let h = 2166136261
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967295
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

export function gaitFor(id, personality = {}) {
  const energy = personality.energy ?? 0.6
  const tempo = personality.tempo ?? 1
  const sway = personality.sway ?? 0.5
  const j = hash(id) - 0.5
  const k = hash(`${id}:k`) - 0.5
  const base = {
    // Metres per second at a relaxed stroll.
    speed: clamp(0.92 + energy * 0.5 + j * 0.22, 0.75, 1.7),
    // How quickly they get going and how gently they stop (m/s²).
    accel: clamp(1.4 + energy * 1.8 + k * 0.4, 1, 3.6),
    // Vertical bob per step (m) and side-to-side hip roll (radians).
    bob: clamp(0.01 + energy * 0.016 + k * 0.006, 0.006, 0.032),
    hipSway: clamp(0.025 + sway * 0.06 + j * 0.02, 0.01, 0.1),
    // Shoulders counter the hips; bigger for loose, bouncy walkers.
    counter: clamp(0.03 + energy * 0.05, 0.02, 0.09),
    // Steps per second at their own stroll speed.
    cadence: clamp(1.65 + tempo * 0.35 + j * 0.2, 1.4, 2.4),
    // How much the head stays level while the body bobs (1 = perfectly steady).
    steady: clamp(0.55 + (1 - energy) * 0.3, 0.5, 0.9),
    // Heading follow rate when turning a corner.
    turn: clamp(5 + tempo * 2.5 + k * 1.5, 4, 9),
    // Chance per second of stopping mid-walk to look around.
    dawdle: clamp(0.04 + (personality.curiosity ?? 0.7) * 0.06, 0.02, 0.12),
  }
  return { ...base, ...(personality.gait ?? {}) }
}
