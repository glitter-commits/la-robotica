import {
  BufferAttribute,
  Color,
  CylinderGeometry,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Object3D,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Eucalypts: pale, slightly leaning trunks with loose blue-green crowns that sway in the breeze.
// One instanced mesh for every gum in town, and the sway runs on the GPU, so it costs one draw call.

export function painted(geometry, hex) {
  const geo = geometry.index ? geometry.toNonIndexed() : geometry
  geo.deleteAttribute('uv')
  const color = new Color(hex)
  const count = geo.getAttribute('position').count
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = color.r
    colors[i * 3 + 1] = color.g
    colors[i * 3 + 2] = color.b
  }
  geo.setAttribute('color', new BufferAttribute(colors, 3))
  return geo
}

function gumGeometry() {
  const parts = []
  const m = new Matrix4()
  const trunk = new CylinderGeometry(0.1, 0.2, 3.4, 6, 2)
  trunk.applyMatrix4(m.makeRotationZ(0.06)).applyMatrix4(new Matrix4().makeTranslation(0.05, 1.7, 0))
  parts.push(painted(trunk, 0xe2d9c8))
  const branch = new CylinderGeometry(0.05, 0.08, 1.4, 5)
  branch.applyMatrix4(new Matrix4().makeRotationZ(-0.7)).applyMatrix4(new Matrix4().makeTranslation(0.5, 2.9, 0.1))
  parts.push(painted(branch, 0xd6ccb8))
  const crowns = [
    [0.1, 3.9, 0, 1.15, 0x7d9a82],
    [0.95, 3.45, 0.25, 0.8, 0x88a48a],
    [-0.65, 3.55, -0.35, 0.85, 0x6f8c78],
    [0.25, 4.55, -0.3, 0.75, 0x92ab90],
    [-0.2, 3.25, 0.7, 0.65, 0x7a967f],
  ]
  for (const [x, y, z, r, hex] of crowns) {
    const crown = new IcosahedronGeometry(r, 0)
    crown.applyMatrix4(new Matrix4().makeScale(1.25, 0.62, 1.15)).applyMatrix4(new Matrix4().makeTranslation(x, y, z))
    parts.push(painted(crown, hex))
  }
  return mergeGeometries(parts)
}

export function createGums(spots, flats) {
  const material = new MeshLambertMaterial({ vertexColors: true, color: 0xffffff })
  flats.push({ material, day: new Color(0xffffff), night: new Color(0x6e6a92) })
  const time = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSwayTime = time
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uSwayTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float swayAmt = smoothstep(2.2, 4.8, transformed.y);
        #ifdef USE_INSTANCING
          vec2 swaySeed = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        #else
          vec2 swaySeed = vec2(0.0);
        #endif
        float gust = 0.6 + 0.4 * sin(uSwayTime * 0.35 + swaySeed.x * 0.05);
        transformed.x += sin(uSwayTime * 1.4 + swaySeed.x * 0.37 + swaySeed.y * 0.21 + transformed.y) * 0.13 * swayAmt * gust;
        transformed.z += cos(uSwayTime * 1.1 + swaySeed.y * 0.29 + transformed.x) * 0.09 * swayAmt * gust;`,
      )
  }
  const mesh = new InstancedMesh(gumGeometry(), material, Math.max(1, spots.length))
  const dummy = new Object3D()
  spots.forEach((spot, index) => {
    dummy.position.set(spot.x, 0, spot.z)
    dummy.rotation.set(0, spot.turn ?? 0, 0)
    const s = spot.scale ?? 1
    dummy.scale.set(s, s * (spot.stretch ?? 1), s)
    dummy.updateMatrix()
    mesh.setMatrixAt(index, dummy.matrix)
  })
  mesh.count = spots.length
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()
  mesh.castShadow = true
  mesh.receiveShadow = true
  return {
    mesh,
    update(dt) {
      time.value += dt
    },
  }
}
