// Types mirroring product/CONTRACT.md
export type Lane = 'durable' | 'ghost'
export type StepStatus = 'pending' | 'running' | 'done' | 'retrying' | 'failed' | 'killed' | 'waiting' | 'skipped'
export type RunStatus = 'queued' | 'running' | 'waiting_approval' | 'completed' | 'failed'

export interface StepState {
  run_id: string
  lane: Lane
  step: string
  idx: number
  label: string
  agent: string
  status: StepStatus
  attempts: number
  pids: number[]
  started_at: number | null
  ended_at: number | null
  tokens: number
  cost: number
  reused: boolean
  output_preview: string | null
}

export interface RunMetrics {
  tokens: number
  cost: number
  wall_secs: number
  kills: number
  restarts: number
  steps_done: number
  steps_total: number
  llm_calls: number
  llm_cost?: number
  data_spend?: number
}

export interface Run {
  id: string
  lane: Lane
  twin_id: string | null
  mission: string
  template: string
  status: RunStatus
  created_at: number
  finished_at: number | null
  result: { title: string; brief_md: string } | null
  require_approval: boolean
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Any = any

export interface PEvent {
  id: number
  ts: number
  run_id: string | null
  lane: Lane | null
  type: string
  data: Any
}

export interface Worker {
  pid: number | null
  alive: boolean
  ready: boolean
  started_at: number | null
  restarts: number
  kills: number
  resurrect_at?: number | null
}

export interface Status {
  catalyst: { connected: boolean; project: string; app_id: string; grpc: string; error?: string }
  workers: { durable: Worker; ghost: Worker }
  auto_resurrect_secs: number
  model: string
}

export interface Template {
  id: string
  title: string
  mission: string
  emoji: string
}

export interface Fact {
  s: string
  p: string
  o: string
  step: string
}

export interface SideEffect {
  idem_key: string
  kind: string
  count: number
  first_ts: number
  last_ts: number
  deduped?: number
  amount?: number
  lane?: Lane
}

export interface RunDiff {
  reused: string[]
  fresh: string[]
  retried: string[]
  redone: string[]
}

export interface CatalystInfo {
  instance_id: string
  runtime_status: string
  history_events: number
}

export interface RunDetail {
  run: Run
  steps: StepState[]
  metrics: RunMetrics
  facts: Fact[]
  side_effects: SideEffect[]
  diff: RunDiff
  catalyst: CatalystInfo | null
}

export interface LaneRace {
  run: Run
  metrics: RunMetrics
  steps: StepState[]
}

export interface Race {
  durable: LaneRace
  ghost: LaneRace | null
  saved: { cost: number; tokens: number; secs: number; llm_calls: number }
  projected: { runs_per_day: number; annual_cost_saved: number }
}

export interface GraphNode {
  id: string
  label: string
  kind: string
  degree: number
}

export interface GraphEdge {
  source: string
  target: string
  label: string
  step: string
}

export interface GraphQuery {
  cypher: string
  rows: Any[]
  focus: string
}

export interface GraphData {
  nodes: GraphNode[]
  edges: GraphEdge[]
  last_query: GraphQuery | null
}

export interface Scorecard {
  recovery_secs: number | null
  steps_reused: number
  steps_redone: number
  retries: number
  kills: number
  cost_saved: number
  tokens_saved: number
  duplicate_side_effects_prevented: number
  grade: 'S' | 'A' | 'B' | 'C'
}

export type ChaosKind = 'kill' | 'rate_limit' | 'poison' | 'slow' | 'partition'
export type ChaosTarget = 'both' | 'durable' | 'ghost'

export interface LaunchBody {
  mission: string
  template?: string
  require_approval?: boolean
  ghost?: boolean
}
