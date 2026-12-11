import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react'
import { init, useApp } from './store'
import { layoutRef } from './util'
import TopBar from './components/TopBar'
import { ChaosConsole, MissionLauncher, RunHistory } from './components/LeftColumn'
import { RacePanel, TabsPanel } from './components/RightColumn'
import Bottom from './components/Bottom'
import { CenterHud, GhostResetFlash, KillOverlay, ResurrectOverlay, Toasts } from './components/Overlays'

const Scene = lazy(() => import('./scene/Scene'))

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
    </>
  )
}
