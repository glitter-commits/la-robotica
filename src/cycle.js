import { Color } from 'three'

const nightSky = new Color(0x150c1f)
const duskSky = new Color(0x4a2c58)
const daySky = new Color(0xcbbde0)
const sunTint = new Color(0xfff1cc)
const lampOn = new Color(0xecc472)
const lampDim = new Color(0x5c4a68)
const scratch = new Color()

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

export function createCycle(parts) {
  let elapsed = CYCLE_SECONDS * 0.32

  function apply(info) {
    if (info.elev >= 0) scratch.copy(duskSky).lerp(daySky, info.elev)
    else scratch.copy(duskSky).lerp(nightSky, Math.min(1, -info.elev))
    parts.sky.copy(scratch)
    parts.fog.color.copy(scratch)

    const swing = Math.sin((info.t - 0.25) * Math.PI * 2)
    parts.sun.position.set(swing * 36, 26 + info.dayAmount * 16, -28)
    parts.moon.position.set(-swing * 16, 18 + info.nightAmount * 8, 42)
    parts.sun.visible = info.dayAmount > 0.08
    parts.moon.visible = info.dayAmount < 0.45
    parts.sunLight.position.copy(parts.sun.position)
    parts.sunLight.intensity = 0.18 + info.dayAmount * 1.5
    parts.sunLight.color.copy(sunTint)
    parts.ambient.intensity = 0.42 + info.dayAmount * 0.4
    parts.hemi.intensity = 0.32 + info.dayAmount * 0.75

    const glow = 0.04 + (Math.max(0, 0.15 - info.elev) / 1.15) ** 1.05 * 2.4
    const lampsOn = Math.min(1, Math.max(0, (0.28 - info.elev) / 0.42))
    for (const material of parts.glows) material.emissiveIntensity = glow
    parts.lampMaterial.color.copy(lampDim).lerp(lampOn, Math.min(1, glow))
    for (const light of parts.lampLights) {
      if (light === parts.fireLight) continue
      light.intensity = 0.25 + info.nightAmount * 6.5
    }
    if (parts.stars) parts.stars.opacity = 0.08 + info.nightAmount * 0.9
    if (parts.stringMaterial) {
      parts.stringMaterial.emissiveIntensity = 0.02 + lampsOn * 2.6
      parts.stringMaterial.opacity = 0.04 + lampsOn * 0.96
    }
    if (parts.wireMaterial) parts.wireMaterial.opacity = 0.08 + lampsOn * 0.85
    if (parts.poolMaterial) parts.poolMaterial.opacity = 0.02 + lampsOn * 0.22
    if (parts.haloMaterial) parts.haloMaterial.opacity = info.nightAmount * 0.55
    if (parts.fireMaterial) parts.fireMaterial.opacity = 0.55 + lampsOn * 0.4
    if (parts.fireLight) parts.fireLight.intensity = 0.35 + lampsOn * 4.4

    const shade = info.nightAmount * 0.45
    for (const flat of parts.flats) {
      flat.material.color.copy(flat.day).lerp(flat.night, shade)
    }
    parts.renderer.toneMappingExposure = 0.9 + info.dayAmount * 0.22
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
