import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard, useTexture } from '@react-three/drei'
import { asset } from '../util'
import * as THREE from 'three'
import { beamTex, dotTex, glowTex, shockGeo } from './textures'

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5

/** the Blender hero render as a faint, slowly drifting nebula far behind the constellation */
export function HeroBackdrop() {
  const tex = useTexture(asset('hero.png'))
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 1
  const ref = useRef<THREE.Mesh>(null)
  useFrame((s) => {
    const t = s.clock.elapsedTime
    if (!ref.current) return
    ref.current.position.x = Math.sin(t * 0.021) * 3
    ref.current.position.y = 2 + Math.cos(t * 0.017) * 1.6
    ref.current.rotation.z = Math.sin(t * 0.013) * 0.04
  })
  return (
    <mesh ref={ref} position={[0, 2, -48]} scale={[132, 66, 1]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={tex} color={new THREE.Color(0.42, 0.4, 0.46)} transparent opacity={0.14} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
    </mesh>
  )
}

/** an occasional shooting star streaking across the background */
export function ShootingStar() {
  const ref = useRef<THREE.Mesh>(null)
  const st = useRef({ next: 3 + Math.random() * 4, t0: -1, from: new THREE.Vector3(), dir: new THREE.Vector3() })
  useFrame((s) => {
    const t = s.clock.elapsedTime
    const m = ref.current
    if (!m) return
    const S = st.current
    if (S.t0 < 0 && t > S.next) {
      S.t0 = t
      S.from.set(-30 + Math.random() * 40, 8 + Math.random() * 10, -25 - Math.random() * 10)
      S.dir.set(1, -0.35 - Math.random() * 0.3, 0).normalize()
      m.rotation.z = Math.atan2(S.dir.y, S.dir.x)
    }
    const mat = m.material as THREE.MeshBasicMaterial
    if (S.t0 >= 0) {
      const k = (t - S.t0) / 1.1
      if (k >= 1) {
        S.t0 = -1
        S.next = t + 5 + Math.random() * 9
        mat.opacity = 0
        return
      }
      m.position.copy(S.from).addScaledVector(S.dir, k * 38)
      mat.opacity = Math.sin(k * Math.PI) * 0.9
    } else mat.opacity = 0
  })
  return (
    <mesh ref={ref} scale={[6, 0.06, 1]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={beamTex} color={new THREE.Color(2.2, 2.0, 1.6)} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </mesh>
  )
}

export function StarDust({ count = 1800, near = 22, far = 67, size = 0.22, speed = 0.006 }: { count?: number; near?: number; far?: number; size?: number; speed?: number }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const p = new Float32Array(count * 3)
    const c = new Float32Array(count * 3)
    const palette = [new THREE.Color('#ffffff'), new THREE.Color('#9db4ff'), new THREE.Color('#ffd8a8'), new THREE.Color('#c4b5fd')]
    for (let i = 0; i < count; i++) {
      const r = near + Math.random() * (far - near)
      const th = Math.random() * Math.PI * 2
      const ph = Math.acos(2 * Math.random() - 1)
      p[i * 3] = r * Math.sin(ph) * Math.cos(th)
      p[i * 3 + 1] = r * Math.cos(ph) * 0.6
      p[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th) - 10
      const col = palette[Math.floor(Math.random() * palette.length)].clone().multiplyScalar(0.35 + Math.random() * 0.65)
      c.set([col.r, col.g, col.b], i * 3)
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    return g
  }, [count, near, far])
  const ref = useRef<THREE.Points>(null)
  useFrame((s, dt) => {
    if (!ref.current) return
    ref.current.rotation.y += dt * speed
    ref.current.rotation.x = Math.sin(s.clock.elapsedTime * 0.05) * speed * 4
  })
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial size={size} map={dotTex} vertexColors transparent depthWrite={false} sizeAttenuation blending={THREE.AdditiveBlending} />
    </points>
  )
}

export function Nebula() {
  const clouds = useMemo(
    () => [
      { p: [-14, 6, -28], s: 30, c: '#3b1d6e', o: 0.35 },
      { p: [16, -5, -30], s: 34, c: '#0e3a5c', o: 0.35 },
      { p: [2, 10, -36], s: 26, c: '#5a2a0a', o: 0.22 },
      { p: [-4, -10, -26], s: 24, c: '#1d2a6e', o: 0.3 },
    ],
    [],
  )
  return (
    <group>
      {clouds.map((c, i) => (
        <sprite key={i} position={c.p as [number, number, number]} scale={[c.s, c.s, 1]}>
          <spriteMaterial map={glowTex} color={c.c} transparent opacity={c.o} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      ))}
    </group>
  )
}

/** shatter: ember particles exploding out of a killed star */
export function EmberBurst({ origin, color, count = 110, life = 2.0 }: { origin: THREE.Vector3; color: string; count?: number; life?: number }) {
  const { geo, vel, base } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const p = new Float32Array(count * 3)
    const c = new Float32Array(count * 3)
    const v = new Float32Array(count * 3)
    const base = new Float32Array(count * 3)
    const c1 = new THREE.Color(color)
    const c2 = new THREE.Color('#ffcf7a')
    for (let i = 0; i < count; i++) {
      p.set([origin.x, origin.y, origin.z], i * 3)
      const dir = new THREE.Vector3(gauss(), gauss() + 0.35, gauss()).normalize().multiplyScalar(1.2 + Math.random() * 3.8)
      v.set([dir.x, dir.y, dir.z], i * 3)
      const col = c1.clone().lerp(c2, Math.random() * 0.6).multiplyScalar(2.2)
      base.set([col.r, col.g, col.b], i * 3)
      c.set([col.r, col.g, col.b], i * 3)
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    return { geo: g, vel: v, base }
  }, [origin, color, count])
  const t0 = useRef<number | null>(null)
  const flash = useRef<THREE.Sprite>(null)
  useFrame((st, dt) => {
    if (t0.current === null) t0.current = st.clock.elapsedTime
    const age = st.clock.elapsedTime - t0.current
    const pos = geo.attributes.position as THREE.BufferAttribute
    const col = geo.attributes.color as THREE.BufferAttribute
    const fade = Math.max(0, 1 - age / life)
    const d = Math.min(dt, 0.05)
    for (let i = 0; i < count; i++) {
      vel[i * 3 + 1] -= 2.6 * d
      vel[i * 3] *= 0.985
      vel[i * 3 + 2] *= 0.985
      pos.array[i * 3] += vel[i * 3] * d
      pos.array[i * 3 + 1] += vel[i * 3 + 1] * d
      pos.array[i * 3 + 2] += vel[i * 3 + 2] * d
      const flicker = 0.6 + Math.random() * 0.4
      col.array[i * 3] = base[i * 3] * fade * flicker
      col.array[i * 3 + 1] = base[i * 3 + 1] * fade * flicker
      col.array[i * 3 + 2] = base[i * 3 + 2] * fade * flicker
    }
    pos.needsUpdate = true
    col.needsUpdate = true
    if (flash.current) {
      const k = Math.min(1, age / 0.45)
      flash.current.scale.setScalar(0.5 + k * 3.2)
      ;(flash.current.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - k)
    }
  })
  return (
    <group>
      <points geometry={geo}>
        <pointsMaterial size={0.13} map={dotTex} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
      <sprite ref={flash} position={origin}>
        <spriteMaterial map={glowTex} color={new THREE.Color(color).multiplyScalar(3)} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  )
}

/** resurrection: a column of golden embers rising and converging on the resumed star, then a shockwave */
export function PhoenixRise({ target, count = 900 }: { target: THREE.Vector3; count?: number }) {
  const data = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const p = new Float32Array(count * 3)
    const c = new Float32Array(count * 3)
    const start = new Float32Array(count * 3)
    const meta = new Float32Array(count * 4) // delay, dur, phase, radius
    for (let i = 0; i < count; i++) {
      start.set([target.x + gauss() * 2.2, target.y - 4.5 - Math.random() * 3.5, target.z + gauss() * 1.2], i * 3)
      meta.set([Math.random() * 1.1, 1.1 + Math.random() * 0.9, Math.random() * Math.PI * 2, 0.4 + Math.random() * 1.6], i * 4)
      p.set([start[i * 3], start[i * 3 + 1], start[i * 3 + 2]], i * 3)
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    return { g, start, meta }
  }, [target, count])
  const t0 = useRef<number | null>(null)
  const shock = useRef<THREE.Mesh>(null)
  const shock2 = useRef<THREE.Mesh>(null)
  const beam = useRef<THREE.Mesh>(null)
  const core = useRef<THREE.Sprite>(null)
  const gold = useMemo(() => new THREE.Color('#ffcf7a'), [])
  const orange = useMemo(() => new THREE.Color('#ff6a00'), [])
  const red = useMemo(() => new THREE.Color('#ff2d55'), [])
  const tmp = useMemo(() => new THREE.Color(), [])
  useFrame((st) => {
    if (t0.current === null) t0.current = st.clock.elapsedTime
    const age = st.clock.elapsedTime - t0.current
    const { g, start, meta } = data
    const pos = g.attributes.position as THREE.BufferAttribute
    const col = g.attributes.color as THREE.BufferAttribute
    for (let i = 0; i < count; i++) {
      const delay = meta[i * 4]
      const dur = meta[i * 4 + 1]
      const phase = meta[i * 4 + 2]
      const rad = meta[i * 4 + 3]
      const k = (age - delay) / dur
      let x: number, y: number, z: number, a: number
      if (k <= 0) {
        x = start[i * 3]
        y = start[i * 3 + 1]
        z = start[i * 3 + 2]
        a = 0
      } else if (k < 1) {
        const e = 1 - Math.pow(1 - k, 2.2)
        const ang = phase + k * 7
        const r = rad * (1 - e)
        x = THREE.MathUtils.lerp(start[i * 3], target.x, e) + Math.cos(ang) * r * 0.6
        y = THREE.MathUtils.lerp(start[i * 3 + 1], target.y, e)
        z = THREE.MathUtils.lerp(start[i * 3 + 2], target.z, e) + Math.sin(ang) * r * 0.6
        a = Math.min(1, k * 3)
        tmp.copy(red).lerp(orange, Math.min(1, k * 1.6)).lerp(gold, Math.max(0, k * 2 - 1))
      } else {
        const t = age - delay - dur
        const ang = phase + 7
        x = target.x + Math.cos(ang + t) * t * rad * 1.4
        y = target.y + t * (1.5 + rad)
        z = target.z + Math.sin(ang + t) * t * rad * 1.4
        a = Math.max(0, 1 - t / 0.9)
        tmp.copy(gold)
      }
      pos.array[i * 3] = x
      pos.array[i * 3 + 1] = y
      pos.array[i * 3 + 2] = z
      const b = a * 2.4
      col.array[i * 3] = tmp.r * b
      col.array[i * 3 + 1] = tmp.g * b
      col.array[i * 3 + 2] = tmp.b * b
    }
    pos.needsUpdate = true
    col.needsUpdate = true
    const ks = (age - 1.35) / 1.2
    if (shock.current) {
      const kk = Math.max(0, Math.min(1, ks))
      shock.current.scale.setScalar(0.2 + kk * 6)
      ;(shock.current.material as THREE.MeshBasicMaterial).opacity = ks > 0 ? Math.max(0, 1 - kk) : 0
    }
    if (shock2.current) {
      const kk = Math.max(0, Math.min(1, (age - 1.55) / 1.5))
      shock2.current.scale.setScalar(0.2 + kk * 9)
      ;(shock2.current.material as THREE.MeshBasicMaterial).opacity = age > 1.55 ? Math.max(0, 0.7 - kk * 0.7) : 0
    }
    if (beam.current) {
      const kb = age < 1.4 ? age / 1.4 : Math.max(0, 1 - (age - 1.4) / 1.2)
      ;(beam.current.material as THREE.MeshBasicMaterial).opacity = kb * 0.55
    }
    if (core.current) {
      const kc = age < 1.4 ? 0 : Math.max(0, 1 - (age - 1.4) / 0.9)
      core.current.scale.setScalar(1 + (1 - kc) * 3)
      ;(core.current.material as THREE.SpriteMaterial).opacity = kc
    }
  })
  return (
    <group>
      <points geometry={data.g}>
        <pointsMaterial size={0.15} map={dotTex} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
      <Billboard position={[target.x, target.y - 2.6, target.z]} lockX lockZ>
        <mesh ref={beam}>
          <planeGeometry args={[1.1, 6.4]} />
          <meshBasicMaterial map={beamTex} color={new THREE.Color(2.0, 1.1, 0.35)} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      </Billboard>
      <sprite ref={core} position={target}>
        <spriteMaterial map={glowTex} color={new THREE.Color(3, 2.2, 1)} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <Billboard position={target}>
        <mesh ref={shock} geometry={shockGeo}>
          <meshBasicMaterial color={new THREE.Color(2.6, 1.6, 0.5)} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={shock2} geometry={shockGeo}>
          <meshBasicMaterial color={new THREE.Color(2.2, 0.8, 0.2)} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      </Billboard>
    </group>
  )
}
