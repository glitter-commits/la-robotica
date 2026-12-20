import { HalfFloatType, Vector2, WebGLRenderTarget } from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'

// Light post-processing: a small bloom so lanterns, windows and the sun glow, then a gentle
// colour grade (warm by day, cool violet by night, soft vignette). The bloom runs at reduced
// resolution, and on phones or slow frames the whole thing steps down or switches off.
// Add ?post=off to the address to compare with no post-processing, or ?post=on to keep it on.

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uWarm: { value: 0 },
    uNight: { value: 0 },
    uVignette: { value: 0.28 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uWarm;
    uniform float uNight;
    uniform float uVignette;
    varying vec2 vUv;
    void main() {
      vec4 src = texture2D(tDiffuse, vUv);
      vec3 c = src.rgb;
      // Warm (+) pushes red/gold, cool (-) pushes violet-blue: still in linear light.
      vec3 warm = vec3(1.06, 1.0, 0.9);
      vec3 cool = vec3(0.92, 0.94, 1.1);
      c *= mix(vec3(1.0), uWarm >= 0.0 ? warm : cool, clamp(abs(uWarm), 0.0, 1.0));
      // A touch more saturation by day, a little less at night.
      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(luma), c, 1.08 - uNight * 0.12);
      // Lift the shadows slightly toward violet at night so dark areas never go flat black.
      c += vec3(0.010, 0.006, 0.018) * uNight;
      vec2 d = vUv - 0.5;
      float vig = 1.0 - dot(d, d) * uVignette * 2.2;
      gl_FragColor = vec4(c * vig, src.a);
    }
  `,
}

function wantsLite() {
  if (typeof window === 'undefined') return false
  const coarse = window.matchMedia?.('(pointer: coarse)').matches
  return coarse || Math.min(window.innerWidth, window.innerHeight) < 600
}

export function createPost(renderer, scene, camera) {
  const params = new URLSearchParams(window.location.search)
  if (params.get('post') === 'off') {
    return {
      enabled: false,
      render: () => renderer.render(scene, camera),
      setSize: () => {},
      setGrade: () => {},
    }
  }

  const lite = wantsLite()
  const size = renderer.getDrawingBufferSize(new Vector2())
  const target = new WebGLRenderTarget(size.x, size.y, {
    type: HalfFloatType,
    samples: lite ? 0 : 4,
  })
  const composer = new EffectComposer(renderer, target)
  composer.addPass(new RenderPass(scene, camera))
  const bloomScale = lite ? 0.25 : 0.5
  const bloom = new UnrealBloomPass(new Vector2(size.x * bloomScale, size.y * bloomScale), 0.5, 0.55, 0.92)
  composer.addPass(bloom)
  const grade = new ShaderPass(GradeShader)
  composer.addPass(grade)
  composer.addPass(new OutputPass())

  let enabled = true
  let slowTime = 0
  let lastTick = performance.now()

  function setSize(width, height) {
    composer.setPixelRatio(renderer.getPixelRatio())
    composer.setSize(width, height)
    bloom.resolution.set(width * renderer.getPixelRatio() * bloomScale, height * renderer.getPixelRatio() * bloomScale)
  }

  return {
    get enabled() {
      return enabled
    },
    render() {
      // If frames stay slow for a few seconds, drop bloom first, then post-processing entirely.
      const now = performance.now()
      const frameMs = now - lastTick
      lastTick = now
      if (frameMs > 45 && frameMs < 500) slowTime += frameMs / 1000
      else slowTime = Math.max(0, slowTime - frameMs / 4000)
      if (slowTime > 4 && params.get('post') !== 'on') {
        slowTime = 0
        if (bloom.enabled) bloom.enabled = false
        else enabled = false
      }
      if (enabled) composer.render()
      else renderer.render(scene, camera)
    },
    setSize,
    setGrade(warm, night) {
      grade.uniforms.uWarm.value = warm * 0.5
      grade.uniforms.uNight.value = night
      bloom.strength = 0.35 + night * 0.12
    },
  }
}
