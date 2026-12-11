import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard, Html, QuadraticBezierLine } from '@react-three/drei'
import * as THREE from 'three'
import { AGENT_COLORS, EDGES, STEP_BY_ID, STEP_DEFS, type StepDef } from '../steps'
import type { StepState, StepStatus } from '../types'
import { sceneFx } from '../store'
import { arcGeo, flareTex, glowTex, reusedGeo, sphereGeo } from './textures'

const DURABLE_COL: Record<StepStatus, string> = {
  pending: '#59627a', running: '#fff1c9', done: '#ffb347', retrying: '#ff6a00', waiting: '#60a5fa',
  killed: '#ff2d55', failed: '#ff2d55', skipped: '#3b4252',
}
const GHOST_COL: Record<StepStatus, string> = {
  pending: '#3a4a63', running: '#c4b5fd', done: '#7dd3fc', retrying: '#a78bfa', waiting: '#93c5fd',
  killed: '#f472b6', failed: '#f472b6', skipped: '#273244',
}

const isDone = (s: StepStatus | undefined) => s === 'done' || s === 'skipped'
const isActive = (s: StepStatus | undefined) => s === 'running' || s === 'retrying' || s === 'waiting'

export function curveMid(a: THREE.Vector3, b: THREE.Vector3, i: number) {
  const m = a.clone().add(b).multiplyScalar(0.5)
  m.y += (i % 2 ? 0.22 : -0.22)
  m.z += 0.25
  return m
}

function Star({ def, st, ghost }: { def: StepDef; st: StepState | undefined; ghost: boolean }) {
  const status: StepStatus = st?.status ?? 'pending'
  const reused = !!st?.reused && status === 'done'
  const core = useRef<THREE.Mesh>(null)
  const halo = useRef<THREE.Sprite>(null)
  const ring = useRef<THREE.Mesh>(null)
  const reRing = useRef<THREE.Mesh>(null)
  const flare = useRef<THREE.Sprite>(null)
  const col = useMemo(() => new THREE.Color('#444'), [])
  const tgt = useMemo(() => new THREE.Color(), [])
  const hcol = useMemo(() => new THREE.Color(), [])
  const scale = useRef(0.08)
  const seed = useMemo(() => Math.random() * 10, [])

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const t = s.clock.elapsedTime + seed
    const now = performance.now() / 1000
    const pal = ghost ? GHOST_COL : DURABLE_COL
    let inten = 1
    let size = 0.1
    let haloS = 0.6
    let haloO = 0.12
    let ringO = 0
    let ringS = 1
    let spin = 0
    switch (status) {
      case 'pending':
        inten = 0.85; size = 0.08; haloS = 0.5; haloO = 0.08
        break
      case 'running': {
        const p = 0.5 + 0.5 * Math.sin(t * 6)
        inten = 3 + p * 2.2; size = 0.17 + p * 0.035; haloS = 1.5 + p * 0.6; haloO = 0.7
        ringO = 0.95; spin = 3.2; ringS = 1
        break
      }
      case 'done':
        inten = 3.2; size = 0.16; haloS = 1.15; haloO = 0.55
        break
      case 'retrying': {
        const f = Math.random() > 0.35 ? 1 : 0.25
        inten = 2.6 * f + 0.6; size = 0.16; haloS = 1.3; haloO = 0.6 * f
        ringO = 0.9 * f; spin = -6; ringS = 1 + ((t * 1.8) % 1) * 0.6
        break
      }
      case 'waiting': {
        const b = 0.5 + 0.5 * Math.sin(t * 1.7)
        inten = 1.6 + b * 2.4; size = 0.15 + b * 0.03; haloS = 1.2 + b * 0.9; haloO = 0.35 + b * 0.4
        ringO = 0.25 + b * 0.5; spin = 0.4; ringS = 1 + b * 0.25
        break
      }
      case 'killed':
      case 'failed': {
        const f = 0.6 + 0.4 * Math.sin(t * 22) * Math.sin(t * 7)
        inten = 2.6 * f + 0.4; size = 0.14; haloS = 1.1; haloO = 0.5 * f
        break
      }
      case 'skipped':
        inten = 0.4; size = 0.07; haloS = 0.4; haloO = 0.04
        break
    }
    // re-ignite wave after resurrection
    if (!ghost) {
      const since = now - sceneFx.resurrectT
      if (since < 3 && isDone(status)) {
        const w = since * 5 - (def.idx - 1) * 0.45
        if (w > 0 && w < 1.4) {
          const boost = Math.sin((w / 1.4) * Math.PI)
          inten += boost * 4
          haloS += boost * 1.2
        }
      }
    } else {
      const since = now - sceneFx.ghostResetT
      if (since < 1.3) {
        const k = 1 - since / 1.3
        inten += k * 3 * (Math.random() > 0.5 ? 1 : 0.3)
      }
    }
    if (ghost) {
      inten *= 0.62
      haloO *= 0.55
    }
    tgt.set(pal[status]).multiplyScalar(inten)
    col.lerp(tgt, 1 - Math.exp(-dt * 10))
    scale.current += (size - scale.current) * (1 - Math.exp(-dt * 10))
    if (core.current) {
      ;(core.current.material as THREE.MeshBasicMaterial).color.copy(col)
      core.current.scale.setScalar(scale.current * (ghost ? 0.85 : 1))
    }
    if (halo.current) {
      hcol.set(pal[status]).multiplyScalar(Math.min(2.2, inten * 0.6))
      const m = halo.current.material as THREE.SpriteMaterial
      m.color.copy(hcol)
      m.opacity += (haloO - m.opacity) * (1 - Math.exp(-dt * 8))
      const hs = halo.current.scale.x + (haloS - halo.current.scale.x) * (1 - Math.exp(-dt * 8))
      halo.current.scale.set(hs, hs, 1)
    }
    if (ring.current) {
      const m = ring.current.material as THREE.MeshBasicMaterial
      m.color.set(pal[status]).multiplyScalar(2)
      m.opacity += (ringO - m.opacity) * (1 - Math.exp(-dt * 12))
      ring.current.rotation.z += spin * dt
      ring.current.scale.setScalar(ringS)
    }
    if (reRing.current) {
      const m = reRing.current.material as THREE.MeshBasicMaterial
      m.opacity = reused ? 0.55 + 0.25 * Math.sin(t * 2) : 0
    }
    if (flare.current) {
      const m = flare.current.material as THREE.SpriteMaterial
      const on = status === 'done' ? (ghost ? 0.22 : 0.55) : status === 'running' ? 0.35 : 0
      m.opacity += (on * (0.85 + 0.15 * Math.sin(t * 1.3)) - m.opacity) * (1 - Math.exp(-dt * 6))
      m.color.set(pal[status]).multiplyScalar(1.6)
      m.rotation = Math.sin(t * 0.2) * 0.08
      const fs = (ghost ? 1.1 : 1.5) + 0.1 * Math.sin(t * 0.9)
      flare.current.scale.set(fs, fs, 1)
    }
  })

  return (
    <group position={def.pos}>
      <mesh ref={core} geometry={sphereGeo}>
        <meshBasicMaterial toneMapped={false} transparent opacity={ghost ? 0.8 : 1} />
      </mesh>
      <sprite ref={flare} scale={[1.5, 1.5, 1]}>
        <spriteMaterial map={flareTex} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <sprite ref={halo} scale={[0.6, 0.6, 1]}>
        <spriteMaterial map={glowTex} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <Billboard>
        <mesh ref={ring} geometry={arcGeo}>
          <meshBasicMaterial transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={reRing} geometry={reusedGeo}>
          <meshBasicMaterial color={new THREE.Color(2.4, 1.7, 0.7)} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      </Billboard>
    </group>
  )
}

/** three staggered light packets flowing along an edge into the running step ("data flowing") */
function Pulse({ curve, color }: { curve: THREE.QuadraticBezierCurve3; color: THREE.Color }) {
  const refs = [useRef<THREE.Sprite>(null), useRef<THREE.Sprite>(null), useRef<THREE.Sprite>(null)]
  const p = useMemo(() => new THREE.Vector3(), [])
  useFrame((s) => {
    refs.forEach((r, i) => {
      const k = (s.clock.elapsedTime * 0.75 + i / 3) % 1
      const e = k * k * (3 - 2 * k)
      curve.getPoint(e, p)
      if (r.current) {
        r.current.position.copy(p)
        ;(r.current.material as THREE.SpriteMaterial).opacity = Math.sin(k * Math.PI)
        const sc = 0.3 + 0.25 * Math.sin(k * Math.PI)
        r.current.scale.set(sc, sc, 1)
      }
    })
  })
  return (
    <>
      {refs.map((r, i) => (
        <sprite key={i} ref={r} scale={[0.42, 0.42, 1]}>
          <spriteMaterial map={glowTex} color={color} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      ))}
    </>
  )
}

const C_LIT = new THREE.Color(1.9, 1.15, 0.45)
const C_ACTIVE = new THREE.Color(2.2, 1.9, 1.4)
const C_DIM = new THREE.Color('#3a445c')
const G_LIT = new THREE.Color(0.5, 1.2, 1.7)
const G_ACTIVE = new THREE.Color(1.1, 0.9, 1.9)
const G_DIM = new THREE.Color('#1c2638')

function Edges({ steps, ghost }: { steps: Record<string, StepState>; ghost: boolean }) {
  const geo = useMemo(
    () =>
      EDGES.map(([a, b], i) => {
        const pa = new THREE.Vector3(...STEP_BY_ID[a].pos)
        const pb = new THREE.Vector3(...STEP_BY_ID[b].pos)
        const mid = curveMid(pa, pb, i)
        return { a, b, pa, pb, mid, curve: new THREE.QuadraticBezierCurve3(pa, mid, pb) }
      }),
    [],
  )
  return (
    <group>
      {geo.map((e) => {
        const fa = steps[e.a]?.status
        const fb = steps[e.b]?.status
        const lit = isDone(fa) && isDone(fb)
        const active = isDone(fa) && isActive(fb)
        const color = ghost ? (lit ? G_LIT : active ? G_ACTIVE : G_DIM) : lit ? C_LIT : active ? C_ACTIVE : C_DIM
        const opacity = (lit ? 0.9 : active ? 0.85 : 0.55) * (ghost ? 0.55 : 1)
        return (
          <group key={`${e.a}-${e.b}`}>
            <QuadraticBezierLine
              start={e.pa}
              end={e.pb}
              mid={e.mid}
              color={color}
              lineWidth={lit ? 2.2 : active ? 1.8 : 1}
              transparent
              opacity={opacity}
              toneMapped={false}
              dashed={!lit && !active}
              dashSize={0.12}
              gapSize={0.1}
            />
            {active && fb !== 'waiting' && <Pulse curve={e.curve} color={ghost ? G_ACTIVE : C_ACTIVE} />}
          </group>
        )
      })}
    </group>
  )
}

function badgeFor(st: StepState | undefined): [string, string] | null {
  if (!st) return null
  switch (st.status) {
    case 'running':
      return st.attempts > 1 ? [`RUNNING · TRY ${st.attempts}`, 'run'] : ['RUNNING', 'run']
    case 'retrying':
      return ['RETRYING', 'retry']
    case 'waiting':
      return ['AWAITING HUMAN', 'wait']
    case 'killed':
      return ['KILLED', 'kill']
    case 'failed':
      return ['FAILED', 'kill']
    case 'skipped':
      return ['SKIPPED', 'skip']
    case 'done':
      if (st.reused) return ['REUSED', 'reused']
      if (st.attempts > 1) return [`DONE · ${st.attempts} TRIES`, 'done']
      return null
    default:
      return null
  }
}

function Label({ def, st }: { def: StepDef; st: StepState | undefined }) {
  const status = st?.status ?? 'pending'
  const badge = badgeFor(st)
  return (
    <Html position={def.pos} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div className={`slabel ${def.labelSide} st-${status}`}>
        <div className="slabel-agent" style={{ color: AGENT_COLORS[def.agent] }}>
          <span className="slabel-idx">{def.idx}</span>
          {def.agent}
        </div>
        <div className="slabel-text">{def.label}</div>
        {badge && <div className={`slabel-badge b-${badge[1]}`}>{badge[0]}</div>}
      </div>
    </Html>
  )
}

function GhostLabel({ def, st }: { def: StepDef; st: StepState | undefined }) {
  const on = !!st && isActive(st.status)
  return (
    <Html position={def.pos} zIndexRange={[19, 0]} style={{ pointerEvents: 'none' }}>
      <div className={`glabel ${def.labelSide} ${on ? '' : 'off'}`}>
        {def.short}
        {st && st.attempts > 1 ? ` · run #${st.attempts}` : ''}
      </div>
    </Html>
  )
}

export function Constellation({
  steps, ghost, title, subtitle, position, scale = 1,
}: {
  steps: StepState[] | null
  ghost: boolean
  title: string
  subtitle: string
  position: [number, number, number]
  scale?: number
}) {
  const byStep = useMemo(() => {
    const m: Record<string, StepState> = {}
    for (const s of steps ?? []) m[s.step] = s
    return m
  }, [steps])
  return (
    <group position={position} scale={scale}>
      <Edges steps={byStep} ghost={ghost} />
      {STEP_DEFS.map((d) => (
        <Star key={d.step} def={d} st={byStep[d.step]} ghost={ghost} />
      ))}
      {!ghost && STEP_DEFS.map((d) => <Label key={d.step} def={d} st={byStep[d.step]} />)}
      {ghost && STEP_DEFS.map((d) => <GhostLabel key={d.step} def={d} st={byStep[d.step]} />)}
      <Html position={ghost ? [-7.2, 0.1, 0] : [-7.75, 2.85, 0]} zIndexRange={[18, 0]} style={{ pointerEvents: 'none' }}>
        <div className={`lane-title ${ghost ? 'ghost' : 'durable'}`}>
          <div className="lane-title-main">{title}</div>
          <div className="lane-title-sub">{subtitle}</div>
        </div>
      </Html>
    </group>
  )
}
