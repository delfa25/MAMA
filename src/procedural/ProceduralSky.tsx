import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BackSide, ShaderMaterial } from 'three'

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const SKY_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, 0.0, 1.0);

    // Dégradé crépusculaire futuriste cohérent avec le brouillard #0b0e14
    vec3 horizon = vec3(0.075, 0.115, 0.185);
    vec3 midSky  = vec3(0.032, 0.055, 0.105);
    vec3 zenith  = vec3(0.015, 0.025, 0.055);
    vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.35, h));
    col = mix(col, zenith, smoothstep(0.25, 0.95, h));

    // Disque et halo solaire/lunaire doux
    vec3 sunDir = normalize(vec3(0.32, 0.24, -0.91));
    float sunAmt = max(dot(dir, sunDir), 0.0);
    col += vec3(0.16, 0.36, 0.52) * pow(sunAmt, 10.0) * 0.55;
    col += vec3(0.75, 0.88, 1.0) * smoothstep(0.9965, 0.9992, sunAmt) * 0.9;

    // Nuages procéduraux très légers (2 octaves) animés lentement
    if (h > 0.02) {
      vec2 uv = dir.xz / (h + 0.18) * 1.45;
      uv += vec2(uTime * 0.012, uTime * 0.005);
      float n = noise(uv) * 0.65 + noise(uv * 2.1 + 3.7) * 0.35;
      float cloud = smoothstep(0.54, 0.82, n) * smoothstep(0.02, 0.22, h) * 0.22;
      col = mix(col, vec3(0.22, 0.32, 0.48), cloud);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`

// Dôme de ciel procédural ultra-léger (ShaderMaterial custom, zéro texture, zéro allocation)
export function ProceduralSky() {
  const matRef = useRef<ShaderMaterial | null>(null)
  const timeRef = useRef(0)

  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), [])

  useFrame((_state, delta) => {
    const mat = matRef.current
    if (!mat) return
    timeRef.current += Math.min(delta, 0.05)
    mat.uniforms.uTime.value = timeRef.current
  })

  return (
    <mesh name="procedural-sky" renderOrder={-10}>
      <sphereGeometry args={[56, 24, 16]} />
      <shaderMaterial
        ref={matRef}
        uniforms={uniforms}
        vertexShader={SKY_VERT}
        fragmentShader={SKY_FRAG}
        side={BackSide}
        depthWrite={false}
        fog={false}
      />
    </mesh>
  )
}
