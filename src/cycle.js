import { Color, Vector3 } from 'three'

// The town clock drives the whole look: sun path, shadows, sky, haze, lanterns and windows.
// LaRobotica is Australian, so the sun climbs through the north: it rises in the east (+x),
// sits high in the northern sky (+z) at midday and sets in the west, with long golden-hour
// shadows in the late afternoon. At night a cool moon takes over the shadows.

export const CYCLE_SECONDS = 8 * 60

export function blockForClock(t) {
  const hour = (t * 24 + 6) % 24
  if (hour >= 6 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 17) return 'afternoon'
  if (hour >= 17 && hour < 22) return 'evening'
  return 'night'
}

function phaseFor(t, elev) {
  if (elev > 0.35) return 'Day'
  if (elev < -0.15) return 'Night'
  if (Math.sin((t - 0.25) * Math.PI * 2) > 0) return 'Dusk'
  return 'Dawn'
}

function clockFor(t) {
  const total = (t * 24 + 6) % 24
  const hours = Math.floor(total) % 24
  const minutes = Math.floor((total % 1) * 60)
  const pad = (value) => String(value).padStart(2, '0')
  return `${pad(hours)}:${pad(minutes)}`
}

export function describeCycle(t) {
  const wrapped = ((t % 1) + 1) % 1
  const elev = Math.cos((wrapped - 0.25) * Math.PI * 2)
  return {
    t: wrapped,
    elev,
    dayAmount: Math.max(0, elev),
    nightAmount: Math.max(0, -elev),
    phase: phaseFor(wrapped, elev),
    block: blockForClock(wrapped),
    clock: clockFor(wrapped),
    hour: (wrapped * 24 + 6) % 24,
  }
}

// Key looks through the day. Colours are hex, numbers are light strengths.
// top/horizon: sky; sun: the key light colour; key: its strength; hemiSky/hemiGround: fill;
// grade: warm (+) or cool (-) tint for the colour grade; exposure: tone-mapping exposure.
const KEYS = [
  { h: 0, top: 0x0a0718, horizon: 0x221636, sun: 0x8ea4e0, key: 0.38, hemiSky: 0x9a8cc8, hemiGround: 0x3e3050, hemi: 1.71, amb: 1.05, grade: -0.6, exposure: 1.0, fogNear: 30, fogFar: 110 },
  { h: 4.6, top: 0x0d0a20, horizon: 0x2c1c42, sun: 0x8ea4e0, key: 0.34, hemiSky: 0x9a8cc8, hemiGround: 0x3e3050, hemi: 1.61, amb: 1.01, grade: -0.5, exposure: 1.0, fogNear: 30, fogFar: 110 },
  { h: 5.6, top: 0x2a2850, horizon: 0xb0607a, sun: 0xff9a6a, key: 0.42, hemiSky: 0x7a6a9a, hemiGround: 0x2a1c2c, hemi: 1.42, amb: 0.84, grade: 0.3, exposure: 1.0, fogNear: 28, fogFar: 120 },
  { h: 6.6, top: 0x5a72a8, horizon: 0xf4a878, sun: 0xffb27a, key: 1.68, hemiSky: 0xb0b4d0, hemiGround: 0x5a4a3c, hemi: 1.33, amb: 0.63, grade: 0.55, exposure: 1.0, fogNear: 30, fogFar: 135 },
  { h: 8.5, top: 0x5b98d8, horizon: 0xf0dcc4, sun: 0xfff0d8, key: 2.76, hemiSky: 0xc8d8ec, hemiGround: 0x6a5a40, hemi: 1.42, amb: 0.59, grade: 0.25, exposure: 1.0, fogNear: 45, fogFar: 160 },
  { h: 12, top: 0x4f8fd6, horizon: 0xdce6ec, sun: 0xfff6e8, key: 3.12, hemiSky: 0xcfe0f2, hemiGround: 0x6e6044, hemi: 1.52, amb: 0.59, grade: 0.15, exposure: 0.98, fogNear: 50, fogFar: 170 },
  { h: 15.5, top: 0x5a92d2, horizon: 0xf2dcb8, sun: 0xffe6bc, key: 2.94, hemiSky: 0xd2dcea, hemiGround: 0x6e5a40, hemi: 1.42, amb: 0.57, grade: 0.35, exposure: 1.0, fogNear: 45, fogFar: 160 },
  { h: 17.2, top: 0x6c80b8, horizon: 0xffb066, sun: 0xffa448, key: 2.52, hemiSky: 0xd8b8a8, hemiGround: 0x6a4a34, hemi: 1.23, amb: 0.53, grade: 0.85, exposure: 1.04, fogNear: 35, fogFar: 140 },
  { h: 18.1, top: 0x40407a, horizon: 0xe86a4e, sun: 0xff7a40, key: 1.08, hemiSky: 0xa8789a, hemiGround: 0x3a2430, hemi: 1.33, amb: 0.67, grade: 0.7, exposure: 1.06, fogNear: 30, fogFar: 125 },
  { h: 19.2, top: 0x1c1840, horizon: 0x5a3466, sun: 0x9aa8e0, key: 0.31, hemiSky: 0x9484c4, hemiGround: 0x3a2c4a, hemi: 1.61, amb: 0.95, grade: -0.2, exposure: 1.02, fogNear: 30, fogFar: 115 },
  { h: 21, top: 0x0b0819, horizon: 0x24183a, sun: 0x8ea4e0, key: 0.38, hemiSky: 0x9a8cc8, hemiGround: 0x3e3050, hemi: 1.71, amb: 1.05, grade: -0.6, exposure: 1.0, fogNear: 30, fogFar: 110 },
]
for (const key of KEYS) {
  for (const name of ['top', 'horizon', 'sun', 'hemiSky', 'hemiGround']) key[name] = new Color(key[name])
}

const look = {
  top: new Color(),
  horizon: new Color(),
  sun: new Color(),
  hemiSky: new Color(),
  hemiGround: new Color(),
}
const COLORS = ['top', 'horizon', 'sun', 'hemiSky', 'hemiGround']
const NUMBERS = ['key', 'hemi', 'amb', 'grade', 'exposure', 'fogNear', 'fogFar']

function lookAt(hour) {
  let i = KEYS.length - 1
  for (let k = 0; k < KEYS.length; k += 1) {
    if (KEYS[k].h <= hour) i = k
  }
  const a = KEYS[i]
  const b = KEYS[(i + 1) % KEYS.length]
  const span = (b.h > a.h ? b.h : b.h + 24) - a.h
  const into = (hour >= a.h ? hour - a.h : hour + 24 - a.h) / span
  const t = into * into * (3 - 2 * into)
  for (const name of COLORS) look[name].copy(a[name]).lerp(b[name], t)
  for (const name of NUMBERS) look[name] = a[name] + (b[name] - a[name]) * t
  return look
}

// Unit vector toward the sun for a clock hour (sun up 06:00 to 18:00).
const MAX_ELEVATION = (66 * Math.PI) / 180
export function sunDirection(hour, out = new Vector3()) {
  const h = ((hour - 6) / 12) * Math.PI
  const up = Math.sin(h)
  out.set(Math.cos(h), up * Math.sin(MAX_ELEVATION), up * Math.cos(MAX_ELEVATION) + 0.18)
  return out.normalize()
}

const sunDir = new Vector3()
const moonDir = new Vector3()
const keyDir = new Vector3()
const focus = new Vector3()
const forward = new Vector3()
const nightFlat = new Color()

export function createCycle(parts) {
  let elapsed = CYCLE_SECONDS * 0.32
  const { renderer, camera } = parts
  if (renderer) {
    renderer.shadowMap.enabled = true
    if (parts.shadowMapType !== undefined) renderer.shadowMap.type = parts.shadowMapType
  }

  function apply(info) {
    const hour = info.hour
    const l = lookAt(hour)

    // Sky and haze.
    parts.sky.copy(l.horizon)
    parts.fog.color.copy(l.horizon)
    parts.fog.near = l.fogNear
    parts.fog.far = l.fogFar

    // Sun by day, moon by night: one shadow-casting key light.
    sunDirection(hour, sunDir)
    moonDir.set(-sunDir.x * 0.6, Math.abs(sunDir.y) * 0.8 + 0.35, -sunDir.z * 0.4 + 0.3).normalize()
    const sunUp = sunDir.y > -0.02
    keyDir.copy(sunUp ? sunDir : moonDir)
    if (sunUp && sunDir.y < 0.12) keyDir.y = Math.max(keyDir.y, 0.12) // keep dawn and dusk shadows long but sane

    if (parts.skyDome) {
      const u = parts.skyDome.uniforms
      u.uTop.value.copy(l.top)
      u.uHorizon.value.copy(l.horizon)
      u.uGround.value.copy(l.horizon).multiplyScalar(0.55)
      u.uSunDir.value.copy(sunDir)
      u.uSunColor.value.copy(l.sun)
      u.uSunGlow.value = sunUp ? 1 : 0
    }

    // Shadows follow what the camera is looking at so they stay crisp near the player.
    if (camera) {
      camera.getWorldDirection(forward)
      forward.y = 0
      if (forward.lengthSq() < 1e-4) forward.set(0, 0, 1)
      forward.normalize()
      focus.copy(camera.position).addScaledVector(forward, 9)
      focus.y = 0
      focus.x = Math.round(focus.x * 2) / 2
      focus.z = Math.round(focus.z * 2) / 2
    } else {
      focus.set(0, 0, 0)
    }
    parts.sunLight.target.position.copy(focus)
    parts.sunLight.position.copy(focus).addScaledVector(keyDir, 60)
    parts.sunLight.color.copy(l.sun)
    parts.sunLight.intensity = l.key
    parts.hemi.color.copy(l.hemiSky)
    parts.hemi.groundColor.copy(l.hemiGround)
    parts.hemi.intensity = l.hemi
    parts.ambient.color.copy(l.hemiSky)
    parts.ambient.intensity = l.amb

    // The old sun ball is replaced by the sky's sun disc; the moon rides opposite the sun.
    parts.sun.visible = false
    parts.moon.position.copy(moonDir).multiplyScalar(70)
    parts.moon.visible = !sunUp || sunDir.y < 0.25

    // Lanterns, windows, string lights.
    const glow = 0.04 + (Math.max(0, 0.15 - info.elev) / 1.15) ** 1.05 * 2.6
    const lampsOn = Math.min(1, Math.max(0, (0.28 - info.elev) / 0.42))
    if (parts.env) {
      parts.env.lampsOn = lampsOn
      parts.env.night = info.nightAmount
    }
    for (const material of parts.glows) material.emissiveIntensity = glow
    parts.lampMaterial.color.set(0x5c4a68).lerp(nightFlat.set(0xecc472), Math.min(1, glow))
    if (lampsOn > 0.2) parts.lampMaterial.color.multiplyScalar(1 + lampsOn * 1.4)
    for (const light of parts.lampLights) {
      if (light === parts.fireLight) continue
      light.intensity = 0.25 + lampsOn * 6.5
    }
    if (parts.stars) parts.stars.opacity = 0.04 + info.nightAmount * 0.95
    if (parts.stringMaterial) {
      parts.stringMaterial.emissiveIntensity = 0.02 + lampsOn * 3.2
      parts.stringMaterial.opacity = 0.04 + lampsOn * 0.96
    }
    if (parts.wireMaterial) parts.wireMaterial.opacity = 0.08 + lampsOn * 0.85
    if (parts.poolMaterial) parts.poolMaterial.opacity = 0.02 + lampsOn * 0.22
    if (parts.haloMaterial) parts.haloMaterial.opacity = info.nightAmount * 0.55
    if (parts.fireMaterial) parts.fireMaterial.opacity = 0.55 + lampsOn * 0.4
    if (parts.fireLight) parts.fireLight.intensity = 0.35 + lampsOn * 4.4

    // Surfaces ease toward their purple night shades as the light goes.
    const shade = Math.min(1, Math.max(0, (0.12 - info.elev) / 0.5))
    for (const flat of parts.flats) {
      flat.material.color.copy(flat.day).lerp(flat.night, shade * 0.85)
    }
    parts.renderer.toneMappingExposure = l.exposure
    parts.post?.setGrade(l.grade, info.nightAmount)
  }

  function update(dt) {
    elapsed = (elapsed + dt) % CYCLE_SECONDS
    const info = describeCycle(elapsed / CYCLE_SECONDS)
    apply(info)
    return info
  }

  function setTime(t) {
    elapsed = (((t % 1) + 1) % 1) * CYCLE_SECONDS
    return update(0)
  }

  return { update, setTime }
}
