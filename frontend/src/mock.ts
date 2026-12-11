// In-browser simulation of the whole PHOENIX contract (used with ?mock=1 or when the backend is offline).
import type { Api } from './api'
import type {
  ChaosKind, ChaosTarget, Fact, GraphData, GraphQuery, Lane, LaunchBody, PEvent, Race, Run, RunDetail, RunMetrics,
  Scorecard, SideEffect, StepState, Status, Template, Worker,
} from './types'
import { STEP_BY_ID, STEP_DEFS } from './steps'

const PRICE = 0.000015 // $ per token (blended)
const AUTO_RESURRECT = 3
const BASE_SECS: Record<string, number> = {
  plan: 2.4, scout_1: 3.2, scout_2: 2.8, scout_3: 3.5, analyze: 3.8, graph_query: 1.8, draft: 3.0,
  critique_1: 2.4, revise: 2.8, critique_2: 2.2, approval: 0, publish: 2.0,
}
const TOKENS: Record<string, number> = {
  plan: 900, scout_1: 1900, scout_2: 1750, scout_3: 2050, analyze: 2400, graph_query: 0, draft: 2600,
  critique_1: 1200, revise: 2500, critique_2: 1000, approval: 0, publish: 0,
}

interface Bank {
  id: string
  title: string
  angles: [string, string, string]
  facts: string[] // "S|P|O"
  kinds: Record<string, string>
  briefTitle: string
}

const BANKS: Bank[] = [
  {
    id: 'durable-agents',
    title: 'Durable execution for AI agents',
    angles: ['engines & runtimes', 'failure modes in agent loops', 'cost of lost work'],
    facts: [
      'Dapr Workflow|BUILT_ON|Dapr', 'Diagrid Catalyst|HOSTS|Dapr Workflow', 'AI Agents|REQUIRE|Durable Execution',
      'Temporal|PROVIDES|Durable Execution', 'Dapr Workflow|PROVIDES|Durable Execution', 'Restate|PROVIDES|Durable Execution',
      'Durable Execution|PREVENTS|Lost Work', 'AI Agents|CALL|LLM APIs', 'LLM APIs|EMIT|429 Rate Limits',
      'Dapr Workflow|RETRIES|429 Rate Limits', 'Diagrid Catalyst|OFFERS|Managed Runtime', 'Inngest|PROVIDES|Durable Execution',
      'Idempotency Keys|PREVENT|Duplicate Side Effects', 'Dapr Workflow|USES|Idempotency Keys', 'Lost Work|INFLATES|Token Spend',
      'Durable Execution|ENABLES|Human-in-the-loop',
    ],
    kinds: {
      'Dapr Workflow': 'product', Dapr: 'product', 'Diagrid Catalyst': 'product', Temporal: 'product', Restate: 'product', Inngest: 'product',
      'AI Agents': 'concept', 'Durable Execution': 'concept', 'Lost Work': 'risk', 'LLM APIs': 'product', '429 Rate Limits': 'risk',
      'Managed Runtime': 'concept', 'Idempotency Keys': 'concept', 'Duplicate Side Effects': 'risk', 'Token Spend': 'metric',
      'Human-in-the-loop': 'concept',
    },
    briefTitle: 'Why AI agents need durable execution',
  },
  {
    id: 'solid-state',
    title: 'Solid-state batteries race',
    angles: ['chemistry & electrolytes', 'automaker partnerships', 'manufacturing readiness'],
    facts: [
      'QuantumScape|DEVELOPS|Solid-State Battery', 'Toyota|DEVELOPS|Solid-State Battery', 'Solid Power|DEVELOPS|Solid-State Battery',
      'Samsung SDI|DEVELOPS|Solid-State Battery', 'QuantumScape|PARTNERS_WITH|Volkswagen', 'Solid Power|PARTNERS_WITH|BMW',
      'Solid Power|PARTNERS_WITH|Ford', 'Toyota|USES|Sulfide Electrolyte', 'Samsung SDI|USES|Sulfide Electrolyte',
      'QuantumScape|USES|Oxide Separator', 'Solid-State Battery|RISKS|Dendrite Formation', 'Solid-State Battery|TARGETS|Mass Production 2027',
      'Toyota|TARGETS|Mass Production 2027', 'Sulfide Electrolyte|REQUIRES|Dry Room Manufacturing', 'Solid-State Battery|IMPROVES|Energy Density',
    ],
    kinds: {
      QuantumScape: 'company', Toyota: 'company', 'Solid Power': 'company', 'Samsung SDI': 'company', Volkswagen: 'company', BMW: 'company',
      Ford: 'company', 'Solid-State Battery': 'concept', 'Sulfide Electrolyte': 'material', 'Oxide Separator': 'material',
      'Dendrite Formation': 'risk', 'Mass Production 2027': 'milestone', 'Dry Room Manufacturing': 'concept', 'Energy Density': 'metric',
    },
    briefTitle: 'Who wins the solid-state battery race',
  },
  {
    id: 'rare-earths',
    title: 'Rare-earth magnet supply risk',
    angles: ['mining & refining', 'export controls', 'substitution & recycling'],
    facts: [
      'China|REFINES|Neodymium', 'NdFeB Magnets|CONTAIN|Neodymium', 'EV Motors|USE|NdFeB Magnets', 'Wind Turbines|USE|NdFeB Magnets',
      'China|IMPOSES|Export Controls', 'Export Controls|THREATEN|NdFeB Magnets', 'MP Materials|MINES|Neodymium', 'Lynas|MINES|Neodymium',
      'MP Materials|LOCATED_IN|USA', 'Lynas|LOCATED_IN|Australia', 'Recycling|RECOVERS|Neodymium', 'Ferrite Magnets|SUBSTITUTE|NdFeB Magnets',
      'Supply Risk|AFFECTS|EV Motors', 'Export Controls|DRIVES|Supply Risk', 'USA|FUNDS|MP Materials',
    ],
    kinds: {
      China: 'country', USA: 'country', Australia: 'country', Neodymium: 'material', 'NdFeB Magnets': 'product', 'EV Motors': 'product',
      'Wind Turbines': 'product', 'Export Controls': 'policy', 'MP Materials': 'company', Lynas: 'company', Recycling: 'concept',
      'Ferrite Magnets': 'product', 'Supply Risk': 'risk',
    },
    briefTitle: 'Rare-earth magnets: the hidden chokepoint',
  },
]

const TEMPLATES: Template[] = [
  {
    id: 'durable-agents', emoji: '🛰️', title: 'Durable agents landscape',
    mission: 'Research the landscape of durable execution engines for AI agents (Dapr Workflow on Diagrid Catalyst, Temporal, Restate, Inngest) and write a one-page CTO brief recommending what to adopt and why.',
  },
  {
    id: 'solid-state', emoji: '🔋', title: 'Solid-state battery race',
    mission: 'Who is closest to mass-producing solid-state EV batteries? Map the players, chemistries and automaker partnerships, then brief an investment committee.',
  },
  {
    id: 'rare-earths', emoji: '🧲', title: 'Rare-earth supply risk',
    mission: 'Assess supply-chain risk for rare-earth (NdFeB) magnets used in EV motors and wind turbines, including export controls and alternatives. Brief the COO.',
  },
]

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const rid = () => Math.random().toString(16).slice(2, 10)
const newPid = () => Math.floor(rand(21000, 64000))

interface Act {
  step: string
  remaining: number
  total: number
  failAt: number | null
  failMsg: string
  retryWait: number
  factsEmitted: number
  dupDone: boolean
  resumed: boolean
}

interface MRun {
  run: Run
  steps: StepState[]
  facts: Fact[]
  side: SideEffect[]
  active: Map<string, Act>
  bank: Bank
  llm_calls: number
  kills: number
  restarts: number
  wasted_cost: number
  wasted_tokens: number
  wasted_secs: number
  approval: { approved: boolean; note?: string } | null
  history_events: number
  last_query: GraphQuery | null
  retries: number
  killAt: number | null
  recovery: number | null
  pendingResume: boolean
  retried: Set<string>
  redone: Set<string>
  focus: string
  data_spend: number
}

function bankFor(template: string | undefined, mission: string): Bank {
  const byId = BANKS.find((b) => b.id === template)
  if (byId) return byId
  const m = mission.toLowerCase()
  if (/batter|solid|lithium|ev /.test(m)) return BANKS[1]
  if (/rare|magnet|neodym|supply/.test(m)) return BANKS[2]
  return BANKS[0]
}

function parseFact(f: string, step: string): Fact {
  const [s, p, o] = f.split('|')
  return { s, p, o, step }
}

class MockEngine {
  clock = Date.now() / 1000
  silent = false
  virtual = false
  eid = 0
  listeners = new Set<(e: PEvent) => void>()
  runs = new Map<string, MRun>()
  order: string[] = []
  queue: { at: number; fn: () => void }[] = []
  workers: Record<Lane, Worker & { lastPid: number }>
  faults = {
    rate_limit: { durable: 0, ghost: 0 },
    poison: { durable: 0, ghost: 0 },
    slow: { durable: 0, ghost: 0 },
  }

  constructor() {
    const mk = (): Worker & { lastPid: number } => {
      const pid = newPid()
      return { pid, lastPid: pid, alive: true, ready: true, started_at: this.clock - rand(400, 900), restarts: 0, kills: 0 }
    }
    this.workers = { durable: mk(), ghost: mk() }
  }

  emit(type: string, run_id: string | null, lane: Lane | null, data: Record<string, unknown> = {}) {
    if (this.silent) return
    const e: PEvent = { id: ++this.eid, ts: this.clock, run_id, lane, type, data }
    this.listeners.forEach((l) => l(e))
  }

  later(secs: number, fn: () => void) {
    this.queue.push({ at: this.clock + secs, fn })
  }

  advance(dt: number) {
    this.clock += dt
    this.flushQueue()
    for (const r of this.runs.values()) this.progress(r, dt)
  }

  flushQueue() {
    for (;;) {
      this.queue.sort((a, b) => a.at - b.at)
      const q = this.queue[0]
      if (!q || q.at > this.clock) break
      this.queue.shift()
      q.fn()
    }
  }

  start() {
    let last = performance.now()
    setInterval(() => {
      const now = performance.now()
      const dt = Math.min(1, (now - last) / 1000)
      last = now
      this.advance(dt)
      this.clock = Math.max(this.clock, Date.now() / 1000)
    }, 150)
    setInterval(() => this.emit('heartbeat', null, null, { t: this.clock }), 10000)
  }

  // ---------------------------------------------------------------- runs
  launch(body: LaunchBody) {
    const mission = body.mission?.trim() || TEMPLATES[0].mission
    const bank = bankFor(body.template, mission)
    const dId = `run-${rid()}`
    const gId = body.ghost === false ? null : `ghost-${rid()}`
    const requireApproval = body.require_approval !== false
    const mk = (id: string, lane: Lane, twin: string | null): MRun => ({
      run: {
        id, lane, twin_id: twin, mission, template: body.template ?? 'custom', status: 'running', created_at: this.clock,
        finished_at: null, result: null, require_approval: requireApproval,
      },
      steps: STEP_DEFS.map((d) => ({
        run_id: id, lane, step: d.step, idx: d.idx, label: d.label, agent: d.agent, status: 'pending', attempts: 0, pids: [],
        started_at: null, ended_at: null, tokens: 0, cost: 0, reused: false, output_preview: null,
      })),
      facts: [], side: [], active: new Map(), bank, llm_calls: 0, kills: 0, restarts: 0, wasted_cost: 0, wasted_tokens: 0,
      wasted_secs: 0, approval: null, history_events: 1, last_query: null, retries: 0, killAt: null, recovery: null,
      pendingResume: false, retried: new Set(), redone: new Set(), focus: '', data_spend: 0,
    })
    const d = mk(dId, 'durable', gId)
    this.runs.set(dId, d)
    if (gId) this.runs.set(gId, mk(gId, 'ghost', dId))
    this.order.unshift(dId)
    if (gId) this.order.unshift(gId)
    this.emit('run_started', dId, 'durable', { mission, template: d.run.template, require_approval: requireApproval, twin_id: gId })
    if (gId) this.emit('run_started', gId, 'ghost', { mission, template: d.run.template, twin_id: dId })
    return { durable_run_id: dId, ghost_run_id: gId }
  }

  st(r: MRun, step: string) {
    return r.steps[STEP_BY_ID[step].idx - 1]
  }

  progress(r: MRun, dt: number) {
    if (r.run.status !== 'running' && r.run.status !== 'waiting_approval') return
    const lane = r.run.lane
    const w = this.workers[lane]
    if (!w.alive || !w.ready) return
    const ap = this.st(r, 'approval')
    if (ap.status === 'waiting' && r.approval) this.finishApproval(r)
    if (r.run.status !== 'running' && r.run.status !== 'waiting_approval') return
    for (const def of STEP_DEFS) {
      const s = this.st(r, def.step)
      if ((s.status === 'pending' || s.status === 'killed') && !r.active.has(def.step)) {
        const ok = def.deps.every((dep) => {
          const x = this.st(r, dep).status
          return x === 'done' || x === 'skipped'
        })
        if (ok) this.startStep(r, s)
      }
    }
    for (const [k, a] of [...r.active]) {
      const s = this.st(r, k)
      if (a.retryWait > 0) {
        a.retryWait -= dt
        if (a.retryWait <= 0) {
          s.status = 'running'
          s.attempts++
          this.pushPid(s, w.pid!)
          a.remaining = a.total
          if (STEP_BY_ID[k].llm) r.llm_calls++
          this.armFaults(r, a, k)
          r.history_events += 2
          this.emit('step_started', r.run.id, lane, { step: k, label: s.label, agent: s.agent, attempt: s.attempts, pid: w.pid, retry: true })
        }
        continue
      }
      a.remaining -= dt
      const frac = Math.min(1, 1 - a.remaining / a.total)
      if (k === 'analyze') {
        const pool = r.bank.facts.slice(6)
        const want = Math.min(pool.length, Math.floor(frac * pool.length * 1.15))
        while (a.factsEmitted < want) {
          this.addFact(r, parseFact(pool[a.factsEmitted], 'analyze'))
          a.factsEmitted++
        }
      }
      if (k === 'publish' && lane === 'ghost' && !a.dupDone && frac > 0.55) {
        a.dupDone = true
        this.emit('step_retry', r.run.id, lane, { step: k, label: s.label, agent: s.agent, attempt: s.attempts, error: 'HTTP timeout from Slack API: naive retry re-POSTs', pid: w.pid })
        this.sideEffect(r)
      }
      if (a.failAt !== null && frac >= a.failAt) {
        this.failAttempt(r, s, a)
        continue
      }
      if (a.remaining <= 0) this.completeStep(r, s)
    }
  }

  pushPid(s: StepState, pid: number) {
    if (s.pids[s.pids.length - 1] !== pid) s.pids.push(pid)
  }

  armFaults(r: MRun, a: Act, step: string) {
    const lane = r.run.lane
    a.failAt = null
    if (STEP_BY_ID[step].llm && this.faults.rate_limit[lane] > 0) {
      this.faults.rate_limit[lane]--
      a.failAt = 0.18
      a.failMsg = '429 Too Many Requests: LLM provider rate limit'
    } else if (this.faults.poison[lane] > 0) {
      this.faults.poison[lane]--
      a.failAt = 0.45
      a.failMsg = 'PoisonStepError: tool returned a malformed payload'
    }
  }

  startStep(r: MRun, s: StepState) {
    const lane = r.run.lane
    const w = this.workers[lane]
    const def = STEP_BY_ID[s.step]
    const resumed = r.pendingResume
    if (resumed) {
      r.pendingResume = false
      if (r.killAt !== null && r.recovery === null) r.recovery = Math.max(0.1, this.clock - r.killAt)
    }
    if (s.status === 'killed') r.redone.add(s.step)
    if (s.step === 'approval') {
      if (!r.run.require_approval) {
        s.status = 'skipped'
        s.started_at = s.ended_at = this.clock
        s.output_preview = 'Approval gate disabled for this mission'
        this.emit('step_done', r.run.id, lane, { step: s.step, label: s.label, agent: s.agent, skipped: true })
        return
      }
      s.status = 'waiting'
      s.attempts++
      this.pushPid(s, w.pid!)
      s.started_at = this.clock
      r.run.status = 'waiting_approval'
      r.history_events += 2
      s.output_preview = 'Waiting durably for a human decision (wait_for_external_event)'
      const twinApproval = r.run.twin_id ? this.runs.get(r.run.twin_id)?.approval : null
      if (lane === 'ghost' && twinApproval) {
        r.approval = twinApproval
        return
      }
      if (lane === 'durable') {
        this.emit('approval_requested', r.run.id, lane, {
          step: 'approval', draft_preview: this.st(r, 'revise').output_preview ?? this.st(r, 'draft').output_preview,
        })
      }
      return
    }
    s.status = 'running'
    s.attempts++
    this.pushPid(s, w.pid!)
    s.started_at = this.clock
    s.ended_at = null
    let total = BASE_SECS[s.step] * rand(0.85, 1.15)
    if (this.faults.slow[lane] > 0) {
      this.faults.slow[lane]--
      total += 6
      this.emit('chaos', r.run.id, lane, { kind: 'slow', message: `Slow tool: +6s latency injected into ${s.label}` })
    }
    const a: Act = { step: s.step, remaining: total, total, failAt: null, failMsg: '', retryWait: 0, factsEmitted: 0, dupDone: false, resumed }
    if (def.llm) r.llm_calls++
    this.armFaults(r, a, s.step)
    r.active.set(s.step, a)
    r.history_events += 2
    this.emit('step_started', r.run.id, lane, { step: s.step, label: s.label, agent: s.agent, attempt: s.attempts, pid: w.pid, resumed })
    if (s.step === 'publish' && lane === 'ghost') this.sideEffect(r)
  }

  failAttempt(r: MRun, s: StepState, a: Act) {
    const lane = r.run.lane
    const frac = 1 - a.remaining / a.total
    const burned = Math.round(TOKENS[s.step] * frac * 0.5)
    s.tokens += burned
    s.cost += burned * PRICE
    r.retries++
    r.retried.add(s.step)
    s.status = 'retrying'
    a.retryWait = lane === 'durable' ? 1.6 : 1.2
    this.emit('step_retry', r.run.id, lane, {
      step: s.step, label: s.label, agent: s.agent, attempt: s.attempts, error: a.failMsg, backoff_secs: a.retryWait,
      pid: this.workers[lane].pid, policy: lane === 'durable' ? 'Diagrid retry policy (exponential backoff)' : 'naive inline retry',
    })
    a.failAt = null
  }

  addFact(r: MRun, f: Fact) {
    if (r.facts.some((x) => x.s === f.s && x.p === f.p && x.o === f.o)) return
    r.facts.push(f)
    if (r.run.lane === 'durable') this.emit('fact_added', r.run.id, 'durable', { ...f })
  }

  degree(r: MRun) {
    const deg = new Map<string, number>()
    for (const f of r.facts) {
      deg.set(f.s, (deg.get(f.s) ?? 0) + 1)
      deg.set(f.o, (deg.get(f.o) ?? 0) + 1)
    }
    return deg
  }

  completeStep(r: MRun, s: StepState) {
    const lane = r.run.lane
    const w = this.workers[lane]
    r.active.delete(s.step)
    s.status = 'done'
    s.ended_at = this.clock
    const tk = Math.round(TOKENS[s.step] * rand(0.9, 1.1))
    s.tokens += tk
    s.cost += tk * PRICE
    const b = r.bank
    if (s.step.startsWith('scout_')) {
      this.purchase(r, s.step)
      const i = Number(s.step.slice(-1)) - 1
      this.addFact(r, parseFact(b.facts[i * 2], s.step))
      this.addFact(r, parseFact(b.facts[i * 2 + 1], s.step))
    }
    if (s.step === 'analyze') for (const f of b.facts.slice(6)) this.addFact(r, parseFact(f, 'analyze'))
    if (s.step === 'graph_query') {
      const deg = [...this.degree(r).entries()].sort((x, y) => y[1] - x[1])
      const rows = deg.slice(0, 4).map(([entity, mentions]) => ({ entity, mentions }))
      r.focus = rows[0]?.entity ?? b.title
      r.last_query = {
        cypher: 'MATCH (e:Entity)-[r]-()\nWITH e, count(r) AS mentions\nRETURN e.name AS entity, mentions\nORDER BY mentions DESC\nLIMIT 4',
        rows,
        focus: r.focus,
      }
      if (lane === 'durable') this.emit('graph_query', r.run.id, lane, { ...r.last_query })
      const twin = r.run.twin_id ? this.runs.get(r.run.twin_id) : null
      if (twin && !twin.focus) twin.focus = r.focus
    }
    s.output_preview = this.preview(r, s.step)
    r.history_events += 3
    this.emit('step_done', r.run.id, lane, {
      step: s.step, label: s.label, agent: s.agent, attempt: s.attempts, tokens: tk, cost: tk * PRICE, pid: w.pid,
      output_preview: s.output_preview,
    })
    if (s.step === 'critique_1') {
      this.emit('critic_verdict', r.run.id, lane, {
        round: 1, approved: false, score: 5.8,
        feedback: `REJECTED. The draft buries the lede: it never says why ${r.focus || 'the focus entity'} matters to the reader, cites no numbers, and spends a paragraph on history. Lead with the recommendation, add two concrete data points from the graph, cut the history.`,
      })
    }
    if (s.step === 'critique_2') {
      this.emit('critic_verdict', r.run.id, lane, {
        round: 2, approved: true, score: 8.9,
        feedback: 'APPROVED. Recommendation is up top, every claim traces to a graph fact, and the next steps are actionable. Ship it.',
      })
    }
    if (s.step === 'publish' && lane === 'durable') this.sideEffect(r)
    if (r.steps.every((x) => x.status === 'done' || x.status === 'skipped')) this.finishRun(r)
  }

  purchase(r: MRun, step: string) {
    const lane = r.run.lane
    const kind = `dataset purchase (${step})`
    const amount = 0.5
    let se = r.side.find((x) => x.kind === kind)
    if (!se) {
      se = { idem_key: lane === 'durable' ? `buy:${r.run.id}:${step}` : `naive-${rid()}`, kind, count: 0, first_ts: this.clock, last_ts: this.clock, deduped: 0, amount, lane }
      r.side.push(se)
    }
    if (lane === 'durable' && se.count > 0) {
      se.deduped = (se.deduped ?? 0) + 1
      this.emit('purchase', r.run.id, lane, { step, amount, idem_key: se.idem_key, duplicate: false, deduplicated: true, times: se.count })
      return
    }
    se.count++
    se.last_ts = this.clock
    r.data_spend += amount
    if (se.count > 1) r.wasted_cost += amount
    this.emit('purchase', r.run.id, lane, { step, amount, idem_key: se.idem_key, duplicate: se.count > 1, times: se.count })
  }

  sideEffect(r: MRun) {
    const lane = r.run.lane
    let se = r.side.find((x) => x.kind === 'publish brief')
    if (!se) {
      se = { idem_key: lane === 'durable' ? `publish:${r.run.id}` : `naive-${rid()}`, kind: 'publish brief', count: 0, first_ts: this.clock, last_ts: this.clock, deduped: 0, amount: 0, lane }
      r.side.push(se)
    }
    if (lane === 'durable') {
      if (se.count === 0) {
        se.count = 1
        se.last_ts = this.clock
        this.emit('published', r.run.id, lane, { idem_key: se.idem_key, count: 1, channel: '#research-briefs' })
      } else {
        se.deduped = (se.deduped ?? 0) + 1
        this.emit('published', r.run.id, lane, { idem_key: se.idem_key, count: se.count, deduplicated: true, channel: '#research-briefs' })
      }
      return
    }
    se.count++
    se.last_ts = this.clock
    if (se.count === 1) this.emit('published', r.run.id, lane, { idem_key: null, count: 1, channel: '#research-briefs' })
    else this.emit('duplicate_publish', r.run.id, lane, { count: se.count, channel: '#research-briefs', message: `Ghost published the brief ${se.count}x` })
  }

  finishApproval(r: MRun) {
    const s = this.st(r, 'approval')
    const appr = r.approval!
    s.ended_at = this.clock
    r.history_events += 2
    if (appr.approved) {
      s.status = 'done'
      s.output_preview = `Approved by human${appr.note ? `: “${appr.note}”` : ''}`
      r.run.status = 'running'
      this.emit('approval_received', r.run.id, r.run.lane, { approved: true, note: appr.note ?? null })
      this.emit('step_done', r.run.id, r.run.lane, { step: 'approval', label: s.label, agent: s.agent, attempt: s.attempts })
    } else {
      s.status = 'failed'
      s.output_preview = `Rejected by human${appr.note ? `: “${appr.note}”` : ''}`
      const p = this.st(r, 'publish')
      p.status = 'skipped'
      r.run.status = 'failed'
      r.run.finished_at = this.clock
      r.run.result = { title: `${r.bank.briefTitle} (withheld)`, brief_md: `# Brief withheld\n\nThe human reviewer rejected this brief${appr.note ? `: _${appr.note}_` : '.'}\n\nNothing was published.` }
      this.emit('approval_received', r.run.id, r.run.lane, { approved: false, note: appr.note ?? null })
      this.emit('run_completed', r.run.id, r.run.lane, { status: 'failed' })
    }
  }

  finishRun(r: MRun) {
    r.run.status = 'completed'
    r.run.finished_at = this.clock
    r.run.result = { title: r.bank.briefTitle, brief_md: this.brief(r) }
    r.history_events += 2
    this.emit('run_completed', r.run.id, r.run.lane, { status: 'completed', ...this.metrics(r) })
  }

  // ---------------------------------------------------------------- chaos
  chaos(kind: ChaosKind, target: ChaosTarget = 'both') {
    const lanes: Lane[] = target === 'both' ? ['durable', 'ghost'] : [target]
    const label = { kill: 'SIGKILL', rate_limit: '429 storm', poison: 'Poison step', slow: 'Slow tool', partition: 'Network partition' }[kind]
    this.emit('chaos', null, null, { kind, target, message: `Chaos injected: ${label} → ${target}` })
    if (kind === 'kill' || kind === 'partition') {
      const down = kind === 'partition' ? 12 : AUTO_RESURRECT
      const pids = lanes.map((l) => this.workers[l].pid ?? this.workers[l].lastPid)
      for (const l of lanes) this.kill(l, down)
      return { ok: true, message: kind === 'kill' ? `SIGKILL sent to PID ${pids.join(' + ')}; supervisor resurrects in ${down}s` : `Network partition: workers down for ${down}s` }
    }
    for (const l of lanes) {
      if (kind === 'rate_limit') this.faults.rate_limit[l] += 2
      if (kind === 'poison') this.faults.poison[l] += 1
      if (kind === 'slow') this.faults.slow[l] += 1
    }
    const msg = {
      rate_limit: 'Next 2 LLM calls will fail with 429; Diagrid retry policy will absorb them',
      poison: 'Next activity will crash once; the workflow retries it',
      slow: 'Next activity gets +6s of tool latency',
    }[kind]
    return { ok: true, message: msg }
  }

  kill(lane: Lane, downSecs: number) {
    const w = this.workers[lane]
    if (!w.alive) return
    const pid = w.pid!
    w.lastPid = pid
    w.alive = false
    w.ready = false
    w.pid = null
    w.kills++
    this.emit('worker_killed', null, lane, { pid, signal: 'SIGKILL', lane, resurrect_in: downSecs })
    for (const r of this.runs.values()) {
      if (r.run.lane !== lane || (r.run.status !== 'running' && r.run.status !== 'waiting_approval')) continue
      r.kills++
      r.killAt = this.clock
      r.recovery = null
      for (const [k, a] of r.active) {
        const s = this.st(r, k)
        const frac = Math.max(0, Math.min(1, 1 - a.remaining / a.total))
        const burned = Math.round(TOKENS[k] * frac)
        s.tokens += burned
        s.cost += burned * PRICE
        r.wasted_tokens += burned
        r.wasted_cost += burned * PRICE
        r.wasted_secs += a.total - a.remaining
        s.status = 'killed'
        s.ended_at = this.clock
      }
      r.active.clear()
      if (lane === 'ghost') {
        const ap = this.st(r, 'approval')
        if (ap.status === 'waiting') ap.status = 'killed'
      }
    }
    this.later(downSecs, () => this.resurrect(lane))
  }

  resurrect(lane: Lane) {
    const w = this.workers[lane]
    const pid = newPid()
    w.pid = pid
    w.lastPid = pid
    w.alive = true
    w.ready = false
    w.started_at = this.clock
    w.restarts++
    this.emit('worker_started', null, lane, { pid, lane })
    this.later(0.7, () => {
      w.ready = true
      this.emit('worker_ready', null, lane, { pid, lane })
      for (const r of this.runs.values()) {
        if (r.run.lane !== lane || (r.run.status !== 'running' && r.run.status !== 'waiting_approval')) continue
        if (r.killAt === null) continue
        r.restarts++
        if (lane === 'durable') {
          for (const s of r.steps) if (s.status === 'done') s.reused = true
          r.pendingResume = true
          r.recovery = Math.round((this.clock - r.killAt + 0.3) * 10) / 10
        } else {
          this.restartGhost(r)
        }
      }
    })
  }

  restartGhost(r: MRun) {
    let lostCost = 0
    let lostTokens = 0
    let lost = 0
    for (const s of r.steps) {
      if (s.status === 'done') {
        lost++
        lostCost += s.cost / Math.max(1, s.attempts)
        lostTokens += s.tokens / Math.max(1, s.attempts)
        r.wasted_secs += (s.ended_at ?? this.clock) - (s.started_at ?? this.clock)
      }
      if (s.status !== 'pending') r.redone.add(s.step)
      s.status = 'pending'
      s.started_at = null
      s.ended_at = null
      s.reused = false
      s.output_preview = null
    }
    r.wasted_cost += lostCost
    r.wasted_tokens += Math.round(lostTokens)
    r.run.status = 'running'
    this.emit('ghost_restarted_from_zero', r.run.id, 'ghost', {
      steps_lost: lost, wasted_cost: r.wasted_cost, wasted_tokens: r.wasted_tokens, pid: this.workers.ghost.pid,
      message: `Ghost lost ${lost} completed steps and restarts from step 1`,
    })
  }

  approve(id: string, approved: boolean, note?: string) {
    const r = this.runs.get(id)
    if (!r) throw new Error(`unknown run ${id}`)
    if (this.st(r, 'approval').status !== 'waiting' && r.run.status !== 'waiting_approval') {
      throw new Error('run is not waiting for approval')
    }
    r.approval = { approved, note }
    const twin = r.run.twin_id ? this.runs.get(r.run.twin_id) : null
    if (twin && !twin.approval) twin.approval = { approved, note }
    if (!this.workers[r.run.lane].alive) {
      this.emit('chaos', r.run.id, r.run.lane, { kind: 'info', message: 'Approval event persisted by Diagrid while the worker is down; it will be delivered on resume' })
    }
    return { ok: true }
  }

  // ---------------------------------------------------------------- reads
  metrics(r: MRun): RunMetrics {
    const done = r.steps.filter((s) => s.status === 'done' || s.status === 'skipped').length
    const llm = r.steps.reduce((a, s) => a + s.cost, 0)
    return {
      tokens: r.steps.reduce((a, s) => a + s.tokens, 0),
      cost: llm + r.data_spend,
      llm_cost: llm,
      data_spend: r.data_spend,
      wall_secs: (r.run.finished_at ?? this.clock) - r.run.created_at,
      kills: r.kills,
      restarts: r.restarts,
      steps_done: done,
      steps_total: 12,
      llm_calls: r.llm_calls,
    }
  }

  detail(id: string): RunDetail {
    const r = this.runs.get(id)
    if (!r) throw new Error(`404: run ${id} not found`)
    const reused = r.steps.filter((s) => s.reused).map((s) => s.step)
    const retried = [...r.retried]
    const redone = [...r.redone]
    const fresh = r.steps
      .filter((s) => s.status === 'done' && !s.reused && !r.retried.has(s.step) && !r.redone.has(s.step))
      .map((s) => s.step)
    const rs = r.run.status
    return {
      run: r.run,
      steps: r.steps,
      metrics: this.metrics(r),
      facts: r.facts,
      side_effects: r.side,
      diff: { reused, fresh, retried, redone },
      catalyst: r.run.lane === 'durable'
        ? {
            instance_id: r.run.id,
            runtime_status: !this.workers.durable.alive && (rs === 'running' || rs === 'waiting_approval')
              ? 'RUNNING (worker down)'
              : rs === 'completed' ? 'COMPLETED' : rs === 'failed' ? 'FAILED' : rs === 'waiting_approval' ? 'RUNNING (waiting event)' : 'RUNNING',
            history_events: r.history_events,
          }
        : null,
    }
  }

  race(id: string): Race {
    const d = this.runs.get(id)
    if (!d) throw new Error(`404: run ${id} not found`)
    const g = d.run.twin_id ? this.runs.get(d.run.twin_id) ?? null : null
    const dm = this.metrics(d)
    const gm = g ? this.metrics(g) : null
    const cost = g ? Math.max(0, g.wasted_cost - d.wasted_cost) : 0
    return {
      durable: { run: d.run, metrics: dm, steps: d.steps },
      ghost: g && gm ? { run: g.run, metrics: gm, steps: g.steps } : null,
      saved: {
        cost,
        tokens: g ? Math.max(0, g.wasted_tokens - d.wasted_tokens) : 0,
        secs: g ? Math.max(0, g.wasted_secs - d.wasted_secs) : 0,
        llm_calls: g && gm ? Math.max(0, gm.llm_calls - dm.llm_calls) : 0,
      },
      projected: { runs_per_day: 10000, annual_cost_saved: cost * 10000 * 365 },
    }
  }

  graph(id: string): GraphData {
    const r = this.runs.get(id)
    if (!r) throw new Error(`404: run ${id} not found`)
    const deg = this.degree(r)
    return {
      nodes: [...deg.entries()].map(([n, dgr]) => ({ id: n, label: n, kind: r.bank.kinds[n] ?? 'entity', degree: dgr })),
      edges: r.facts.map((f) => ({ source: f.s, target: f.o, label: f.p, step: f.step })),
      last_query: r.last_query,
    }
  }

  scorecard(id: string): Scorecard {
    const r = this.runs.get(id)
    if (!r) throw new Error(`404: run ${id} not found`)
    const race = this.race(id)
    const g = r.run.twin_id ? this.runs.get(r.run.twin_id) : null
    const reused = r.steps.filter((s) => s.reused).length
    const dup = (g?.side ?? []).reduce((a, x) => a + Math.max(0, x.count - 1), 0)
    const grade: Scorecard['grade'] = r.kills > 0 && reused > 0 && (r.recovery ?? 99) < 15 ? 'S' : r.kills > 0 || r.retries > 0 ? 'A' : r.run.status === 'completed' ? 'B' : 'C'
    return {
      recovery_secs: r.recovery,
      steps_reused: reused,
      steps_redone: r.redone.size,
      retries: r.retries,
      kills: r.kills,
      cost_saved: race.saved.cost,
      tokens_saved: race.saved.tokens,
      duplicate_side_effects_prevented: dup,
      grade,
    }
  }

  status(): Status {
    const strip = (w: Worker & { lastPid: number }): Worker => ({
      pid: w.pid, alive: w.alive, ready: w.ready, started_at: w.started_at, restarts: w.restarts, kills: w.kills,
    })
    return {
      catalyst: { connected: true, project: 'phoenix-hackday', app_id: 'phoenix-agents', grpc: 'grpc-prj.api.cloud.diagrid.io:443' },
      workers: { durable: strip(this.workers.durable), ghost: strip(this.workers.ghost) },
      auto_resurrect_secs: AUTO_RESURRECT,
      model: 'claude-sonnet-4-5 (mock)',
    }
  }

  // ---------------------------------------------------------------- text
  preview(r: MRun, step: string): string {
    const b = r.bank
    switch (step) {
      case 'plan':
        return `3 research angles: (1) ${b.angles[0]}, (2) ${b.angles[1]}, (3) ${b.angles[2]}`
      case 'scout_1':
      case 'scout_2':
      case 'scout_3': {
        const i = Number(step.slice(-1)) - 1
        return `Angle ${i + 1} (${b.angles[i]}): ${Math.floor(rand(5, 11))} sources skimmed, 2 key facts captured`
      }
      case 'analyze':
        return `Wrote ${r.facts.length} entity/relationship facts into the Relate graph`
      case 'graph_query':
        return `Focus entity → ${r.focus} (${r.last_query?.rows[0]?.mentions ?? '?'} relationships)`
      case 'draft':
        return `Draft v1: “${b.briefTitle}”. A short history of the space, then a survey of the players, then (finally) a recommendation about ${r.focus}…`
      case 'critique_1':
        return 'REJECTED (5.8/10): buries the lede, no numbers, too much history'
      case 'revise':
        return `Draft v2: leads with the recommendation on ${r.focus}, adds 2 graph-backed data points, cuts the history section.`
      case 'critique_2':
        return 'APPROVED (8.9/10): clear, evidence-backed, actionable'
      case 'publish':
        return r.run.lane === 'durable'
          ? `Posted to #research-briefs exactly once (idempotency key publish:${r.run.id})`
          : 'Posted to #research-briefs (no idempotency key)'
      default:
        return ''
    }
  }

  brief(r: MRun): string {
    const b = r.bank
    const facts = r.facts.filter((f) => f.s === r.focus || f.o === r.focus).slice(0, 5)
    const others = r.facts.filter((f) => !facts.includes(f)).slice(0, 4)
    const line = (f: Fact) => `- **${f.s}** ${f.p.toLowerCase().replace(/_/g, ' ')} **${f.o}** _(via ${f.step})_`
    return [
      `# ${b.briefTitle}`,
      '',
      `> **Recommendation:** make **${r.focus}** the center of the decision. It is the most connected entity in the knowledge graph (${facts.length}+ relationships), so every other choice hangs off it.`,
      '',
      `**Mission:** ${r.run.mission}`,
      '',
      `## What the graph says about ${r.focus}`,
      ...facts.map(line),
      '',
      '## Supporting evidence',
      ...others.map(line),
      '',
      '## Next steps',
      `1. Run a two-week spike centered on **${r.focus}**.`,
      `2. Track cost per completed run, not per call: lost work is the hidden line item.`,
      `3. Re-run this brief monthly; the workflow is durable, so it is cheap to repeat.`,
      '',
      '---',
      `_Planned by Planner · researched by 3 parallel Scouts · ${r.facts.length} facts extracted by Analyst · focus chosen by a Cypher query · critiqued twice · signed off by a human · published exactly once._`,
    ].join('\n')
  }

  // ---------------------------------------------------------------- seed history
  seed() {
    const now = Date.now() / 1000
    this.silent = true
    const runOne = (tpl: Template, startOffset: number, killAt: string | null, approval: boolean) => {
      this.clock = now - startOffset
      const ids = this.launch({ mission: tpl.mission, template: tpl.id, require_approval: approval, ghost: true })
      const d = this.runs.get(ids.durable_run_id)!
      let killed = false
      for (let i = 0; i < 4000; i++) {
        this.advance(0.25)
        if (killAt && !killed && this.st(d, killAt).status === 'running') {
          killed = true
          this.chaos('kill', 'both')
        }
        if (d.run.status === 'waiting_approval' && !d.approval && this.workers.durable.alive) this.approve(d.run.id, true, 'LGTM, ship it')
        const g = ids.ghost_run_id ? this.runs.get(ids.ghost_run_id)! : null
        if (d.run.status === 'completed' && (!g || g.run.status === 'completed' || g.run.status === 'failed')) break
      }
    }
    runOne(TEMPLATES[2], 3600 * 3, null, false)
    runOne(TEMPLATES[0], 1500, 'draft', true)
    this.queue = []
    for (const l of ['durable', 'ghost'] as Lane[]) {
      const w = this.workers[l]
      if (!w.alive) {
        w.pid = newPid()
        w.alive = true
      }
      w.ready = true
      w.started_at = now - rand(300, 600)
      w.restarts = 0
      w.kills = 0
    }
    this.clock = now
    this.silent = false
  }
}

export function createMockApi(): Api {
  const eng = new MockEngine()
  eng.seed()
  eng.start()
  const later = <T,>(fn: () => T, ms = 40): Promise<T> =>
    new Promise((resolve, reject) =>
      setTimeout(() => {
        try {
          resolve(structuredClone(fn()))
        } catch (e) {
          reject(e)
        }
      }, ms),
    )
  return {
    mode: 'mock',
    status: () => later(() => eng.status()),
    templates: () => later(() => TEMPLATES),
    launch: (body) => later(() => eng.launch(body), 120),
    runs: () => later(() => eng.order.map((id) => eng.runs.get(id)!.run)),
    run: (id) => later(() => eng.detail(id)),
    race: (id) => later(() => eng.race(id)),
    graph: (id) => later(() => eng.graph(id)),
    scorecard: (id) => later(() => eng.scorecard(id)),
    chaos: (kind, target) => later(() => eng.chaos(kind, target), 80),
    approve: (id, approved, note) => later(() => eng.approve(id, approved, note), 80),
    subscribe(onEvent, onConn) {
      eng.listeners.add(onEvent)
      setTimeout(() => onConn(true), 50)
      return () => {
        eng.listeners.delete(onEvent)
      }
    },
  }
}
