<div align="center">

<img src="assets/hero_title.png" alt="PHOENIX: Chaos Observatory for AI Agents" width="100%"/>

# PHOENIX 🔥

### Chaos-test any AI agent. Watch it die. Watch it rise.

**A chaos-engineering observatory for AI agents, built on [Diagrid](https://www.diagrid.io) durable workflows.**
PHOENIX runs a multi-agent AI crew as a durable workflow. You kill it mid-thought, and it proves live, in 3D, that the *same run* comes back with **zero work redone**. Next to it, a naive "Ghost Twin" restarts from zero and burns money.

[![Diagrid Catalyst](https://img.shields.io/badge/Durable%20execution-Diagrid%20Catalyst-00d4a4?style=for-the-badge)](https://www.diagrid.io)
[![Dapr Workflows](https://img.shields.io/badge/Dapr-Workflows-0d2192?style=for-the-badge&logo=dapr&logoColor=white)](https://docs.dapr.io/developing-applications/building-blocks/workflow/)
[![Relate by Neo4j](https://img.shields.io/badge/Graph%20memory-Relate%20by%20Neo4j-018bff?style=for-the-badge&logo=neo4j&logoColor=white)](https://relatedb.ai)
[![React Three Fiber](https://img.shields.io/badge/3D-React%20Three%20Fiber-black?style=for-the-badge&logo=three.js)](https://r3f.docs.pmnd.rs)
[![FastAPI](https://img.shields.io/badge/API-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-ffb347?style=for-the-badge)](LICENSE)

### [▶ Try the live demo](https://vnmoorthy.github.io/phoenix/) · [🎞 Watch the deck](https://vnmoorthy.github.io/phoenix/deck/)

**[Quickstart](#-quickstart) · [How it works](#-architecture) · [Proof](#-proof-a-real-run-on-diagrid-catalyst) · [10-minute demo](#-the-10-minute-demo) · [Deck (PPTX)](deck/PHOENIX.pptx)**

<sub>The hosted demo runs the full UI in **simulation mode**, entirely in your browser. Run it locally (below) to drive real workflows on Diagrid Catalyst.</sub>

*Built in one day at **Durable Agents Hack Day: Agents That Won't Quit** (AWS Builder Loft, San Francisco, Dec 11 2026).*

</div>

<div align="center">

| 🔥 Live: the crew mid-mission (durable vs ghost) | 💀 KILL: SIGKILL mid-thought |
|---|---|
| <img src="assets/screenshot-live.jpg" width="100%"/> | <img src="assets/screenshot-kill.jpg" width="100%"/> |

<img src="assets/screenshot-scorecard.jpg" width="100%" alt="Run completed after a kill while waiting for human approval: Certificate of Durability, grade S"/>

<sub>A real run on Diagrid Catalyst: killed while the human gate was waiting, resurrected, approved from the UI, published. <b>Grade S · 10 steps reused · 0 redone · 3 duplicate charges prevented.</b></sub>

</div>

---

## 💀 The problem

AI agents now run **long, multi-step and expensive** jobs: research, refunds, bookings, migrations. And the processes running them die all the time: deploys, OOM kills, spot preemption, 429 storms, network blips.

When a naive agent dies at step 9 of 12, it **starts over from step 1**:
- 🔥 It **re-spends every token** it already paid for.
- 💳 It **repeats side effects**: double charges, double refunds, duplicate emails.
- 🙈 And nobody can **see** or **prove** how their agent behaves when it fails.

Durability is invisible until it fails, so PHOENIX **makes failure the demo**.

## ✨ What PHOENIX does

| | Feature | What you see |
|---|---|---|
| 🌌 | **3D mission constellation** | Each of the 12 workflow steps is a star that ignites as the crew works (React Three Fiber, bloom, particles). |
| 🤖 | **A real multi-agent crew** | Planner → 3 parallel Scouts → Analyst → Cartographer → Writer ⇄ Critic → Human → Publisher, all real LLM calls. |
| 🟥 | **KILL WORKER** | One button `SIGKILL`s the worker process mid-thought. The constellation shatters into embers. |
| 🐦‍🔥 | **Auto-resurrect** | The supervisor revives the worker. **Diagrid replays the workflow history**, so completed steps are reused and the *same run ID* carries on. |
| 👻 | **Ghost Twin race** | The same crew with no durability races alongside. Every kill sends it back to step 1. |
| 💸 | **$ saved by durability** | Live meters for tokens, LLM calls, $ and data purchases on both lanes, plus a projection at 10k runs/day. |
| 🧾 | **Resume Ledger** | Every step shows which **PID** executed it, its attempts and badges (`REUSED`, `FRESH`, `RETRIED`). It's proof, not vibes. |
| 💳 | **Exactly-once side effects** | Each Scout buys a $0.50 dataset from a sandbox data market with an **idempotency key**. The ghost re-buys on every restart; PHOENIX never does. |
| 🕸️ | **Graph memory that decides** | The Analyst writes facts into **Relate by Neo4j** with Cypher `MERGE` (idempotent). The Cartographer runs a **Cypher query** whose answer picks what the Writer focuses on. |
| ✍️ | **A Critic that really says no** | Round 1 always sends the draft back with 3 concrete fixes. The Writer revises and the Critic re-reviews. |
| ✋ | **Durable human sign-off** | `wait_for_external_event("approval")`. Kill the worker while it waits and the approval still lands. |
| 🌩️ | **Chaos presets** | `KILL`, `429 storm`, `Poison step`, `Slow tool`, `Network partition`. Diagrid's retry policy absorbs them. |
| 🏅 | **Durability Scorecard** | Recovery time, steps reused and redone, retries, duplicates prevented, $ saved, and a grade (S/A/B/C). |
| 🛰️ | **Diagrid proof endpoint** | `/api/catalyst/{run}` returns runtime status and history events straight from Catalyst. |
| 📡 | **Live event stream** | Server-Sent Events drive every animation, the ledger and the ticker in real time. |

## 🏗 Architecture

```mermaid
flowchart LR
    subgraph UI["🖥️ PHOENIX UI · React + Three.js"]
        C3D["3D constellation<br/>(durable + ghost)"]
        CH["Chaos console<br/>KILL · 429 · poison · slow · partition"]
        LED["Race · Resume Ledger · Graph · Scorecard"]
    end

    subgraph API["⚙️ FastAPI control plane"]
        REST["REST + SSE /api/stream"]
        SUP["Supervisor<br/>spawn · SIGKILL · resurrect"]
    end

    subgraph CAT["☁️ Diagrid Catalyst (managed Dapr)"]
        WF["Workflow engine<br/>history · timers · retries<br/>external events"]
    end

    subgraph DW["🔥 Durable worker (PID A → PID B)"]
        ORCH["phoenix_mission orchestrator<br/>(deterministic, replayed)"]
        ACTS["Activities: plan · scout×3 (when_all)<br/>analyze · graph_query · draft · critique<br/>revise · approval · publish"]
    end

    GW["👻 Ghost worker<br/>same crew, no durability"]
    LLM["🧠 OpenAI gpt-6.3-astra"]
    REL[("🕸️ Relate by Neo4j<br/>embedded Cypher graph")]
    DB[("🧾 SQLite ledger<br/>events · executions · purchases · outbox")]
    MKT["💳 Sandbox data market<br/>idempotency keys"]

    UI -- "launch / chaos / approve" --> REST
    REST -- "SSE events" --> UI
    REST -- "schedule_new_workflow<br/>raise_workflow_event" --> WF
    SUP -- "spawn / SIGKILL" --> DW
    SUP -- "spawn / SIGKILL" --> GW
    WF <-- "gRPC/TLS work items<br/>(App API token)" --> ORCH
    ORCH --> ACTS
    ACTS --> LLM
    GW --> LLM
    ACTS -- "MERGE / MATCH" --> REL
    ACTS --> MKT
    GW --> MKT
    ACTS --> DB
    GW --> DB
    REST --> DB
```

### What happens when you press KILL

```mermaid
sequenceDiagram
    autonumber
    participant U as Presenter
    participant S as Supervisor
    participant A as Worker PID A
    participant C as Diagrid Catalyst
    participant B as Worker PID B
    participant G as Ghost worker

    U->>C: POST /api/missions → schedule phoenix_mission (instance = run id)
    C->>A: plan, scout×3 (parallel), analyze…
    A-->>C: activity results are written to workflow history
    U->>S: KILL
    S->>A: SIGKILL (mid-activity)
    S->>G: SIGKILL
    Note over C: the run stays RUNNING<br/>history keeps steps 1–4
    S->>B: resurrect after 3s
    S->>G: resurrect → the ghost restarts the run from step 1 😵
    B->>C: connect (same App ID + token)
    C->>B: replay history: completed steps return instantly<br/>the in-flight activity is redelivered
    B-->>C: analyze → graph_query → draft → critique → revise…
    C->>B: wait_for_external_event("approval")
    U->>C: Approve → raise_workflow_event
    B-->>C: publish (idempotency key) → COMPLETED ✅
```

### Why this is real durability (not a retry loop)
- **The orchestrator is deterministic.** It has no I/O and no clocks; every side effect lives in an **activity**. When the worker dies, Catalyst keeps the run's event history. The new worker **replays** the orchestrator, so completed activities return their recorded outputs without executing again.
- **Fan-out/fan-in:** the 3 Scouts run in parallel with `when_all` and are checkpointed individually.
- **A RetryPolicy on every activity** (6 attempts, exponential backoff) absorbs 429s, poison responses and in-flight crashes.
- **Durable timers and events:** the human gate is `wait_for_external_event`. It survives any number of restarts while it waits.
- **Exactly-once at the edges:** activities are at-least-once by design, so every external side effect carries an **idempotency key** (`{run}:{step}:dataset`, `{run}:publish`). That's what makes a redelivered activity safe.

## 📊 Benchmark: naive baseline vs PHOENIX (under failure)

Same crew, same mission, same model (`gpt-6.3-astra`), run side by side on Diagrid Catalyst. The **baseline** is the Ghost Twin: a plain agent loop with retries, but no durable state and no idempotency keys. We ran 1 control mission (no failure) and 3 missions where both workers were SIGKILLed mid-mission.

| Metric (3 killed missions) | Baseline (naive) | **PHOENIX (durable)** | Change |
|---|---|---|---|
| Missions completed | 3/3 | 3/3 | |
| Steps redone after the crash | 6 | **0** | **−100%** |
| Duplicate paid side effects | 6 | **0** | **−100%** |
| LLM calls | 39 | **33** | −15% |
| Total cost (LLM + data) | $8.11 | **$5.04** | **−38%** |

With **no failure** both lanes cost the same ($1.68 each), so the gap is caused entirely by the crash. Full per-run table and method: [BENCHMARK.md](BENCHMARK.md). Reproduce with `uv run python scripts/benchmark.py --control 1 --kills 3`.

## 🧪 Proof: a real run on Diagrid Catalyst

A live run: KILL while `analyze` is mid-flight, then human approval, against **Diagrid Catalyst** (`phx-2fae762c`):

| # | Step | Status | Attempts | Executed by PID | Verdict |
|---|---|---|---|---|---|
| 1 | plan | ✅ done | 1 | 69514 | ♻️ **REUSED** after the kill |
| 2–4 | scout ×3 (parallel) | ✅ done | 1 each | 69514 | ♻️ **REUSED**, datasets bought **once** |
| 5 | analyze | ✅ done | 2 | 69514 → **70027** | 🔁 in-flight at SIGKILL, redelivered by Catalyst |
| 6 | graph_query (Cypher) | ✅ done | 1 | 70027 | 🆕 fresh |
| 7–10 | draft → critique (**REJECTED 7/10**) → revise → critique (**APPROVED**) | ✅ done | 1 each | 70027 | 🆕 fresh |
| 11 | human approval | ✅ done | 1 | 70027 | ✋ durable external event |
| 12 | publish | ✅ done | 1 | 70027 | 📬 exactly once |

> **Scorecard:** grade **S** · steps redone **0** · steps reused **4** · duplicate side effects prevented **2** · durability saved **$1.00** on this one run (the ghost re-bought its datasets after the kill).

A second run (`phx-3ad0254d`) layered on a **429 storm + poison step** (the Scouts failed and were retried by Diagrid's RetryPolicy), a **KILL during the retries** and a **second KILL while the human gate was waiting**. The approval was delivered to the *third* worker process, which published, and the run completed. This is how Diagrid's own console shows it: the parallel Scout fan-out with retry badges, then the join, then the rest of the crew.

<img src="assets/diagrid-console-run.jpg" alt="Diagrid Catalyst console showing the phoenix_mission run: plan, 3 parallel scouts with retries, analyze, graph_query, draft…" width="100%"/>


## 🎞 The pitch in 10 slides

| | |
|---|---|
| <img src="deck/slides/slide-02.jpg" width="100%"/> | <img src="deck/slides/slide-03.jpg" width="100%"/> |
| <img src="deck/slides/slide-05.jpg" width="100%"/> | <img src="deck/slides/slide-06.jpg" width="100%"/> |
| <img src="deck/slides/slide-07.jpg" width="100%"/> | <img src="deck/slides/slide-08.jpg" width="100%"/> |

The motion-graphics deck is [`deck/index.html`](deck/index.html) (press `F` for fullscreen, `→` to advance). It's also available as [PowerPoint](deck/PHOENIX.pptx) with transitions and speaker notes, and there's a 3-minute talk track in [STORYBOARD.md](STORYBOARD.md).

## 🚀 Quickstart

**You need:** Python 3.12 + [uv](https://docs.astral.sh/uv/), Node 20+, an OpenAI API key, and a free [Diagrid Catalyst](https://catalyst.diagrid.io) project.

1. **Create a Diagrid App.** In the Catalyst console, go to **Apps → Create App** and name it `phoenix`. Then open **Authentication details** and copy the gRPC endpoint, the HTTP endpoint and the **API token**. No CLI or sidecar is needed: PHOENIX talks to Catalyst directly.
2. **Configure:**
   ```bash
   cp .env.example .env   # fill OPENAI_API_KEY, DAPR_GRPC_ENDPOINT, DAPR_HTTP_ENDPOINT, DAPR_API_TOKEN, DAPR_APP_ID
   ```
3. **Run everything:**
   ```bash
   ./start.sh
   ```
   This starts the API on `:8000`, which supervises the durable and ghost workers, and the UI on **http://localhost:5173**.
4. **Prove it headless (optional):**
   ```bash
   cd backend && uv run python scripts/e2e.py --kill-after scout_2
   ```

## 🎬 The 10-minute demo

| Time | Beat | What to click |
|---|---|---|
| 0:00 | The pitch: "Agents die. Naive ones start over and pay twice." | — |
| 0:45 | Launch the 🔥 *durable AI agents* mission with **Race a Ghost Twin** on | **LAUNCH** |
| 1:15 | Stars ignite: the Planner and 3 parallel Scouts buy datasets | — |
| 1:45 | **KILL** mid-analysis: the constellation shatters and both PIDs die | **KILL WORKER** (or `K`) |
| 2:00 | 🐦‍🔥 Resurrected: the *same run ID* resumes at step 5, while the ghost lane resets to zero | — |
| 2:30 | Open the **Resume Ledger**: PID A did 1–4, PID B did 5–12, 0 redone | Ledger tab |
| 3:30 | The Critic **rejects** draft 1 and the Writer revises; show the **Cypher query** that picked the focus | Graph tab |
| 4:30 | Fire a **429 storm** and a **poison step**: watch Diagrid's retries absorb them | Chaos presets |
| 5:30 | The human gate is waiting. **KILL again** while it waits, then **Approve**, and it still completes | KILL → Approve |
| 7:00 | **Race**: ghost $ vs durable $, duplicate charges, projection at 10k runs/day | Race tab |
| 8:00 | **Scorecard: S**. Then open the run in the **Diagrid Catalyst console → Workflows** | Scorecard |
| 9:00 | Close: "Agents that won't quit." | — |

## 🧩 API

Documented in [`CONTRACT.md`](CONTRACT.md). Highlights:

| Endpoint | Purpose |
|---|---|
| `POST /api/missions` | Launch a mission (durable workflow on Catalyst + optional ghost twin) |
| `POST /api/chaos` | `kill` · `partition` · `rate_limit` · `poison` · `slow` |
| `POST /api/runs/{id}/approve` | Raise the `approval` external event on the workflow |
| `GET /api/stream` | Server-Sent Events for every step, kill, retry, purchase and verdict |
| `GET /api/runs/{id}` | Steps, Resume Ledger, diff, side effects, Catalyst state |
| `GET /api/race/{id}` · `/api/scorecard/{id}` | Ghost vs durable economics, and the grade |
| `GET /api/catalyst/{id}` | Raw instance status and history events from Diagrid |

## 📁 Project structure

```
backend/
  phoenix/
    api.py         FastAPI: missions, chaos, approvals, SSE, race, scorecard
    supervisor.py  spawns/SIGKILLs/resurrects the durable + ghost workers
    workflow.py    the Dapr workflow (deterministic orchestrator + activities)
    worker.py      durable worker: WorkflowRuntime → Diagrid Catalyst
    ghost.py       the naive twin: same crew, in-memory, restarts from zero
    crew.py        the 12 steps, the agents, ledger wrapper, sandbox side effects
    graphdb.py     Relate by Neo4j: Cypher MERGE writes + the focus query
    llm.py         OpenAI wrapper with token + $ accounting
    store.py       SQLite (WAL) ledger shared by all processes
  scripts/e2e.py   headless kill → resume → approve proof
frontend/          React + TypeScript + Vite + React Three Fiber
deck/              10-slide motion-graphics pitch deck (HTML + PPTX)
assets/            Blender-rendered hero art
```

## 🛠 Built with

- **[Diagrid Catalyst](https://www.diagrid.io)** (Dapr Workflows) for durable execution, history replay, retries, fan-out/fan-in and external events
- **[Relate by Neo4j](https://relatedb.ai)**: an embedded Cypher graph database used for agent memory
- **OpenAI** `gpt-6.3-astra` with JSON mode
- **FastAPI**, **SQLite (WAL)**, **React**, **Three.js / React Three Fiber**, **Framer Motion**
- **Blender** for the hero art

## 🧠 How we picked this idea

We brainstormed 50 ideas, expanded the top 10 into full product concepts, and ran an **8-agent judge panel** (durable-execution architect, platform product lead, devrel, agent-framework lead, graph-DB advocate, observability lead, VC, design/UX) that scored each concept on 9 metrics. PHOENIX won 6 of 8 first-place votes. See [`docs/ideation/`](docs/ideation/).

## 🗺 Roadmap

- [ ] `pip install phoenix-chaos`: wrap *any* agent (CrewAI, LangGraph, OpenAI Agents) and get a durability scorecard
- [ ] A **CI durability gate** that fails the build if a chaos run redoes work or duplicates a side effect
- [ ] Nasiko session/trace export tagged with the Diagrid instance ID
- [ ] Multi-region failover drill (kill a region, not a process)
- [ ] Shareable scorecard badges for READMEs

## 📜 License

MIT. Fork it, break your agents on purpose, and make them unkillable.

<div align="center"><sub>Made with 🔥 at Durable Agents Hack Day 2026 · "Agents that won't quit."</sub></div>
