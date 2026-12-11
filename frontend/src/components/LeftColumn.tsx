import { useEffect, useState } from 'react'
import { chaos, launch, select, useApp } from '../store'
import type { ChaosKind, ChaosTarget } from '../types'
import { fmtSecs, shortId, timeAgo, useNow } from '../util'
import { Partition, Poison, Rocket, Skull, Snail, Storm } from './Icons'

function Toggle({ on, onChange, label, hint, accent }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string; accent: string }) {
  return (
    <button type="button" className={`toggle ${on ? 'on' : ''}`} style={{ ['--acc' as string]: accent }} onClick={() => onChange(!on)} aria-pressed={on}>
      <span className="toggle-track">
        <span className="toggle-knob" />
      </span>
      <span className="toggle-text">
        <span className="toggle-label">{label}</span>
        <span className="toggle-hint">{hint}</span>
      </span>
    </button>
  )
}

export function MissionLauncher() {
  const templates = useApp((s) => s.templates)
  const launching = useApp((s) => s.launching)
  const [tpl, setTpl] = useState<string | null>(null)
  const [mission, setMission] = useState('')
  const [approval, setApproval] = useState(true)
  const [ghost, setGhost] = useState(true)

  useEffect(() => {
    if (!tpl && templates.length) {
      setTpl(templates[0].id)
      setMission(templates[0].mission)
    }
  }, [templates, tpl])

  const go = () => {
    if (!mission.trim()) return
    const t = templates.find((x) => x.id === tpl)
    launch({ mission: mission.trim(), template: t && t.mission === mission.trim() ? t.id : tpl ?? undefined, require_approval: approval, ghost })
  }

  return (
    <section className="card launcher glass">
      <div className="card-head">
        <h3>Mission launcher</h3>
        <span className="card-sub">5 agents + human</span>
      </div>
      <div className="chips">
        {templates.map((t) => (
          <button
            key={t.id}
            className={`chip ${tpl === t.id ? 'active' : ''}`}
            onClick={() => {
              setTpl(t.id)
              setMission(t.mission)
            }}
            title={t.mission}
          >
            <span className="chip-emoji">{t.emoji}</span>
            {t.title}
          </button>
        ))}
        {!templates.length && <span className="muted small">loading templates…</span>}
      </div>
      <textarea
        className="mission-input"
        value={mission}
        onChange={(e) => setMission(e.target.value)}
        rows={3}
        placeholder="Describe a research mission…"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) go()
        }}
      />
      <div className="toggles">
        <Toggle on={approval} onChange={setApproval} label="Human sign-off gate" hint="durable wait for approval" accent="#60a5fa" />
        <Toggle on={ghost} onChange={setGhost} label="Race a Ghost Twin" hint="naive, non-durable copy" accent="#7dd3fc" />
      </div>
      <button className="launch-btn" onClick={go} disabled={launching || !mission.trim()}>
        <Rocket size={20} />
        {launching ? 'LAUNCHING…' : 'LAUNCH MISSION'}
      </button>
    </section>
  )
}

const PRESETS: { kind: ChaosKind; title: string; desc: string; Icon: typeof Storm; color: string }[] = [
  { kind: 'rate_limit', title: '429 Storm', desc: 'Next 2 LLM calls rate-limited', Icon: Storm, color: '#fbbf24' },
  { kind: 'poison', title: 'Poison Step', desc: 'Next activity crashes once', Icon: Poison, color: '#a3e635' },
  { kind: 'slow', title: 'Slow Tool', desc: '+6s latency on next activity', Icon: Snail, color: '#7dd3fc' },
  { kind: 'partition', title: 'Net Partition', desc: 'Workers down for 12s', Icon: Partition, color: '#f472b6' },
]

export function ChaosConsole() {
  const pending = useApp((s) => s.pendingChaos)
  const dead = useApp((s) => s.fx.durableDead)
  const killAt = useApp((s) => s.fx.kill?.at ?? 0)
  const downSecs = useApp((s) => s.fx.kill?.downSecs ?? 3)
  const resurrectAt = useApp((s) => s.status?.workers.durable.resurrect_at ?? null)
  const now = useNow(200)
  const [target, setTarget] = useState<ChaosTarget>('both')
  const remaining = dead ? (resurrectAt ? Math.max(0, resurrectAt - now / 1000) : Math.max(0, downSecs - (now - killAt) / 1000)) : 0

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || el.isContentEditable)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'k' || e.key === 'K') {
        e.preventDefault()
        chaos('kill', target)
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [target])

  return (
    <section className="card chaos glass">
      <div className="card-head">
        <h3>Chaos console</h3>
        <div className="seg">
          {(['both', 'durable', 'ghost'] as ChaosTarget[]).map((t) => (
            <button key={t} className={target === t ? 'on' : ''} onClick={() => setTarget(t)}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <button className={`kill-btn ${dead ? 'is-dead' : ''} ${pending === 'kill' ? 'busy' : ''}`} onClick={() => chaos('kill', target)}>
        <span className="kill-glow" />
        <Skull size={34} />
        <span className="kill-text">
          <span className="kill-title">{dead ? 'WORKER DOWN' : 'KILL WORKER'}</span>
          <span className="kill-sub mono">{dead ? `supervisor resurrecting… ${fmtSecs(remaining)}` : 'SIGKILL mid-run · press K'}</span>
        </span>
      </button>
      <div className="presets">
        {PRESETS.map((p) => (
          <button key={p.kind} className={`preset ${pending === p.kind ? 'busy' : ''}`} style={{ ['--pc' as string]: p.color }} onClick={() => chaos(p.kind, target)}>
            <p.Icon size={20} />
            <span>
              <span className="preset-title">{p.title}</span>
              <span className="preset-desc">{p.desc}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

const STATUS_LABEL: Record<string, string> = {
  queued: 'queued', running: 'running', waiting_approval: 'awaiting human', completed: 'completed', failed: 'failed',
}

export function RunHistory() {
  const runs = useApp((s) => s.runs)
  const selected = useApp((s) => s.selectedId)
  const now = useNow(5000) / 1000
  const durable = runs.filter((r) => r.lane === 'durable')
  return (
    <section className="card history glass">
      <div className="card-head">
        <h3>Run history</h3>
        <span className="card-sub">{durable.length} runs</span>
      </div>
      <div className="history-list">
        {durable.map((r) => (
          <button key={r.id} className={`hrow ${selected === r.id ? 'active' : ''}`} onClick={() => select(r.id)}>
            <span className={`hstatus s-${r.status}`} />
            <span className="hbody">
              <span className="hmission">{r.result?.title ?? r.mission}</span>
              <span className="hmeta mono">
                {shortId(r.id)} · {timeAgo(r.created_at, now)}
                {r.twin_id ? ' · +ghost' : ''}
              </span>
            </span>
            <span className={`hpill s-${r.status}`}>{STATUS_LABEL[r.status] ?? r.status}</span>
          </button>
        ))}
        {!durable.length && <div className="empty">No runs yet. Launch a mission above.</div>}
      </div>
    </section>
  )
}
