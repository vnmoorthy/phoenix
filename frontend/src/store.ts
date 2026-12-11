// Global app store (useSyncExternalStore) + data flow: SSE events, throttled refetches, polling, actions.
import { useSyncExternalStore } from 'react'
import { createLiveApi, probeLive, type Api } from './api'
import { STEP_DEFS } from './steps'
import type {
  Any, ChaosKind, ChaosTarget, GraphData, Lane, LaunchBody, PEvent, Race, Run, RunDetail, Scorecard, Status, StepState, Template,
} from './types'

export type TabId = 'ledger' | 'graph' | 'critic' | 'brief' | 'score'

export interface Toast {
  id: number
  kind: 'ok' | 'err' | 'info' | 'chaos'
  title: string
  body?: string
}

export interface KillInfo {
  pid: number | null
  ghostPid: number | null
  lanes: Lane[]
  at: number
  downSecs: number
}

export interface ResurrectInfo {
  pid: number | null
  runId: string | null
  step: number
  stepLabel: string | null
  reused: number
  total: number
  at: number
}

export interface Fx {
  durableBooting: number | null
  durableDead: boolean
  ghostDead: boolean
  killSeq: number
  ghostKillSeq: number
  kill: KillInfo | null
  resurrectSeq: number
  resurrect: ResurrectInfo | null
  ghostResetSeq: number
}

export interface State {
  mode: 'connecting' | 'live' | 'mock'
  mockReason: string | null
  status: Status | null
  statusOk: boolean
  lastPids: { durable: number | null; ghost: number | null }
  sse: boolean
  templates: Template[]
  runs: Run[]
  selectedId: string | null
  detail: RunDetail | null
  ghostDetail: RunDetail | null
  race: Race | null
  graph: GraphData | null
  scorecard: Scorecard | null
  events: PEvent[]
  critic: Record<string, Any[]>
  toasts: Toast[]
  fx: Fx
  tab: TabId
  launching: boolean
  pendingChaos: ChaosKind | null
}

let state: State = {
  mode: 'connecting',
  mockReason: null,
  status: null,
  statusOk: false,
  lastPids: { durable: null, ghost: null },
  sse: false,
  templates: [],
  runs: [],
  selectedId: null,
  detail: null,
  ghostDetail: null,
  race: null,
  graph: null,
  scorecard: null,
  events: [],
  critic: {},
  toasts: [],
  fx: { durableBooting: null, durableDead: false, ghostDead: false, killSeq: 0, ghostKillSeq: 0, kill: null, resurrectSeq: 0, resurrect: null, ghostResetSeq: 0 },
  tab: 'ledger',
  launching: false,
  pendingChaos: null,
}

const subs = new Set<() => void>()
const subscribe = (f: () => void) => {
  subs.add(f)
  return () => {
    subs.delete(f)
  }
}

function set(p: Partial<State> | ((s: State) => Partial<State>)) {
  const patch = typeof p === 'function' ? p(state) : p
  state = { ...state, ...patch }
  subs.forEach((f) => f())
}

export const getState = () => state
export function useApp<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => sel(state))
}

/** Mutable effect clock read inside R3F useFrame (no React re-render). Times are performance.now()/1000. */
export const sceneFx = {
  killT: -100,
  resurrectT: -100,
  ghostKillT: -100,
  ghostResetT: -100,
  dead: false,
  ghostDead: false,
  resumeStep: null as string | null,
}
const nowS = () => performance.now() / 1000

let api: Api | null = null
export const getApi = () => api

// ------------------------------------------------------------------ throttle
interface Thr {
  last: number
  timer: ReturnType<typeof setTimeout> | null
  inflight: boolean
  again: boolean
}
const thr = new Map<string, Thr>()
function schedule(key: string, fn: () => Promise<void>, gap = 500) {
  let t = thr.get(key)
  if (!t) {
    t = { last: 0, timer: null, inflight: false, again: false }
    thr.set(key, t)
  }
  const T = t
  if (T.inflight || T.timer) {
    T.again = true
    return
  }
  const wait = Math.max(0, T.last + gap - Date.now())
  T.timer = setTimeout(async () => {
    T.timer = null
    T.inflight = true
    T.last = Date.now()
    try {
      await fn()
    } catch {
      /* surfaced elsewhere */
    } finally {
      T.inflight = false
      if (T.again) {
        T.again = false
        schedule(key, fn, gap)
      }
    }
  }, wait)
}

// ------------------------------------------------------------------ toasts
let toastId = 0
export function toast(kind: Toast['kind'], title: string, body?: string, ms = 4500) {
  const id = ++toastId
  set((s) => ({ toasts: [...s.toasts.slice(-4), { id, kind, title, body }] }))
  setTimeout(() => dismissToast(id), ms)
}
export function dismissToast(id: number) {
  set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
}
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e))

// ------------------------------------------------------------------ fetchers
let statusFails = 0
async function refreshStatus() {
  if (!api) return
  try {
    const s = await api.status()
    statusFails = 0
    handleStatus(s)
  } catch {
    // tolerate transient blips (hidden tab throttling, slow backend) before showing "unreachable"
    if (++statusFails >= 3) set({ statusOk: false })
  }
}

function handleStatus(s: Status) {
  const lp = { ...state.lastPids }
  if (s.workers?.durable?.pid) lp.durable = s.workers.durable.pid
  if (s.workers?.ghost?.pid) lp.ghost = s.workers.ghost.pid
  set({ status: s, statusOk: true, lastPids: lp })
  // safety net when SSE missed a worker event
  const t = nowS()
  const d = s.workers?.durable
  if (d) {
    if (!d.alive && !state.fx.durableDead && t - sceneFx.resurrectT > 2) triggerKill('durable', state.lastPids.durable, s.auto_resurrect_secs)
    if (d.alive && d.ready && state.fx.durableDead && t - sceneFx.killT > 1.5 && d.pid !== state.fx.kill?.pid) triggerResurrect('durable', d.pid)
  }
  const g = s.workers?.ghost
  if (g) {
    if (!g.alive && !state.fx.ghostDead && t - sceneFx.resurrectT > 2 && t - sceneFx.ghostKillT > 2) triggerKill('ghost', state.lastPids.ghost, s.auto_resurrect_secs)
    if (g.alive && g.ready && state.fx.ghostDead && t - sceneFx.ghostKillT > 1.5) triggerResurrect('ghost', g.pid)
  }
}

async function refreshRuns(autoselect = false) {
  if (!api) return
  try {
    const runs = await api.runs()
    set({ runs })
    if ((autoselect || !state.selectedId) && runs.length) {
      const d = runs.find((r) => r.lane === 'durable')
      if (d && !state.selectedId) select(d.id)
    }
  } catch {
    /* polled again */
  }
}

async function refreshSelected() {
  const id = state.selectedId
  if (!api || !id) return
  const [d, r] = await Promise.allSettled([api.run(id), api.race(id)])
  if (state.selectedId !== id) return
  const patch: Partial<State> = {}
  if (d.status === 'fulfilled') patch.detail = d.value
  if (r.status === 'fulfilled') patch.race = r.value
  set(patch)
  const run = patch.detail?.run ?? state.detail?.run
  if (run && (run.status === 'completed' || run.status === 'failed') && !state.scorecard) schedule('score', refreshScore, 1000)
  if (!state.ghostDetail && (patch.detail?.run.twin_id || patch.race?.ghost)) schedule('ghost', refreshGhost, 800)
}

async function refreshGraph() {
  const id = state.selectedId
  if (!api || !id) return
  try {
    const g = await api.graph(id)
    if (state.selectedId === id) set({ graph: g })
  } catch {
    /* ignore */
  }
}

async function refreshGhost() {
  const id = state.selectedId
  const twin = state.detail?.run.twin_id ?? state.race?.ghost?.run.id
  if (!api || !id || !twin) return
  try {
    const g = await api.run(twin)
    if (state.selectedId === id) set({ ghostDetail: g })
  } catch {
    /* ignore */
  }
}

async function refreshScore() {
  const id = state.selectedId
  if (!api || !id) return
  try {
    const sc = await api.scorecard(id)
    if (state.selectedId === id) set({ scorecard: sc })
  } catch {
    /* ignore */
  }
}

function refreshAllSelected() {
  schedule('sel', refreshSelected, 450)
  schedule('graph', refreshGraph, 700)
  schedule('ghost', refreshGhost, 900)
  schedule('score', refreshScore, 1200)
}

// ------------------------------------------------------------------ fx
function triggerKill(lane: Lane, pid: number | null, downSecs?: number) {
  const t = nowS()
  const down = downSecs ?? state.status?.auto_resurrect_secs ?? 3
  if (lane === 'durable') {
    if (state.fx.durableDead) return
    sceneFx.dead = true
    sceneFx.killT = t
    const recentGhost = t - sceneFx.ghostKillT < 1.5
    set((s) => ({
      fx: {
        ...s.fx,
        durableBooting: null,
        durableDead: true,
        killSeq: s.fx.killSeq + 1,
        kill: {
          pid: pid ?? s.lastPids.durable,
          ghostPid: recentGhost ? s.fx.kill?.ghostPid ?? s.lastPids.ghost : null,
          lanes: recentGhost ? ['durable', 'ghost'] : ['durable'],
          at: Date.now(),
          downSecs: down,
        },
      },
    }))
  } else {
    if (state.fx.ghostDead) return
    sceneFx.ghostDead = true
    sceneFx.ghostKillT = t
    const recentDurable = t - sceneFx.killT < 1.5 && state.fx.kill
    set((s) => ({
      fx: {
        ...s.fx,
        ghostDead: true,
        ghostKillSeq: s.fx.ghostKillSeq + 1,
        kill: recentDurable && s.fx.kill ? { ...s.fx.kill, ghostPid: pid ?? s.lastPids.ghost, lanes: ['durable', 'ghost'] } : s.fx.kill,
      },
    }))
  }
}

function currentDurableSteps(): StepState[] | null {
  return state.race?.durable.steps ?? state.detail?.steps ?? null
}

function triggerResurrect(lane: Lane, pid: number | null) {
  const t = nowS()
  if (lane === 'ghost') {
    if (!state.fx.ghostDead) return
    sceneFx.ghostDead = false
    set((s) => ({ fx: { ...s.fx, ghostDead: false } }))
    return
  }
  if (!state.fx.durableDead) return
  const steps = currentDurableSteps()
  const run = state.detail?.run ?? state.race?.durable.run
  const active = !!run && (run.status === 'running' || run.status === 'waiting_approval' || run.status === 'queued')
  let reused = 0
  let resume: StepState | null = null
  if (steps) {
    const sorted = [...steps].sort((a, b) => a.idx - b.idx)
    reused = sorted.filter((s) => s.status === 'done' || s.status === 'skipped').length
    resume = sorted.find((s) => s.status !== 'done' && s.status !== 'skipped') ?? null
  }
  sceneFx.dead = false
  sceneFx.resurrectT = t
  sceneFx.resumeStep = active ? resume?.step ?? null : null
  set((s) => ({
    fx: {
      ...s.fx,
      durableBooting: null,
      durableDead: false,
      resurrectSeq: s.fx.resurrectSeq + 1,
      resurrect: {
        pid,
        runId: active ? run!.id : null,
        step: resume ? resume.idx : Math.min(12, reused + 1),
        stepLabel: resume ? resume.label : null,
        reused,
        total: 12,
        at: Date.now(),
      },
    },
  }))
  schedule('status', refreshStatus, 300)
}

// ------------------------------------------------------------------ events
const seen = new Set<string>()
function eventLanes(e: PEvent): Lane[] {
  const l = (e.lane ?? e.data?.lane ?? e.data?.worker) as string | undefined
  if (l === 'durable' || l === 'ghost') return [l]
  const t = e.data?.targets
  if (Array.isArray(t)) {
    const ls = t.filter((x: unknown) => x === 'durable' || x === 'ghost') as Lane[]
    if (ls.length) return ls
  }
  const pids = e.data?.pids
  if (pids && typeof pids === 'object') {
    const ls = (['durable', 'ghost'] as Lane[]).filter((x) => x in pids)
    if (ls.length) return ls
  }
  if (e.data?.target === 'both' || l === 'both') return ['durable', 'ghost']
  if (e.data?.target === 'ghost') return ['ghost']
  return ['durable']
}
function eventPid(e: PEvent, lane: Lane): number | null {
  const d = e.data ?? {}
  if (d.pids && typeof d.pids[lane] === 'number') return d.pids[lane]
  return typeof d.pid === 'number' ? d.pid : null
}

/** apply worker lifecycle events to the cached status immediately (pills update without waiting for the poll) */
function patchWorker(lane: Lane, patch: Partial<Status['workers']['durable']>) {
  const st = state.status
  if (!st?.workers?.[lane]) return
  set({ status: { ...st, workers: { ...st.workers, [lane]: { ...st.workers[lane], ...patch } } } })
}

function onEvent(e: PEvent) {
  const key = `${e.id}:${e.ts}:${e.type}`
  if (seen.has(key)) return
  seen.add(key)
  if (seen.size > 2000) seen.clear()
  if (e.type !== 'heartbeat') set((s) => ({ events: [e, ...s.events].slice(0, 60) }))

  // the backend replays recent history on (re)connect: only animate/toast fresh events
  const fresh = Date.now() / 1000 - (e.ts ?? 0) < 12
  const sel = state.selectedId
  const twin = state.detail?.run.twin_id ?? state.race?.ghost?.run.id ?? null
  const relevant = e.run_id === null || e.run_id === sel || (twin !== null && e.run_id === twin)
  const data = e.data ?? {}

  switch (e.type) {
    case 'worker_killed':
      if (fresh) for (const l of eventLanes(e)) patchWorker(l, { alive: false, ready: false, pid: null })
      if (fresh) for (const l of eventLanes(e)) triggerKill(l, eventPid(e, l), data.resurrect_in)
      schedule('status', refreshStatus, 300)
      break
    case 'worker_started':
    case 'worker_ready':
      for (const l of eventLanes(e)) {
        const pid = eventPid(e, l)
        if (pid) set((s) => ({ lastPids: { ...s.lastPids, [l]: pid } }))
        if (fresh) patchWorker(l, { alive: true, ready: e.type === 'worker_ready', pid, started_at: e.ts })
        if (!fresh) continue
        // durable: the overlay flips to "respawned / replaying" on worker_started and resurrects on worker_ready
        if (l === 'durable' && e.type === 'worker_started' && state.fx.durableDead) {
          set((s) => ({ fx: { ...s.fx, durableBooting: pid ?? -1 } }))
          const seq = state.fx.killSeq
          setTimeout(() => {
            if (state.fx.durableDead && state.fx.killSeq === seq) triggerResurrect('durable', pid)
          }, 9000)
        } else triggerResurrect(l, pid)
      }
      schedule('status', refreshStatus, 300)
      break
    case 'run_started': {
      schedule('runs', () => refreshRuns(), 600)
      // follow a new durable run launched elsewhere (another tab / CLI) unless we're watching an active one
      const cur = state.detail?.run.status
      if (fresh && e.lane === 'durable' && e.run_id && e.run_id !== sel && (!sel || cur === 'completed' || cur === 'failed')) select(e.run_id)
      break
    }
    case 'run_completed':
    case 'run_failed':
      schedule('runs', () => refreshRuns(), 600)
      if (e.run_id === sel && fresh) {
        schedule('score', refreshScore, 600)
        set({ tab: 'score' })
      }
      break
    case 'approval_requested':
      if (e.run_id === sel && fresh) {
        set({ tab: 'critic' })
        toast('info', 'Human sign-off requested', 'The workflow is waiting durably. Approve or reject in the Critic tab.')
      }
      break
    case 'critic_verdict':
      if (e.run_id) set((s) => ({ critic: { ...s.critic, [e.run_id!]: [...(s.critic[e.run_id!] ?? []), data] } }))
      break
    case 'ghost_restarted_from_zero':
      if (relevant && fresh) {
        sceneFx.ghostResetT = nowS()
        set((s) => ({ fx: { ...s.fx, ghostResetSeq: s.fx.ghostResetSeq + 1 } }))
      }
      break
    case 'duplicate_publish':
      if (relevant && fresh) toast('err', 'Ghost published a DUPLICATE', data.message ?? `Brief posted ${data.times ?? data.count ?? 2}× without an idempotency key`)
      break
    case 'purchase':
      if (relevant && fresh && data.duplicate) toast('err', `Ghost paid twice: ${data.step ?? 'dataset'}`, `Non-idempotent purchase repeated ×${data.times ?? 2} ($${data.amount ?? '?'} each)`)
      break
    case 'published':
      if (relevant && fresh && e.lane === 'durable' && !data.deduplicated) toast('ok', 'Published exactly once', `Idempotency key ${data.idem_key ?? ''}`)
      break
  }

  if (relevant && e.type !== 'heartbeat') {
    schedule('sel', refreshSelected, 450)
    if (['fact_added', 'graph_query', 'step_done', 'run_completed'].includes(e.type)) schedule('graph', refreshGraph, 700)
    if (e.lane === 'ghost' || ['published', 'duplicate_publish', 'purchase', 'run_completed', 'ghost_restarted_from_zero'].includes(e.type)) schedule('ghost', refreshGhost, 900)
    if (['run_completed', 'run_failed', 'worker_ready', 'step_retry', 'published', 'approval_received', 'purchase'].includes(e.type)) schedule('score', refreshScore, 1200)
  }
}

// ------------------------------------------------------------------ actions
export function select(id: string) {
  if (state.selectedId === id) {
    refreshAllSelected()
    return
  }
  set({ selectedId: id, detail: null, race: null, graph: null, scorecard: null, ghostDetail: null })
  refreshAllSelected()
}

export function setTab(tab: TabId) {
  set({ tab })
}

export async function launch(body: LaunchBody) {
  if (!api) return
  set({ launching: true })
  try {
    const r = await api.launch(body)
    toast('ok', 'Mission launched', `Durable run ${r.durable_run_id}${r.ghost_run_id ? ` racing ghost ${r.ghost_run_id}` : ''}`)
    set({ tab: 'ledger' })
    select(r.durable_run_id)
    schedule('runs', () => refreshRuns(), 200)
  } catch (e) {
    toast('err', 'Launch failed', errMsg(e))
  } finally {
    set({ launching: false })
  }
}

const CHAOS_TITLES: Record<ChaosKind, string> = {
  kill: 'SIGKILL sent',
  rate_limit: '429 storm injected',
  poison: 'Poison step armed',
  slow: 'Slow tool armed',
  partition: 'Network partition',
}

export async function chaos(kind: ChaosKind, target: ChaosTarget = 'both') {
  if (!api) return
  set({ pendingChaos: kind })
  try {
    const r = await api.chaos(kind, target)
    toast(r.ok === false ? 'err' : 'chaos', CHAOS_TITLES[kind], r.message)
  } catch (e) {
    toast('err', `Chaos ${kind} failed`, errMsg(e))
  } finally {
    set({ pendingChaos: null })
    schedule('status', refreshStatus, 250)
  }
}

export async function approve(approved: boolean, note?: string) {
  const id = state.selectedId
  if (!api || !id) return
  toast('info', approved ? 'Sending approval…' : 'Sending rejection…', 'Raising the external event on the durable workflow', 2500)
  try {
    await api.approve(id, approved, note)
    toast(approved ? 'ok' : 'info', approved ? 'Approved' : 'Rejected', approved ? 'Approval event raised on the durable workflow' : 'The brief will not be published')
    schedule('sel', refreshSelected, 200)
  } catch (e) {
    toast('err', 'Approval failed', errMsg(e))
  }
}

export function retryLive() {
  const u = new URL(location.href)
  u.searchParams.delete('mock')
  location.href = u.toString()
}

// ------------------------------------------------------------------ init
let started = false
export async function init() {
  if (started) return
  started = true
  const params = new URLSearchParams(location.search)
  const forced = params.get('mock') === '1'
  // On a local machine the real backend is expected: retry patiently (it may be busy or restarting)
  // instead of silently falling back to simulation. Static hosting (GitHub Pages) falls back fast.
  const isLocal = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(location.hostname)
  let live: Awaited<ReturnType<typeof probeLive>> = null
  if (!forced) {
    const tries = isLocal ? 8 : 1
    for (let i = 0; i < tries && !live; i++) {
      live = await probeLive(isLocal ? 6000 : 2500)
      if (!live && i < tries - 1) await new Promise((r) => setTimeout(r, 1500))
    }
  }
  if (live) {
    api = createLiveApi()
    set({ mode: 'live', mockReason: null })
    handleStatus(live)
  } else {
    const { createMockApi } = await import('./mock')
    api = createMockApi()
    set({ mode: 'mock', mockReason: forced ? 'forced by ?mock=1' : 'backend offline' })
    refreshStatus()
  }
  api.subscribe(onEvent, (c) => set({ sse: c }))
  api
    .templates()
    .then((t) => set({ templates: t }))
    .catch((e) => toast('err', 'Could not load templates', errMsg(e)))
  await refreshRuns(true)
  setInterval(() => refreshStatus(), 2000)
  setInterval(() => {
    if (state.selectedId) schedule('sel', refreshSelected, 450)
  }, 3000)
  setInterval(() => {
    refreshRuns()
    if (state.selectedId) {
      schedule('graph', refreshGraph, 700)
      schedule('ghost', refreshGhost, 900)
    }
  }, 6000)
}

// ------------------------------------------------------------------ helpers
export const STEP_ORDER = STEP_DEFS.map((d) => d.step)
