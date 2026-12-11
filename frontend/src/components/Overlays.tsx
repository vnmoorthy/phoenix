import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { approve, dismissToast, setTab, useApp } from '../store'
import { fmtSecs, shortId, useNow } from '../util'
import { diagridUrl } from '../api'
import { Check, Flame, Skull, XIcon } from './Icons'
import { asset } from '../util'

export function KillOverlay() {
  const dead = useApp((s) => s.fx.durableDead)
  const kill = useApp((s) => s.fx.kill)
  const killSeq = useApp((s) => s.fx.killSeq)
  const booting = useApp((s) => s.fx.durableBooting)
  const resurrectAt = useApp((s) => s.status?.workers.durable.resurrect_at ?? null)
  const now = useNow(100)
  const remaining = resurrectAt ? Math.max(0, resurrectAt - now / 1000) : kill ? Math.max(0, kill.downSecs - (now - kill.at) / 1000) : 0
  return (
    <>
      <AnimatePresence>
        {killSeq > 0 && (
          <motion.div
            key={`flash-${killSeq}`}
            className="red-flash"
            initial={{ opacity: 0.95 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 1.1, ease: 'easeOut' }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {dead && kill && (
          <motion.div
            key={`kill-${killSeq}`}
            className="kill-overlay"
            initial={{ opacity: 0, scale: 1.25 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92, filter: 'blur(6px)' }}
            transition={{ type: 'spring', stiffness: 380, damping: 22 }}
          >
            <div className="ko-icon">
              <Skull size={54} />
            </div>
            <div className="ko-title glitch" data-text="WORKER KILLED">
              WORKER KILLED
            </div>
            <div className="ko-sub mono">
              PID {kill.pid ?? '?'} · SIGKILL
              {kill.ghostPid ? <span className="ko-ghost"> · ghost PID {kill.ghostPid}</span> : null}
            </div>
            {booting ? (
              <div className="ko-foot booting">
                <span className="ko-bar">
                  <span className="indeterminate" />
                </span>
                respawned as <b className="mono">PID {booting > 0 ? booting : '…'}</b> · reconnecting to Diagrid Catalyst, replaying workflow history…
              </div>
            ) : (
              <div className="ko-foot">
                <span className="ko-bar">
                  <span style={{ width: `${kill.downSecs ? Math.min(100, (1 - remaining / kill.downSecs) * 100) : 0}%` }} />
                </span>
                supervisor resurrecting in <b className="mono">{fmtSecs(remaining)}</b>
                {' · '}state is safe in Diagrid
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

export function ResurrectOverlay() {
  const seq = useApp((s) => s.fx.resurrectSeq)
  const info = useApp((s) => s.fx.resurrect)
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (!seq) return
    setShown(seq)
    const t = setTimeout(() => setShown(0), 4600)
    return () => clearTimeout(t)
  }, [seq])
  return (
    <AnimatePresence>
      {shown > 0 && info && (
        <motion.div
          key={`res-${shown}`}
          className="res-overlay"
          initial={{ opacity: 0, y: 60, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -40 }}
          transition={{ delay: 0.6, type: 'spring', stiffness: 200, damping: 20 }}
        >
          <motion.div
            className="res-ring"
            initial={{ scale: 0.2, opacity: 1 }}
            animate={{ scale: 5.5, opacity: 0 }}
            transition={{ delay: 0.6, duration: 1.3, ease: 'easeOut' }}
          />
          <motion.img
            src={asset('phoenix_emblem.png')}
            alt=""
            className="res-emblem"
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: [0.4, 1.35, 1.15], opacity: [0, 0.95, 0.32] }}
            transition={{ delay: 0.6, duration: 1.2, times: [0, 0.45, 1], ease: 'easeOut' }}
          />
          <div className="ro-icon">
            <Flame size={56} />
          </div>
          <div className="ro-title">RESURRECTED</div>
          {info.runId ? (
            <div className="ro-sub">
              resuming run <b className="mono">{shortId(info.runId)}</b> at step{' '}
              <b className="mono">
                {info.step}/{info.total}
              </b>
              {info.stepLabel ? <span className="ro-step"> ({info.stepLabel})</span> : null} · <b className="mono gold">{info.reused}</b> steps reused
            </div>
          ) : (
            <div className="ro-sub">worker is back · no active run to resume</div>
          )}
          <div className="ro-foot mono">new PID {info.pid ?? '…'} · zero completed work re-executed</div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function GhostResetFlash() {
  const seq = useApp((s) => s.fx.ghostResetSeq)
  const restarts = useApp((s) => s.race?.ghost?.metrics.restarts ?? 0)
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (!seq) return
    setShown(seq)
    const t = setTimeout(() => setShown(0), 3800)
    return () => clearTimeout(t)
  }, [seq])
  return (
    <AnimatePresence>
      {shown > 0 && (
        <motion.div
          key={`gr-${shown}`}
          className="ghost-reset"
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 40 }}
          transition={{ delay: 1.2 }}
        >
          <span className="gr-title">GHOST RESTARTED FROM ZERO</span>
          <span className="gr-sub">all completed work thrown away · restart #{restarts || 1}</span>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function CenterHud() {
  const mode = useApp((s) => s.mode)
  const detail = useApp((s) => s.detail)
  const race = useApp((s) => s.race)
  const run = detail?.run
  const m = race?.durable.metrics ?? detail?.metrics
  const waiting = run?.status === 'waiting_approval'
  const [note] = useState('')
  return (
    <>
      <div className="hud-top">
        {run ? (
          <>
            <div className="hud-mission" title={run.mission}>
              {run.result?.title ?? run.mission}
            </div>
            <div className="hud-meta">
              <span className="mono">{shortId(run.id)}</span>
              {mode === 'live' && run.lane !== 'ghost' && (
                <a className="diagrid-link hud" href={diagridUrl(run.id)} target="_blank" rel="noopener noreferrer" title="Open this workflow instance in the Diagrid Catalyst console">
                  Open in Diagrid ↗
                </a>
              )}
              <span className={`hpill s-${run.status}`}>{run.status.replace('_', ' ')}</span>
              <span className="mono hud-steps">
                {m?.steps_done ?? 0}/{m?.steps_total ?? 12} steps
              </span>
            </div>
          </>
        ) : (
          <div className="hud-mission muted">No run selected · launch a mission to light up the constellation</div>
        )}
      </div>
      <AnimatePresence>
        {waiting && (
          <motion.div className="hud-approval" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}>
            <span className="pulse-dot blue" />
            <span className="ha-text">
              <b>Human sign-off required.</b> The workflow is parked durably (kill it now: it will still be waiting).
            </span>
            <button className="btn approve sm" onClick={() => approve(true, note || undefined)}>
              <Check size={16} /> Approve
            </button>
            <button className="btn reject sm" onClick={() => approve(false)}>
              <XIcon size={16} /> Reject
            </button>
            <button className="btn ghosty sm" onClick={() => setTab('critic')}>
              Review draft
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="hud-legend">
        <span><i className="lg pending" />pending</span>
        <span><i className="lg running" />running</span>
        <span><i className="lg done" />done</span>
        <span><i className="lg retrying" />retrying</span>
        <span><i className="lg waiting" />waiting</span>
        <span><i className="lg killed" />killed</span>
        <span><i className="lg reused" />reused</span>
        <span className="lg-hint">drag to orbit</span>
      </div>
    </>
  )
}

export function Toasts() {
  const toasts = useApp((s) => s.toasts)
  return (
    <div className="toasts">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            className={`toast ${t.kind}`}
            initial={{ opacity: 0, x: 40, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40 }}
            layout
            onClick={() => dismissToast(t.id)}
          >
            <div className="toast-title">{t.title}</div>
            {t.body && <div className="toast-body">{t.body}</div>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
