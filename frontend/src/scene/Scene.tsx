import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Bloom, ChromaticAberration, EffectComposer, HueSaturation, Vignette } from '@react-three/postprocessing'
import type { ChromaticAberrationEffect, HueSaturationEffect, VignetteEffect } from 'postprocessing'
import * as THREE from 'three'
import { Constellation } from './Constellation'
import { EmberBurst, HeroBackdrop, Nebula, PhoenixRise, ShootingStar, StarDust } from './Particles'
import { getState, sceneFx, useApp } from '../store'
import { STEP_BY_ID } from '../steps'
import type { StepState } from '../types'
import { layoutRef } from '../util'

const DURABLE_POS: [number, number, number] = [0.2, 1.25, 0]
const GHOST_POS: [number, number, number] = [1.5, -3.35, -1.2]
const GHOST_SCALE = 0.82
const WORLD_W = 17.4
const WORLD_H = 9.6

function worldPos(step: string, ghost: boolean) {
  const d = STEP_BY_ID[step]
  const base = ghost ? GHOST_POS : DURABLE_POS
  const s = ghost ? GHOST_SCALE : 1
  return new THREE.Vector3(base[0] + d.pos[0] * s, base[1] + d.pos[1] * s, base[2] + d.pos[2] * s)
}

/** fits the camera so the constellation sits inside the center column (the canvas is full-screen behind glass panels) */
function ViewFitter() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const controls = useThree((s) => s.controls) as unknown as { update: () => void; target: THREE.Vector3; minDistance: number; maxDistance: number } | null
  const last = useRef('')
  useFrame(() => {
    const r = layoutRef
    if (!r.ready) return
    const key = `${size.width}x${size.height}|${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.w)},${Math.round(r.h)}|${controls ? 1 : 0}`
    if (key === last.current) return
    last.current = key
    const cx = r.x + r.w / 2
    const cy = r.y + r.h / 2
    camera.setViewOffset(size.width, size.height, size.width / 2 - cx, size.height / 2 - cy, size.width, size.height)
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360)
    const dW = (WORLD_W * size.height) / (2 * tanHalf * Math.max(200, r.w))
    const dH = (WORLD_H * size.height) / (2 * tanHalf * Math.max(200, r.h))
    const d = Math.max(dW, dH)
    const target = controls?.target ?? new THREE.Vector3()
    const dir = camera.position.clone().sub(target).normalize()
    camera.position.copy(target).add(dir.multiplyScalar(d))
    camera.updateProjectionMatrix()
    if (controls) {
      controls.minDistance = d * 0.55
      controls.maxDistance = d * 1.5
      controls.update()
    }
  })
  return null
}

/** gentle back-and-forth auto orbit */
function Sway() {
  const controls = useThree((s) => s.controls) as unknown as {
    getAzimuthalAngle: () => number
    autoRotateSpeed: number
  } | null
  useFrame(() => {
    if (!controls) return
    const az = controls.getAzimuthalAngle()
    // three's OrbitControls: positive autoRotateSpeed decreases the azimuth
    if (az > 0.28 && controls.autoRotateSpeed < 0) controls.autoRotateSpeed = 0.3
    if (az < -0.28 && controls.autoRotateSpeed > 0) controls.autoRotateSpeed = -0.3
  })
  return null
}

function Rig({ children }: { children: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!g.current) return
    const k = performance.now() / 1000 - sceneFx.killT
    if (k >= 0 && k < 1.0) {
      const a = Math.pow(1 - k, 2) * 0.45
      g.current.position.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a, (Math.random() - 0.5) * a * 0.5)
      g.current.rotation.z = (Math.random() - 0.5) * a * 0.05
    } else {
      g.current.position.set(0, 0, 0)
      g.current.rotation.z = 0
    }
  })
  return <group ref={g}>{children}</group>
}

function Post() {
  const hue = useRef<HueSaturationEffect>(null)
  const ca = useRef<ChromaticAberrationEffect>(null)
  const vig = useRef<VignetteEffect>(null)
  const caOffset = useMemo(() => new THREE.Vector2(0, 0), [])
  useFrame((_, dt) => {
    const now = performance.now() / 1000
    const target = sceneFx.dead ? -0.82 : 0
    if (hue.current) hue.current.saturation += (target - hue.current.saturation) * (1 - Math.exp(-Math.min(dt, 0.05) * (sceneFx.dead ? 6 : 2.5)))
    const k = now - sceneFx.killT
    const g = k >= 0 && k < 0.6 ? Math.pow(1 - k / 0.6, 1.6) * 0.018 : 0
    if (vig.current) {
      const pulse = k >= 0 && k < 0.6 ? Math.sin((k / 0.6) * Math.PI) : 0
      vig.current.darkness = 0.7 + pulse * 0.45
      vig.current.offset = 0.22 + pulse * 0.18
    }
    const r = now - sceneFx.resurrectT
    const g2 = r >= 0 && r < 0.6 ? (1 - r / 0.6) * 0.004 : 0
    if (ca.current) ca.current.offset.set(g + g2, (g + g2) * 0.5)
  })
  return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur intensity={1.05} luminanceThreshold={0.42} luminanceSmoothing={0.18} radius={0.62} levels={7} />
      <ChromaticAberration ref={ca} offset={caOffset} radialModulation={false} modulationOffset={0} />
      <HueSaturation ref={hue} hue={0} saturation={0} />
      <Vignette ref={vig} eskil={false} offset={0.22} darkness={0.7} />
    </EffectComposer>
  )
}

interface Burst {
  id: number
  origin: THREE.Vector3
  color: string
}
let burstId = 0

function Effects({ durableSteps, ghostSteps }: { durableSteps: StepState[] | null; ghostSteps: StepState[] | null }) {
  const killSeq = useApp((s) => s.fx.killSeq)
  const ghostKillSeq = useApp((s) => s.fx.ghostKillSeq)
  const resurrectSeq = useApp((s) => s.fx.resurrectSeq)
  const [bursts, setBursts] = useState<Burst[]>([])
  const [phoenix, setPhoenix] = useState<{ id: number; target: THREE.Vector3 } | null>(null)
  const dRef = useRef(durableSteps)
  const gRef = useRef(ghostSteps)
  dRef.current = durableSteps
  gRef.current = ghostSteps

  const spawn = (steps: StepState[] | null, ghost: boolean) => {
    const live = (steps ?? []).filter((s) => s.status === 'running' || s.status === 'retrying' || s.status === 'killed' || (ghost && s.status === 'waiting'))
    const origins = live.length ? live.map((s) => worldPos(s.step, ghost)) : [ghost ? new THREE.Vector3(GHOST_POS[0], GHOST_POS[1], GHOST_POS[2]) : new THREE.Vector3(0, DURABLE_POS[1], 0)]
    const nb = origins.map((o) => ({ id: ++burstId, origin: o, color: ghost ? '#a78bfa' : '#ff2d55' }))
    setBursts((b) => [...b, ...nb].slice(-10))
    setTimeout(() => setBursts((b) => b.filter((x) => !nb.includes(x))), 2600)
  }

  useEffect(() => {
    if (killSeq > 0) spawn(dRef.current, false)
  }, [killSeq])
  useEffect(() => {
    if (ghostKillSeq > 0) spawn(gRef.current, true)
  }, [ghostKillSeq])
  useEffect(() => {
    if (resurrectSeq === 0) return
    const step = sceneFx.resumeStep
    const target = step ? worldPos(step, false) : new THREE.Vector3(0, DURABLE_POS[1], 0)
    const id = resurrectSeq
    setPhoenix({ id, target })
    const t = setTimeout(() => setPhoenix((p) => (p && p.id === id ? null : p)), 4200)
    return () => clearTimeout(t)
  }, [resurrectSeq])

  return (
    <>
      {bursts.map((b) => (
        <EmberBurst key={b.id} origin={b.origin} color={b.color} />
      ))}
      {phoenix && <PhoenixRise key={phoenix.id} target={phoenix.target} />}
    </>
  )
}

function World() {
  const race = useApp((s) => s.race)
  const detail = useApp((s) => s.detail)
  const durableSteps = race?.durable.steps ?? detail?.steps ?? null
  const ghostSteps = race?.ghost?.steps ?? null
  const ghostRestarts = race?.ghost?.metrics.restarts ?? 0
  const durableRestarts = race?.durable.metrics.restarts ?? 0
  const hasGhost = !!race?.ghost || (!race && !getState().selectedId)
  return (
    <Rig>
      <Constellation
        steps={durableSteps}
        ghost={false}
        title="DURABLE · Diagrid workflow"
        subtitle={durableRestarts ? `resumed ×${durableRestarts} · zero work lost` : 'checkpointed every step'}
        position={DURABLE_POS}
      />
      {hasGhost && (
        <Constellation
          steps={ghostSteps}
          ghost
          title="GHOST TWIN"
          subtitle={ghostRestarts ? `restarted from 0 ×${ghostRestarts}` : 'naive · no checkpoints'}
          position={GHOST_POS}
          scale={GHOST_SCALE}
        />
      )}
      <Effects durableSteps={durableSteps} ghostSteps={ghostSteps} />
    </Rig>
  )
}

export default function Scene() {
  return (
    <div className="scene">
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 2.2, 22], fov: 42, near: 0.1, far: 200 }}
        gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      >
        <color attach="background" args={['#05060a']} />
        <fog attach="fog" args={['#05060a', 40, 90]} />
        <Suspense fallback={null}>
          <HeroBackdrop />
        </Suspense>
        <StarDust />
        <StarDust count={900} near={12} far={22} size={0.13} speed={0.011} />
        <StarDust count={2400} near={70} far={110} size={0.35} speed={0.003} />
        <Nebula />
        <ShootingStar />
        <World />
        <OrbitControls makeDefault enablePan={false} autoRotate autoRotateSpeed={0.32} enableDamping dampingFactor={0.06} minPolarAngle={1.15} maxPolarAngle={1.85} rotateSpeed={0.5} />
        <ViewFitter />
        <Sway />
        <Post />
      </Canvas>
    </div>
  )
}
