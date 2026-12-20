import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three'

// A gradient sky dome with a soft sun disc and glow. Colours and sun position come from cycle.js.
// The sun is drawn brighter than white so the bloom pass gives it a gentle glint.

const vertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vDir = world.xyz - cameraPosition;
    gl_Position = projectionMatrix * viewMatrix * world;
    gl_Position.z = gl_Position.w; // always at the far plane
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunSize;
  uniform float uSunGlow;
  varying vec3 vDir;
  void main() {
    vec3 dir = normalize(vDir);
    float up = dir.y;
    float toTop = pow(clamp(up, 0.0, 1.0), 0.55);
    vec3 col = mix(uHorizon, uTop, toTop);
    col = mix(col, uGround, smoothstep(0.0, -0.18, up));
    float cosSun = dot(dir, normalize(uSunDir));
    float disc = smoothstep(1.0 - uSunSize, 1.0 - uSunSize * 0.55, cosSun);
    float glow = pow(max(cosSun, 0.0), 24.0) * 0.55 + pow(max(cosSun, 0.0), 4.0) * 0.18;
    // Warm the horizon on the sun's side at dawn and dusk.
    float sideWarm = pow(max(cosSun, 0.0), 2.0) * (1.0 - smoothstep(0.0, 0.45, abs(up)));
    col += uSunColor * (glow * uSunGlow + sideWarm * uSunGlow * 0.35);
    col += uSunColor * disc * 3.2 * step(-0.02, uSunDir.y);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function createSky() {
  const uniforms = {
    uTop: { value: new Color(0x5a96d8) },
    uHorizon: { value: new Color(0xdfe8ee) },
    uGround: { value: new Color(0x3a3048) },
    uSunDir: { value: new Vector3(0, 1, 0) },
    uSunColor: { value: new Color(0xfff1cc) },
    uSunSize: { value: 0.0012 },
    uSunGlow: { value: 1 },
  }
  const material = new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    side: BackSide,
    depthWrite: false,
    fog: false,
  })
  const dome = new Mesh(new SphereGeometry(190, 32, 16), material)
  dome.name = 'sky-dome'
  dome.renderOrder = -10
  dome.frustumCulled = false
  return { dome, uniforms }
}
