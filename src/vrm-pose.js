const SKIRT_JOINT = /skirt|dress|cloth|hem|frill/i

export const VRM_MAX_DELTA = 1 / 30

const RAW_UPPER_ARMS = [
  ['J_Bip_L_UpperArm', 'J_Bip_R_UpperArm'],
  ['LeftUpperArm', 'RightUpperArm'],
  ['leftUpperArm', 'rightUpperArm'],
  ['mixamorigLeftArm', 'mixamorigRightArm'],
]

export function poseRelaxedArms(vrm, time = 0) {
  const humanoid = vrm?.humanoid
  if (!humanoid?.getNormalizedBoneNode) return false
  const left = humanoid.getNormalizedBoneNode('leftUpperArm')
  const right = humanoid.getNormalizedBoneNode('rightUpperArm')
  if (!left || !right) return false
  const sway = Math.sin(time * 1.15) * 0.045
  const breath = Math.sin(time * 1.55) * 0.028
  const settle = Math.sin(time * 0.7) * 0.02
  left.rotation.set(0.14 + breath * 0.35, 0.05, 1.22 + sway)
  right.rotation.set(0.14 + breath * 0.35, -0.05, -1.22 + sway * 0.85)
  const leftLower = humanoid.getNormalizedBoneNode('leftLowerArm')
  const rightLower = humanoid.getNormalizedBoneNode('rightLowerArm')
  if (leftLower) leftLower.rotation.set(0.04, 0, 0.3 + settle)
  if (rightLower) rightLower.rotation.set(0.04, 0, -0.3 - settle)
  const chest = humanoid.getNormalizedBoneNode('chest')
  if (chest) chest.rotation.x = breath * 0.65
  const spine = humanoid.getNormalizedBoneNode('spine')
  if (spine) spine.rotation.x = breath * 0.35
  return true
}

export function calmSkirtSprings(vrm) {
  const joints = vrm?.springBoneManager?.joints
  if (!joints) return 0
  let calmed = 0
  for (const joint of joints) {
    if (!SKIRT_JOINT.test(joint.bone?.name ?? '')) continue
    joint.settings.dragForce = Math.max(joint.settings.dragForce ?? 0, 0.86)
    joint.settings.stiffness = Math.max(joint.settings.stiffness ?? 0, 1.35)
    calmed += 1
  }
  return calmed
}

export function settleSprings(vrm) {
  if (!vrm) return
  vrm.humanoid?.update?.()
  vrm.scene?.updateWorldMatrix(true, true)
  vrm.springBoneManager?.reset()
}

export function stepVrm(vrm, dt, time) {
  if (!vrm) return
  poseRelaxedArms(vrm, time)
  vrm.update(Math.min(Math.max(dt, 0), VRM_MAX_DELTA))
}

export function relaxHorizontalArms(root) {
  const pairs = RAW_UPPER_ARMS.map(([leftName, rightName]) => [
    root.getObjectByName(leftName),
    root.getObjectByName(rightName),
  ]).find(([left, right]) => left && right)
  if (!pairs) return false
  const [left, right] = pairs
  left.rotation.z = 1.22
  right.rotation.z = -1.22
  const leftLower = root.getObjectByName('J_Bip_L_LowerArm') || root.getObjectByName('LeftLowerArm') || root.getObjectByName('leftLowerArm')
  const rightLower = root.getObjectByName('J_Bip_R_LowerArm') || root.getObjectByName('RightLowerArm') || root.getObjectByName('rightLowerArm')
  if (leftLower) leftLower.rotation.z = 0.3
  if (rightLower) rightLower.rotation.z = -0.3
  return true
}
