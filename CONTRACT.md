# PHOENIX: Backend ↔ Frontend contract

The backend is FastAPI on `http://localhost:8000`. The Vite dev server proxies `/api` to it. All JSON. Timestamps are epoch seconds (float).

## The mission: a fixed 12-star constellation
A run always has these 12 steps, in order. They are the stars, and `step` is the key.

| # | step | label | agent | notes |
|---|---|---|---|---|
| 1 | `plan` | Plan the mission | Planner | splits the mission into 3 research angles |
| 2 | `scout_1` | Scout angle 1 | Scout | parallel fan-out (Diagrid `when_all`) |
| 3 | `scout_2` | Scout angle 2 | Scout | parallel |
| 4 | `scout_3` | Scout angle 3 | Scout | parallel |
| 5 | `analyze` | Extract knowledge | Analyst | writes entity/relationship facts into the Relate graph |
| 6 | `graph_query` | Query the graph (Cypher) | Cartographer | a Cypher query picks the focus entity that drives the draft |
| 7 | `draft` | Write the draft | Writer | round 1 |
| 8 | `critique_1` | Critique round 1 | Critic | strict reviewer: usually REJECTS with feedback |
| 9 | `revise` | Revise the draft | Writer | round 2 uses the Critic's feedback |
| 10 | `critique_2` | Critique round 2 | Critic | approves (or a final forced approve) |
| 11 | `approval` | Human sign-off | Human | durable `wait_for_external_event`; skipped if `require_approval=false` |
| 12 | `publish` | Publish the brief | Publisher | exactly-once side effect via idempotency key |

There are two **lanes** per mission: `durable` (Diagrid workflow on Catalyst) and `ghost` (a naive in-memory agent that restarts from step 1 whenever it's killed). They are twins: same mission, same steps.

## Types
```ts
type Lane = 'durable' | 'ghost'
type StepStatus = 'pending' | 'running' | 'done' | 'retrying' | 'failed' | 'killed' | 'waiting' | 'skipped'
interface StepState {
  run_id: string; lane: Lane; step: string; idx: number; label: string; agent: string;
  status: StepStatus;
  attempts: number;          // executions of this step (more than 1 means retried or redone)
  pids: number[];            // worker PIDs that executed it (shows which process did the work)
  started_at: number|null; ended_at: number|null;
  tokens: number; cost: number;   // cumulative over all attempts
  reused: boolean;           // durable lane only: completed before a kill and NOT re-executed after it
  output_preview: string|null;
}
interface RunMetrics { tokens: number; cost: number; wall_secs: number; kills: number; restarts: number; steps_done: number; steps_total: number; llm_calls: number }
interface Run {
  id: string; lane: Lane; twin_id: string|null; mission: string; template: string;
  status: 'queued'|'running'|'waiting_approval'|'completed'|'failed';
  created_at: number; finished_at: number|null;
  result: { title: string; brief_md: string } | null;
  require_approval: boolean;
}
interface PEvent { id: number; ts: number; run_id: string|null; lane: Lane|null; type: string; data: any }
```

## Endpoints
- `GET /api/status` → `{ catalyst: {connected: boolean, project: string, app_id: string, grpc: string, error?: string}, workers: { durable: Worker, ghost: Worker }, auto_resurrect_secs: number, model: string }`, where `Worker = { pid: number|null, alive: boolean, ready: boolean, started_at: number|null, restarts: number, kills: number }`
- `GET /api/templates` → `[{id, title, mission, emoji}]`
- `POST /api/missions` body `{mission: string, template?: string, require_approval?: boolean, ghost?: boolean}` → `{durable_run_id, ghost_run_id|null}`
- `GET /api/runs` → `Run[]` (newest first; durable runs carry `twin_id` = their ghost run)
- `GET /api/runs/{id}` → `{ run: Run, steps: StepState[], metrics: RunMetrics, facts: {s,p,o,step}[], side_effects: {idem_key, kind, count, first_ts, last_ts}[], diff: {reused: string[], fresh: string[], retried: string[], redone: string[]}, catalyst: {instance_id, runtime_status, history_events}|null }`
- `GET /api/race/{durable_run_id}` → `{ durable: {run: Run, metrics: RunMetrics, steps: StepState[]}, ghost: {run: Run, metrics: RunMetrics, steps: StepState[]}|null, saved: {cost, tokens, secs, llm_calls}, projected: {runs_per_day: 10000, annual_cost_saved: number} }`
- `GET /api/stream` → Server-Sent Events. Each message is `data: <PEvent JSON>\n\n`. Event `type` values:
  `run_started, step_started, step_done, step_retry, step_failed, worker_killed, worker_started, worker_ready, chaos, approval_requested, approval_received, fact_added, graph_query, critic_verdict, published, duplicate_publish, run_completed, ghost_restarted_from_zero, heartbeat`
- `POST /api/chaos` body `{kind: 'kill'|'rate_limit'|'poison'|'slow'|'partition', target?: 'both'|'durable'|'ghost'}` → `{ok, message}`. `kill` SIGKILLs the worker processes; the supervisor auto-resurrects them after `auto_resurrect_secs`. `partition` kills them and keeps them down for 12s. `rate_limit` makes the next 2 LLM calls fail with 429 (Diagrid's retry policy retries them). `poison` makes the next activity fail once. `slow` adds 6s of latency to the next activity.
- `POST /api/runs/{id}/approve` body `{approved: boolean, note?: string}` → `{ok}`
- `GET /api/graph/{run_id}` → `{ nodes: {id, label, kind, degree}[], edges: {source, target, label, step}[], last_query: {cypher: string, rows: any[], focus: string}|null }`
- `GET /api/scorecard/{run_id}` → `{ recovery_secs: number|null, steps_reused: number, steps_redone: number, retries: number, kills: number, cost_saved: number, tokens_saved: number, duplicate_side_effects_prevented: number, grade: 'S'|'A'|'B'|'C' }`
