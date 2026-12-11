import { motion } from 'framer-motion'
import { useApp } from '../store'
import { STEP_BY_ID } from '../steps'
import type { PEvent } from '../types'
import { clockTime, fmtUsd, shortId } from '../util'
import { diagridUrl } from '../api'

const TYPE_CLASS: Record<string, string> = {
  run_started: 'info', step_started: 'run', step_done: 'ok', step_retry: 'warn', step_failed: 'bad', worker_killed: 'kill',
  worker_started: 'gold', worker_ready: 'gold', chaos: 'chaos', approval_requested: 'blue', approval_received: 'blue',
  fact_added: 'violet', graph_query: 'teal', critic_verdict: 'warn', published: 'ok', duplicate_publish: 'bad',
  run_completed: 'gold', run_failed: 'bad', ghost_restarted_from_zero: 'ghost', purchase: 'teal', purchase_deduped: 'ok',
}

function stepName(d: Record<string, unknown>) {
  const s = (d.step as string) ?? ''
  const def = STEP_BY_ID[s]
  return def ? `${def.agent} · ${def.label}` : ((d.label as string) ?? s)
}

export function describe(e: PEvent): string {
  const d = (e.data ?? {}) as Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
  if (typeof d.message === 'string' && !['step_started', 'step_done'].includes(e.type)) return d.message
  switch (e.type) {
    case 'run_started':
      return `Run ${shortId(e.run_id)} started${d.mission ? `: ${String(d.mission).slice(0, 90)}` : ''}`
    case 'step_started':
      return `${stepName(d)} started${d.attempt > 1 ? ` (attempt ${d.attempt})` : ''}${d.pid ? ` on PID ${d.pid}` : ''}${d.resumed ? ' · RESUMED after kill' : ''}`
    case 'step_done': {
      const pv = d.output_preview ?? d.preview
      return `${stepName(d)} ${d.skipped ? 'skipped' : 'done'}${d.tokens ? ` · ${d.tokens} tok` : ''}${d.cost ? ` · ${fmtUsd(d.cost, 4)}` : ''}${d.secs ? ` · ${Number(d.secs).toFixed(1)}s` : ''}${pv ? ` · ${String(pv).slice(0, 90)}` : ''}`
    }
    case 'purchase':
      return `${d.duplicate ? 'DUPLICATE ' : ''}purchase by ${d.step ?? '?'}: $${d.amount ?? '?'}${d.times > 1 ? ` (×${d.times})` : ''} · key ${d.idem_key ?? '–'}`
    case 'run_failed':
      return `Run ${shortId(e.run_id)} failed${d.error ? `: ${String(d.error).slice(0, 100)}` : ''}`
    case 'step_retry':
      return `${stepName(d)} failed: ${d.error ?? 'error'} → retrying${d.backoff_secs ? ` in ${d.backoff_secs}s` : ''}`
    case 'step_failed':
      return `${stepName(d)} FAILED: ${d.error ?? ''}`
    case 'worker_killed': {
      if (d.pids && typeof d.pids === 'object') {
        const list = Object.entries(d.pids).map(([k, v]) => `${k} PID ${v}`).join(' + ')
        return `☠ ${d.kind === 'partition' ? 'PARTITION: ' : ''}${list} killed (${d.signal ?? 'SIGKILL'}) · resurrect in ${d.resurrect_in ?? '?'}s`
      }
      return `☠ ${e.lane ?? d.lane ?? ''} worker PID ${d.pid ?? '?'} killed (${d.signal ?? 'SIGKILL'})`
    }
    case 'worker_started':
      return `${e.lane ?? d.lane ?? ''} worker respawned as PID ${d.pid ?? '?'}`
    case 'worker_ready':
      return `${e.lane ?? d.lane ?? ''} worker PID ${d.pid ?? '?'} ready${e.lane === 'durable' || d.lane === 'durable' ? ': Diagrid replays history, resumes run' : ''}`
    case 'chaos':
      return `Chaos: ${d.kind ?? ''} ${d.target ? `→ ${d.target}` : ''}`
    case 'approval_requested':
      return `Human sign-off requested: workflow waiting durably for an external event${d.preview ? ` · ${String(d.preview).slice(0, 80)}` : ''}`
    case 'approval_received':
      return `Human ${d.approved ? 'APPROVED' : 'REJECTED'}${d.note ? `: “${d.note}”` : ''}`
    case 'fact_added':
      return d.s ? `(${d.s}) -[${d.p}]-> (${d.o})` : `+${d.count ?? '?'} facts written to the Relate graph`
    case 'graph_query':
      return `Cypher picked focus entity → ${d.focus ?? '?'}`
    case 'critic_verdict':
      return `Critic round ${d.round ?? '?'}: ${d.approved ? 'APPROVED' : 'REJECTED'}${d.score ? ` (${d.score}/10)` : ''}`
    case 'published':
      return `Published${d.channel ? ` to ${d.channel}` : ''}${d.url ? ` → ${d.url}` : ''}${d.idem_key ? ` · key ${d.idem_key}` : ''}${d.deduplicated ? ' · duplicate suppressed by idempotency key' : ''}`
    case 'duplicate_publish':
      return `DUPLICATE publish ×${d.times ?? d.count ?? '?'}${d.url ? ` → ${d.url}` : ''}`
    case 'purchase_deduped':
      return `Purchase replay by ${d.step ?? '?'} suppressed by idempotency key ${d.idem_key ?? ''} (no double charge)`
    case 'run_completed':
      return `Run ${shortId(e.run_id)} ${d.status ?? 'completed'}${d.title ? `: ${d.title}` : ''}`
    case 'ghost_restarted_from_zero':
      return `Ghost restarts from step 1${d.generation ? ` (generation ${d.generation})` : ''}${d.steps_lost ? `: lost ${d.steps_lost} completed steps` : ''}`
    default:
      return JSON.stringify(d).slice(0, 140)
  }
}

export default function Bottom() {
  const events = useApp((s) => s.events)
  const detail = useApp((s) => s.detail)
  const sel = useApp((s) => s.selectedId)
  const sse = useApp((s) => s.sse)
  const mode = useApp((s) => s.mode)
  const cat = detail?.catalyst
  return (
    <footer className="footbar glass">
      <div className="bottom-info">
        <div className="bi-row">
          <span className="bi-k">RUN</span>
          <span className="bi-v mono">
            {sel ?? '–'}
            {mode === 'live' && sel && detail?.run.lane !== 'ghost' && (
              <a className="diagrid-link" href={diagridUrl(sel)} target="_blank" rel="noopener noreferrer" title="Open this workflow instance in the Diagrid Catalyst console">
                Open in Diagrid ↗
              </a>
            )}
          </span>
        </div>
        <div className="bi-row">
          <span className="bi-k">DIAGRID INSTANCE</span>
          <span className="bi-v mono">{cat?.instance_id ? shortId(cat.instance_id, 12) : '–'}</span>
        </div>
        <div className="bi-row">
          <span className="bi-k">RUNTIME</span>
          <span className={`bi-v mono rt ${/COMPLETED/.test(cat?.runtime_status ?? '') ? 'ok' : /FAIL|TERMIN/.test(cat?.runtime_status ?? '') ? 'bad' : 'run'}`}>
            {cat?.runtime_status ?? '–'}
          </span>
        </div>
        <div className="bi-row">
          <span className="bi-k">HISTORY</span>
          <span className="bi-v mono">{cat ? `${cat.history_events} events` : '–'}</span>
        </div>
        <div className="bi-row">
          <span className="bi-k">STREAM</span>
          <span className={`bi-v mono ${sse ? 'ok' : 'bad'}`}>{sse ? (mode === 'mock' ? 'SSE · mock' : 'SSE · live') : 'reconnecting…'}</span>
        </div>
      </div>
      <div className="ticker">
          {events.map((e) => {
            const cls = TYPE_CLASS[e.type] ?? 'info'
            const other = sel && e.run_id && e.run_id !== sel && e.run_id !== detail?.run.twin_id
            return (
              <motion.div
                key={`${e.id}-${e.ts}-${e.type}`}
                className={`tick ${cls} ${other ? 'other' : ''}`}
                initial={{ opacity: 0, x: -16, backgroundColor: 'rgba(255,255,255,0.10)' }}
                animate={{ opacity: 1, x: 0, backgroundColor: 'rgba(255,255,255,0)' }}
                transition={{ duration: 0.45 }}
              >
                <span className="t-time mono">{clockTime(e.ts)}</span>
                <span className={`t-lane ${e.lane ?? 'sys'}`}>{e.lane ?? 'sys'}</span>
                <span className={`t-type ${cls}`}>{e.type.replace(/_/g, ' ')}</span>
                <span className="t-msg">{describe(e)}</span>
              </motion.div>
            )
          })}
        {!events.length && <div className="empty">Waiting for events… launch a mission or hit KILL.</div>}
      </div>
    </footer>
  )
}
