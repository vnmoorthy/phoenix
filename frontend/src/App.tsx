import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { init, useApp } from './store'
import { asset, layoutRef } from './util'
import TopBar from './components/TopBar'
import { ChaosConsole, MissionLauncher, RunHistory } from './components/LeftColumn'
import { RacePanel, TabsPanel } from './components/RightColumn'
import Bottom from './components/Bottom'
import { CenterHud, GhostResetFlash, KillOverlay, ResurrectOverlay, Toasts } from './components/Overlays'

const Scene = lazy(() => import('./scene/Scene'))

function Splash() {
  const mode = useApp((s) => s.mode)
  const [show, setShow] = useState(() => {
    try {
      return !sessionStorage.getItem('phoenix-splash')
    } catch {
      return true
    }
  })
  const [minDone, setMinDone] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setMinDone(true), 1100)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    if (show && minDone && mode !== 'connecting') {
      setShow(false)
      try {
        sessionStorage.setItem('phoenix-splash', '1')
      } catch {
        /* ignore */
      }
    }
  }, [show, minDone, mode])
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="splash" initial={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.04 }} transition={{ duration: 0.6 }}>
          <motion.img src={asset('phoenix_emblem.png')} alt="" initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.7, ease: 'easeOut' }} />
          <div className="splash-title">PHOENIX</div>
          <div className="splash-sub">Connecting to Diagrid Catalyst…</div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default function App() {
  const center = useRef<HTMLDivElement>(null)
  const dead = useApp((s) => s.fx.durableDead)

  useEffect(() => {
    init()
  }, [])

  useLayoutEffect(() => {
    const el = center.current
    if (!el) return
    const update = () => {
      const r = el.getBoundingClientRect()
      layoutRef.x = r.left
      layoutRef.y = r.top
      layoutRef.w = r.width
      layoutRef.h = r.height
      layoutRef.ready = true
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    window.addEventListener('resize', update)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [])

  return (
    <>
      <Suspense fallback={null}>
        <Scene />
      </Suspense>
      <div className={`app ${dead ? 'is-dead' : ''}`}>
        <TopBar />
        <aside className="col left">
          <MissionLauncher />
          <ChaosConsole />
          <RunHistory />
        </aside>
        <main className="center" ref={center}>
          <CenterHud />
          <KillOverlay />
          <ResurrectOverlay />
          <GhostResetFlash />
        </main>
        <aside className="col right">
          <RacePanel />
          <TabsPanel />
        </aside>
        <Bottom />
      </div>
      <Toasts />
      <Splash />
    </>
  )
}
