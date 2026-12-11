// Typed client for the PHOENIX backend (CONTRACT.md) + SSE with auto-reconnect.
import type {
  ChaosKind, ChaosTarget, GraphData, LaunchBody, PEvent, Race, Run, RunDetail, Scorecard, Status, Template,
} from './types'

export interface Api {
  mode: 'live' | 'mock'
  status(): Promise<Status>
  templates(): Promise<Template[]>
  launch(body: LaunchBody): Promise<{ durable_run_id: string; ghost_run_id: string | null }>
  runs(): Promise<Run[]>
  run(id: string): Promise<RunDetail>
  race(id: string): Promise<Race>
  graph(id: string): Promise<GraphData>
  scorecard(id: string): Promise<Scorecard>
  chaos(kind: ChaosKind, target?: ChaosTarget): Promise<{ ok: boolean; message: string }>
  approve(id: string, approved: boolean, note?: string): Promise<{ ok: boolean }>
  /** subscribe to the event stream; returns an unsubscribe fn */
  subscribe(onEvent: (e: PEvent) => void, onConn: (connected: boolean) => void): () => void
}

async function json<T>(url: string, init?: RequestInit, timeoutMs = 10000): Promise<T> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const r = await fetch(url, {
      ...init,
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    })
    if (!r.ok) {
      let msg = `${r.status} ${r.statusText}`
      try {
        const b = await r.json()
        msg = (typeof b?.detail === 'string' ? b.detail : b?.message) ?? msg
      } catch {
        /* ignore */
      }
      throw new Error(msg)
    }
    return (await r.json()) as T
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new Error(`timeout: ${url}`)
    throw e
  } finally {
    clearTimeout(t)
  }
}

const post = <T,>(url: string, body: unknown) => json<T>(url, { method: 'POST', body: JSON.stringify(body) }, 30000)

/** deep link to the workflow instance in the Diagrid Catalyst console */
export const diagridUrl = (runId: string) => `https://catalyst.r1.diagrid.io/workflows/phoenix/${encodeURIComponent(runId)}`

export async function probeLive(timeoutMs = 2500): Promise<Status | null> {
  try {
    const s = await json<Status>('/api/status', undefined, timeoutMs)
    if (s && typeof s === 'object' && 'workers' in s) return s
    return null
  } catch {
    return null
  }
}

export function createLiveApi(): Api {
  const e = encodeURIComponent
  return {
    mode: 'live',
    status: () => json<Status>('/api/status', undefined, 6000),
    templates: () => json<Template[]>('/api/templates'),
    launch: (body) => post('/api/missions', body),
    runs: () => json<Run[]>('/api/runs'),
    run: (id) => json<RunDetail>(`/api/runs/${e(id)}`),
    race: (id) => json<Race>(`/api/race/${e(id)}`),
    graph: (id) => json<GraphData>(`/api/graph/${e(id)}`),
    scorecard: (id) => json<Scorecard>(`/api/scorecard/${e(id)}`),
    chaos: (kind, target = 'both') => post('/api/chaos', { kind, target }),
    approve: (id, approved, note) => post(`/api/runs/${e(id)}/approve`, { approved, note }),
    subscribe(onEvent, onConn) {
      let es: EventSource | null = null
      let stopped = false
      let lastMsg = Date.now()
      let retry: ReturnType<typeof setTimeout> | null = null
      const connect = () => {
        if (stopped) return
        es?.close()
        es = new EventSource('/api/stream')
        lastMsg = Date.now()
        es.onopen = () => {
          lastMsg = Date.now()
          onConn(true)
        }
        es.onmessage = (m) => {
          lastMsg = Date.now()
          try {
            const ev = JSON.parse(m.data) as PEvent
            if (ev && typeof ev.type === 'string') onEvent(ev)
          } catch {
            /* ignore malformed */
          }
        }
        es.onerror = () => {
          onConn(false)
          if (es && es.readyState === EventSource.CLOSED && !retry) {
            retry = setTimeout(() => {
              retry = null
              connect()
            }, 1500)
          }
        }
      }
      connect()
      // watchdog: if the stream silently stalls (server restart, proxy), reconnect
      const watchdog = setInterval(() => {
        if (Date.now() - lastMsg > 30000) connect()
      }, 5000)
      return () => {
        stopped = true
        clearInterval(watchdog)
        if (retry) clearTimeout(retry)
        es?.close()
      }
    },
  }
}
