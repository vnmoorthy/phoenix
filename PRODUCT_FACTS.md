# PHOENIX: product facts (the source of truth for README, deck and storyboard)

**Name:** PHOENIX, the Chaos Observatory for AI Agents
**Tagline:** "Chaos-test any AI agent. Watch it die. Watch it rise."
**One-liner:** PHOENIX runs a multi-agent AI crew as a durable Diagrid workflow, lets you kill it mid-thought, and shows live that the same run resumes with zero work redone. A naive "Ghost Twin" restarts from zero and burns money doing it.
**Hackathon:** Durable Agents Hack Day ("Agents That Won't Quit"), Dec 11 2026, AWS Builder Loft SF. Built in one day.

## The problem
- AI agents run long, multi-step, expensive jobs (research, refunds, bookings, migrations). Processes die: deploys, OOM kills, spot preemption, rate limits, network blips.
- A naive agent restarts from zero. It re-spends tokens, re-calls paid APIs, and repeats side effects (double refunds, double charges, duplicate emails).
- Teams can't *see* or *prove* how their agents behave under failure.

## The solution
PHOENIX is a chaos-engineering observatory for AI agents:
1. Runs a real 6-role AI crew (Planner, 3× Scout, Analyst, Cartographer, Writer, Critic, Human, Publisher) as a **Dapr Workflow on Diagrid Catalyst**, with 12 steps rendered as a 3D constellation.
2. Lets you inject chaos live: **KILL (SIGKILL the worker), 429 storm, poison step, slow tool, network partition.**
3. Auto-resurrects the worker. Diagrid replays workflow history, so completed steps are **reused, never redone**. The UI proves it with a **Resume Ledger** that shows which PID executed each step.
4. Races a **Ghost Twin** (same crew, no durability) that restarts from zero on every kill. Live meters show $ and tokens burned, and a **"$ saved by durability"** counter.
5. Proves **exactly-once side effects**: each Scout buys a paid dataset ($0.50, sandbox data market) with an idempotency key. The ghost re-buys on every restart (duplicate charges), and the durable lane never does.
6. A **Relate (Neo4j embedded Cypher graph)** knowledge graph: the Analyst writes facts with MERGE (idempotent), and the Cartographer runs a Cypher query whose answer (the most connected entity) decides what the Writer focuses on.
7. **A Critic that really rejects:** round 1 always sends the draft back with 3 concrete fixes, and the Writer revises (a real multi-agent loop).
8. **Human sign-off gate:** a durable `wait_for_external_event` that survives a kill while waiting. Approve or reject from the UI.
9. **Durability Scorecard:** recovery time, steps reused, steps redone, retries, duplicates prevented, $ saved, and a grade (S/A/B/C).

## Architecture
- **Frontend:** React + TypeScript + Vite, React-Three-Fiber 3D constellation (bloom, particles), Framer Motion, live SSE.
- **API:** FastAPI (Python 3.12). It owns the **Supervisor**, which spawns the durable worker and the ghost worker as separate OS processes, SIGKILLs them on demand and resurrects them after 3s.
- **Durable worker:** a Dapr Workflow runtime (`dapr` 1.19 SDK, `dapr.ext.workflow`) connected straight to **Diagrid Catalyst** over gRPC/TLS with an App API token. No sidecar and no CLI needed. The workflow `phoenix_mission` is deterministic; every step is an activity with a RetryPolicy (6 attempts, exponential backoff). The fan-out of 3 parallel Scouts uses `when_all`. The human gate uses `wait_for_external_event("approval")`. Workflow instance ID = run ID.
- **Ghost worker:** the same crew functions in a plain Python loop with an in-memory state and small in-process retries. Killed means it restarts the run from step 1 (a new "generation").
- **LLM:** OpenAI `gpt-6.3-astra` (JSON mode for structured steps), with per-call token and $ accounting.
- **Graph memory:** Relate by Neo4j (`relate-db`), one embedded `.rl` graph per run, with Cypher MERGE writes and a Cypher ranking query.
- **Ledger:** SQLite (WAL) shared by all processes: events (the SSE stream), executions (one row per activity attempt, with PID, generation, tokens, cost), facts, purchases (side-effect ledger with idempotency keys), outbox (publish), kills, chaos tokens.
- **Diagrid proof endpoint:** `/api/catalyst/{run}` returns the instance's runtime status and its history event types straight from Catalyst.

## Data flow
UI → `POST /api/missions` → API schedules `phoenix_mission` on Catalyst (instance_id = run id) and creates the ghost twin → Catalyst dispatches activities to the durable worker → activities write the ledger and events → API streams events over SSE → UI animates. KILL: UI → `POST /api/chaos {kind:'kill'}` → Supervisor SIGKILLs both workers → 3s later both resurrect → Catalyst re-dispatches the in-flight work, the orchestrator replays from history (completed activities are not re-executed), and the ghost starts from zero.

## Measured (from a real run)
- A full mission (12 steps, ~11 LLM calls) takes ~60s with gpt-4.1-mini (the first proof runs), at roughly $0.003–0.006 LLM cost; the default is now gpt-6.3-astra plus $1.50 of dataset purchases.
- The Critic rejected round 1 at 7/10 and approved round 2 at 9/10.

## Sponsors used
- **Diagrid** (required): durable execution, retries, fan-out, external events, history replay, Catalyst console Workflows view.
- **Relate by Neo4j:** embedded Cypher graph memory that drives a decision.
- **CrewAI-style crew:** role-based agents with a reviewer loop. Not the CrewAI library itself; mention it as "crew pattern".
- **Nasiko:** optional and not integrated yet. Don't claim it.

## Repo layout
```
product/
  backend/  (FastAPI + workers; phoenix/{api,supervisor,workflow,worker,ghost,crew,graphdb,llm,store,env}.py)
  frontend/ (Vite React-TS + R3F)
  CONTRACT.md
```
Run: `cd backend && uv sync && uv run uvicorn phoenix.api:app --port 8000`, then `cd frontend && npm i && npm run dev` and open http://localhost:5173.
Env: `OPENAI_API_KEY`, `DAPR_GRPC_ENDPOINT`, `DAPR_HTTP_ENDPOINT`, `DAPR_API_TOKEN` (an App token), `DAPR_APP_ID`.
