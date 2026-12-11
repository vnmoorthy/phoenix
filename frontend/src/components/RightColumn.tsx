import { useMemo, useState } from 'react'
import { approve, setTab, useApp, type TabId } from '../store'
import { AGENT_COLORS, STEP_DEFS } from '../steps'
import type { Any, RunMetrics, SideEffect, StepState } from '../types'
import { fmtBig, fmtSecs, fmtTokens, fmtUsd, pidColor, renderMarkdown, shortId, useNow, useTween } from '../util'
import GraphPanel from './GraphPanel'
import { Check, Recycle, XIcon } from './Icons'

// ------------------------------------------------------------------ race
function Bar({ done, total, kind }: { done: number; total: number; kind: 'durable' | 'ghost' }) {
  const pct = total ? Math.min(100, (done / total) * 100) : 0
  return (
    <div className={`bar ${kind}`}>
      <div className="bar-fill" style={{ width: `${pct}%` }} />
      <span className="bar-label mono">
        {done}/{total}
      </span>
    </div>
  )
}

function liveWall(m: RunMetrics | undefined, created: number | undefined, finished: number | null | undefined, status: string | undefined, now: number) {
  if (!m) return 0
  if (created && !finished && (status === 'running' || status === 'waiting_approval')) return Math.max(m.wall_secs, now - created)
  return m.wall_secs
}

export function RacePanel() {
  const race = useApp((s) => s.race)
  const now = useNow(500) / 1000
  const saved = useTween(Math.max(0, race?.saved.cost ?? 0), 1200)
  const annual = useTween(Math.max(0, race?.projected.annual_cost_saved ?? 0), 1600)
  const d = race?.durable
  const g = race?.ghost
  const rows: { k: string; d: string; g: string; worse?: boolean }[] = [
    { k: '$ spent', d: fmtUsd(d?.metrics.cost), g: g ? fmtUsd(g.metrics.cost) : '–', worse: !!g && g.metrics.cost > (d?.metrics.cost ?? 0) },
    ...(d?.metrics.data_spend !== undefined || g?.metrics.data_spend !== undefined
      ? [{ k: 'data bought', d: fmtUsd(d?.metrics.data_spend ?? 0, 2), g: g ? fmtUsd(g.metrics.data_spend ?? 0, 2) : '–', worse: !!g && (g.metrics.data_spend ?? 0) > (d?.metrics.data_spend ?? 0) }]
      : []),
    { k: 'tokens', d: fmtTokens(d?.metrics.tokens), g: g ? fmtTokens(g.metrics.tokens) : '–', worse: !!g && g.metrics.tokens > (d?.metrics.tokens ?? 0) },
    { k: 'LLM calls', d: String(d?.metrics.llm_calls ?? '–'), g: g ? String(g.metrics.llm_calls) : '–', worse: !!g && g.metrics.llm_calls > (d?.metrics.llm_calls ?? 0) },
    { k: 'restarts', d: String(d?.metrics.restarts ?? 0), g: g ? String(g.metrics.restarts) : '–' },
    {
      k: 'wall time',
      d: fmtSecs(liveWall(d?.metrics, d?.run.created_at, d?.run.finished_at, d?.run.status, now)),
      g: g ? fmtSecs(liveWall(g.metrics, g.run.created_at, g.run.finished_at, g.run.status, now)) : '–',
    },
  ]
  return (
    <section className="card race glass">
      <div className="card-head">
        <h3>The race</h3>
        <span className="card-sub mono">{race ? shortId(race.durable.run.id) : 'no run selected'}</span>
      </div>
      <div className="race-lanes">
        <div className="race-lane durable">
          <div className="race-lane-name">
            <span className="ldot" /> Durable
            <span className="race-status">{d?.run.status?.replace('_', ' ') ?? '–'}</span>
          </div>
          <Bar done={d?.metrics.steps_done ?? 0} total={d?.metrics.steps_total ?? 12} kind="durable" />
        </div>
        <div className="race-lane ghost">
          <div className="race-lane-name">
            <span className="ldot" /> Ghost twin
            <span className="race-status">{g ? g.run.status.replace('_', ' ') : 'off'}</span>
          </div>
          <Bar done={g?.metrics.steps_done ?? 0} total={g?.metrics.steps_total ?? 12} kind="ghost" />
        </div>
      </div>
      <table className="race-table">
        <tbody>
          {rows.map((r) => (
            <tr key={r.k}>
              <td className="rk">{r.k}</td>
              <td className="rd mono">{r.d}</td>
              <td className={`rg mono ${r.worse ? 'worse' : ''}`}>{r.g}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="saved">
        <div className="saved-label">$ SAVED BY DURABILITY</div>
        <div className="saved-value mono">{fmtUsd(saved, 3)}</div>
        <div className="saved-sub">
          <span className="mono">{fmtTokens(Math.max(0, race?.saved.tokens ?? 0))}</span> tokens · <span className="mono">{Math.max(0, race?.saved.llm_calls ?? 0)}</span> LLM calls ·{' '}
          <span className="mono">{fmtSecs(Math.max(0, race?.saved.secs ?? 0))}</span> not re-done
        </div>
        <div className="projected">
          projected <span className="mono gold">${fmtBig(annual)}</span>/yr at{' '}
          <span className="mono">{fmtBig(race?.projected.runs_per_day ?? 10000)}</span> runs/day
        </div>
      </div>
    </section>
  )
}

// ------------------------------------------------------------------ ledger
const STATUS_ICON: Record<string, string> = {
  pending: '○', running: '◉', done: '●', retrying: '↻', failed: '✕', killed: '✕', waiting: '◔', skipped: '–',
}

function Ledger() {
  const detail = useApp((s) => s.detail)
  const steps: StepState[] = detail?.steps ?? []
  const diff = detail?.diff
  const by = useMemo(() => Object.fromEntries(steps.map((s) => [s.step, s])), [steps])
  const tag = (s: StepState | undefined): [string, string] | null => {
    if (!s) return null
    if (s.reused || diff?.reused.includes(s.step)) return ['REUSED', 'reused']
    if (diff?.redone.includes(s.step)) return ['REDONE', 'redone']
    if (diff?.retried.includes(s.step) || (s.attempts > 1 && s.status === 'done')) return ['RETRIED', 'retried']
    if (s.status === 'done') return ['FRESH', 'fresh']
    if (s.status === 'skipped') return ['SKIPPED', 'skipped']
    return null
  }
  if (!detail) return <div className="empty">Select or launch a run to see its resume ledger.</div>
  const pids = [...new Set(steps.flatMap((s) => s.pids))]
  return (
    <div className="ledger">
      <div className="ledger-legend">
        {pids.map((p, i) => (
          <span key={p} className="pidchip" style={{ ['--pid' as string]: pidColor(p) }}>
            {i === 0 ? 'first' : i === pids.length - 1 ? 'latest' : `#${i + 1}`} PID {p}
          </span>
        ))}
        {!pids.length && <span className="muted small">no worker has executed a step yet</span>}
      </div>
      <table className="ledger-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Step</th>
            <th>Try</th>
            <th>PIDs</th>
            <th></th>
            <th className="num">Tokens</th>
            <th className="num">Cost</th>
          </tr>
        </thead>
        <tbody>
          {STEP_DEFS.map((d) => {
            const s = by[d.step]
            const t = tag(s)
            return (
              <tr key={d.step} className={`lr st-${s?.status ?? 'pending'}`}>
                <td className="mono dim">{d.idx}</td>
                <td>
                  <span className={`sicon st-${s?.status ?? 'pending'}`}>{STATUS_ICON[s?.status ?? 'pending']}</span>
                  <span className="lstep">
                    <span className="lagent" style={{ color: AGENT_COLORS[d.agent] }}>
                      {d.agent}
                    </span>
                    {d.short}
                  </span>
                </td>
                <td className="mono">{s?.attempts ?? 0}</td>
                <td>
                  <span className="pids">
                    {(s?.pids ?? []).map((p) => (
                      <span key={p} className="pid mono" style={{ ['--pid' as string]: pidColor(p) }}>
                        {p}
                      </span>
                    ))}
                  </span>
                </td>
                <td>{t && <span className={`tag t-${t[1]}`}>{t[0]}</span>}</td>
                <td className="num mono">{s?.tokens ? fmtTokens(s.tokens) : '–'}</td>
                <td className="num mono">{s?.cost ? fmtUsd(s.cost, 4) : '–'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ------------------------------------------------------------------ critic & approval
function verdictFromStep(s: StepState | undefined, round: number): Any | null {
  if (!s || s.status !== 'done') return null
  const txt = s.output_preview ?? ''
  const approved = /approve|accept|pass|lgtm/i.test(txt) && !/reject/i.test(txt)
  const m = /(\d+(?:\.\d+)?)\s*\/\s*10/.exec(txt)
  return { round, approved, feedback: txt, fromStep: true, ...(m ? { score: Number(m[1]) } : {}) }
}

function CriticPanel() {
  const detail = useApp((s) => s.detail)
  const sel = useApp((s) => s.selectedId)
  const events = useApp((s) => (sel ? s.critic[sel] : undefined))
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  if (!detail) return <div className="empty">Select or launch a run.</div>
  const by = Object.fromEntries(detail.steps.map((s) => [s.step, s]))
  const verdicts: Any[] = []
  for (const round of [1, 2]) {
    const ev = events?.filter((e) => Number(e.round ?? e.iteration ?? 0) === round).slice(-1)[0]
    const fromStep = verdictFromStep(by[`critique_${round}`], round)
    const v = ev ?? fromStep
    if (v) verdicts.push({ ...v, round })
  }
  const waiting = detail.run.status === 'waiting_approval' || by.approval?.status === 'waiting'
  const draft = by.revise?.output_preview ?? by.draft?.output_preview ?? '(draft preview not available yet)'
  const decide = async (ok: boolean) => {
    setBusy(true)
    await approve(ok, note.trim() || undefined)
    setBusy(false)
    setNote('')
  }
  return (
    <div className="critic">
      {waiting && (
        <div className="approval-card">
          <div className="approval-head">
            <span className="pulse-dot blue" />
            HUMAN SIGN-OFF REQUIRED
            <span className="approval-sub">workflow parked durably · survives kills</span>
          </div>
          <div className="approval-draft">
            <div className="small muted">Draft v2 preview</div>
            <p>{draft}</p>
          </div>
          <input className="note-input" placeholder="Optional note to the agents…" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="approval-actions">
            <button className="btn approve" disabled={busy} onClick={() => decide(true)}>
              <Check size={18} /> Approve & publish
            </button>
            <button className="btn reject" disabled={busy} onClick={() => decide(false)}>
              <XIcon size={18} /> Reject
            </button>
          </div>
        </div>
      )}
      {verdicts.length === 0 && !waiting && <div className="empty">The Critic has not reviewed a draft yet. Round 1 is deliberately strict.</div>}
      {verdicts.map((v) => {
        const ok = v.approved === true || /approve/i.test(String(v.verdict ?? ''))
        const score = v.score ?? v.rating
        return (
          <div key={v.round} className={`verdict ${ok ? 'ok' : 'no'}`}>
            <div className="verdict-head">
              <span className="verdict-round">Round {v.round}</span>
              <span className={`verdict-badge ${ok ? 'ok' : 'no'}`}>{ok ? 'APPROVED' : 'REJECTED'}</span>
              {score !== undefined && <span className="verdict-score mono">{Number(score).toFixed(1)}/10</span>}
            </div>
            <p className="verdict-text">{String(v.feedback ?? v.reason ?? v.message ?? v.verdict ?? '')}</p>
          </div>
        )
      })}
      {by.approval && by.approval.status !== 'pending' && by.approval.status !== 'waiting' && (
        <div className={`verdict ${by.approval.status === 'done' ? 'ok' : by.approval.status === 'skipped' ? 'skip' : 'no'}`}>
          <div className="verdict-head">
            <span className="verdict-round">Human</span>
            <span className={`verdict-badge ${by.approval.status === 'done' ? 'ok' : by.approval.status === 'skipped' ? 'skip' : 'no'}`}>
              {by.approval.status === 'done' ? 'SIGNED OFF' : by.approval.status === 'skipped' ? 'GATE OFF' : by.approval.status.toUpperCase()}
            </span>
          </div>
          {by.approval.output_preview && <p className="verdict-text">{by.approval.output_preview}</p>}
        </div>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ brief
const normKind = (k: string) => k.replace(/\s*\(.*\)\s*$/, '').trim() || k

function SideEffects() {
  const detail = useApp((s) => s.detail)
  const ghost = useApp((s) => s.ghostDetail)
  const d = detail?.side_effects ?? []
  const g = ghost?.side_effects ?? []
  const kinds = [...new Set([...d, ...g].map((x) => normKind(x.kind)))]
  const sum = (arr: SideEffect[], k: string) => arr.filter((x) => normKind(x.kind) === k)
  const dTotal = d.reduce((a, x) => a + x.count, 0)
  const gTotal = g.reduce((a, x) => a + x.count, 0)
  const gDup = g.reduce((a, x) => a + Math.max(0, x.count - 1), 0)
  const dDeduped = d.reduce((a, x) => a + (x.deduped ?? 0), 0)
  const gWaste = g.reduce((a, x) => a + Math.max(0, x.count - 1) * (x.amount ?? 0), 0)
  return (
    <div className="exactly-once">
      <div className="eo-cell durable">
        <div className="eo-label">Durable side effects</div>
        <div className="eo-count mono">×{dTotal}</div>
        <div className="eo-meta">{dDeduped ? `${dDeduped} replays suppressed by idempotency keys` : 'idempotency key per effect'}</div>
        {dTotal > 0 && <span className="eo-badge ok">EXACTLY ONCE</span>}
      </div>
      <div className={`eo-cell ghost ${gDup ? 'has-dup' : ''}`}>
        <div className="eo-label">Ghost side effects</div>
        <div className="eo-count mono">×{gTotal}</div>
        <div className="eo-meta">{ghost ? (gDup ? `${gDup} duplicate${gDup > 1 ? 's' : ''}${gWaste ? ` · ${fmtUsd(gWaste, 2)} paid twice` : ''}` : 'no idempotency keys') : 'no ghost twin'}</div>
        {gDup > 0 && <span className="eo-badge dup">DUPLICATE ×{gDup}</span>}
      </div>
      {kinds.length > 0 && (
        <table className="se-table">
          <tbody>
            {kinds.map((k) => {
              const dd = sum(d, k)
              const gg = sum(g, k)
              const dc = dd.reduce((a, x) => a + x.count, 0)
              const gc = gg.reduce((a, x) => a + x.count, 0)
              const gdup = gg.reduce((a, x) => a + Math.max(0, x.count - 1), 0)
              return (
                <tr key={k}>
                  <td className="se-kind">{k}</td>
                  <td className="mono se-d">×{dc}</td>
                  <td className={`mono se-g ${gdup ? 'dup' : ''}`}>
                    ×{gc}
                    {gdup > 0 && <span className="se-dup">+{gdup} dup</span>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </div>
  )
}

function BriefPanel() {
  const detail = useApp((s) => s.detail)
  if (!detail) return <div className="empty">Select or launch a run.</div>
  const html = detail.run.result?.brief_md ? renderMarkdown(detail.run.result.brief_md) : null
  return (
    <div className="brief">
      <SideEffects />
      {html ? (
        <article className="md" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <div className="empty">The brief appears here once the Publisher step completes.</div>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ scorecard
function ScorePanel() {
  const sc = useApp((s) => s.scorecard)
  const detail = useApp((s) => s.detail)
  if (!detail) return <div className="empty">Select or launch a run.</div>
  if (!sc) return <div className="empty">Scorecard is computed as the run progresses…</div>
  const done = detail.run.status === 'completed' || detail.run.status === 'failed'
  const items: [string, string][] = [
    ['Recovery time', sc.recovery_secs === null ? '–' : fmtSecs(sc.recovery_secs)],
    ['Steps reused', String(sc.steps_reused)],
    ['Steps redone', String(sc.steps_redone)],
    ['Retries absorbed', String(sc.retries)],
    ['Kills survived', String(sc.kills)],
    ['Duplicates prevented', String(sc.duplicate_side_effects_prevented)],
    ['Tokens saved', fmtTokens(sc.tokens_saved)],
    ['$ saved', fmtUsd(sc.cost_saved, 3)],
  ]
  return (
    <div className="cert">
      <div className="cert-inner">
        <div className="cert-top">
          <div className="cert-kicker">Certificate of Durability</div>
          <div className="cert-title">{detail.run.result?.title ?? detail.run.mission}</div>
          <div className="cert-run mono">run {detail.run.id}</div>
        </div>
        <div className="cert-body">
          <div className={`grade g-${sc.grade}`}>
            <span>{sc.grade}</span>
            <small>{done ? 'final grade' : 'provisional'}</small>
          </div>
          <div className="cert-stats">
            {items.map(([k, v]) => (
              <div key={k} className="cstat">
                <span className="cstat-v mono">{v}</span>
                <span className="cstat-k">{k}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="cert-foot">
          <span>
            <Recycle size={14} /> Diagrid Catalyst durable workflow
          </span>
          <span className="mono">{detail.catalyst?.history_events ?? '–'} history events</span>
          <span className="cert-sig">PHOENIX</span>
        </div>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ tabs
const TABS: { id: TabId; label: string }[] = [
  { id: 'ledger', label: 'Ledger' },
  { id: 'graph', label: 'Graph' },
  { id: 'critic', label: 'Critic' },
  { id: 'brief', label: 'Brief' },
  { id: 'score', label: 'Score' },
]

export function TabsPanel() {
  const tab = useApp((s) => s.tab)
  const status = useApp((s) => s.detail?.run.status)
  const hasBrief = useApp((s) => !!s.detail?.run.result)
  const graphN = useApp((s) => s.graph?.nodes.length ?? 0)
  const grade = useApp((s) => s.scorecard?.grade)
  const badge = (id: TabId) => {
    if (id === 'critic' && status === 'waiting_approval') return <span className="tab-badge blue">!</span>
    if (id === 'brief' && hasBrief) return <span className="tab-badge green">✓</span>
    if (id === 'graph' && graphN) return <span className="tab-count mono">{graphN}</span>
    if (id === 'score' && grade && (status === 'completed' || status === 'failed')) return <span className="tab-count mono gold">{grade}</span>
    return null
  }
  return (
    <section className="card tabs glass">
      <div className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
            {badge(t.id)}
          </button>
        ))}
      </div>
      <div className="tab-body">
        {tab === 'ledger' && <Ledger />}
        {tab === 'graph' && <GraphPanel />}
        {tab === 'critic' && <CriticPanel />}
        {tab === 'brief' && <BriefPanel />}
        {tab === 'score' && <ScorePanel />}
      </div>
    </section>
  )
}

