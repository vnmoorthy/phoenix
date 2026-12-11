import { useApp, retryLive } from '../store'
import { asset, fmtSecs, useNow } from '../util'
import type { Worker } from '../types'

function WorkerPill({ name, w, lastPid, ghost }: { name: string; w: Worker | undefined; lastPid: number | null; ghost?: boolean }) {
  const now = useNow(1000) / 1000
  const dead = !!w && !w.alive
  const booting = !!w && w.alive && !w.ready
  const pid = w?.pid ?? lastPid
  const up = w?.started_at && w.alive ? fmtSecs(now - w.started_at) : '–'
  return (
    <div className={`wpill ${ghost ? 'ghost' : 'durable'} ${dead ? 'dead' : booting ? 'booting' : 'alive'}`} key={dead ? 'd' : 'a'}>
      <span className="wpill-dot" />
      <div className="wpill-body">
        <div className="wpill-name">
          {name}
          {dead && <span className="wpill-dead">DEAD</span>}
          {booting && <span className="wpill-boot">BOOTING</span>}
        </div>
        <div className="wpill-meta mono">
          <span className={dead ? 'strike' : ''}>PID {pid ?? '–'}</span>
          {!ghost && <span>up {up}</span>}
          <span>↻ {w?.restarts ?? 0}</span>
        </div>
      </div>
    </div>
  )
}

export default function TopBar() {
  const status = useApp((s) => s.status)
  const statusOk = useApp((s) => s.statusOk)
  const mode = useApp((s) => s.mode)
  const mockReason = useApp((s) => s.mockReason)
  const lastPids = useApp((s) => s.lastPids)
  const sse = useApp((s) => s.sse)
  const now = useNow(1000)
  const cat = status?.catalyst
  const connected = !!cat?.connected && statusOk
  return (
    <header className="topbar glass">
      <div className="brand">
        <img src={asset('phoenix_emblem.png')} alt="" className="brand-emblem" />
        <div>
          <div className="wordmark">PHOENIX</div>
          <div className="tagline">Chaos Observatory for AI Agents</div>
        </div>
        {mode === 'mock' && (
          <button className="mock-badge" onClick={retryLive} title={`Mock mode (${mockReason}). Click to retry the live backend.`}>
            MOCK
            <span>{mockReason === 'backend offline' ? 'backend offline · retry' : 'simulated'}</span>
          </button>
        )}
        {mode === 'connecting' && <span className="mock-badge connecting">CONNECTING…</span>}
      </div>

      <div className="topbar-mid">
        <div className={`catalyst-pill ${connected ? 'ok' : 'bad'}`} title={cat?.error ?? cat?.grpc ?? ''}>
          <span className="cdot" />
          <div>
            <div className="cp-title">Diagrid Catalyst {connected ? 'connected' : statusOk ? 'disconnected' : 'unreachable'}</div>
            <div className="cp-meta mono">
              {cat ? `${cat.project} · ${cat.app_id}` : '–'}
              {cat?.error ? ` · ${cat.error}` : ''}
            </div>
          </div>
        </div>
        <WorkerPill name="Durable worker" w={status?.workers.durable} lastPid={lastPids.durable} />
        <WorkerPill name="Ghost worker" w={status?.workers.ghost} lastPid={lastPids.ghost} ghost />
      </div>

      <div className="topbar-right">
        <div className="model-pill">
          <span className="label">MODEL</span>
          <span className="mono">{status?.model ?? '–'}</span>
        </div>
        <div className={`sse-pill ${sse ? 'ok' : 'bad'}`} title="Server-sent event stream">
          <span className="cdot" />
          {sse ? 'LIVE' : 'RECONNECTING'}
        </div>
        <div className="clock mono">
          {new Date(now).toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </div>
      </div>
    </header>
  )
}
