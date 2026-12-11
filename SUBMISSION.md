# HackerSquad submission: copy and paste

**PROJECT.NAME**
PHOENIX: Chaos Observatory for AI Agents

**One-line description**
Chaos-test any AI agent: PHOENIX runs a multi-agent crew as a durable Diagrid workflow, lets you SIGKILL it mid-thought, and proves live in 3D that the same run resumes with zero work redone, while a naive "Ghost Twin" restarts from zero and pays twice.

**PROJECT.README** (short form for the form field)
Problem: AI agents run long, expensive, multi-step jobs, and their processes die (deploys, OOM, 429s). Naive agents restart from step 1, re-spend tokens and repeat side effects such as double charges.

What we built: PHOENIX, a chaos observatory for agents.
- A 6-role AI crew (Planner, 3 parallel Scouts, Analyst, Cartographer, Writer⇄Critic, Human gate, Publisher) running as a Dapr workflow on **Diagrid Catalyst**, rendered as a 3D constellation.
- A **KILL** button SIGKILLs the worker; the supervisor resurrects it, and Catalyst replays history, so the *same run ID* resumes with completed steps reused (a Resume Ledger shows which PID executed each step).
- Chaos presets: 429 storm, poison step, slow tool, network partition, all absorbed by Diagrid RetryPolicies.
- A **Ghost Twin** (the same crew without durability) races alongside and restarts from zero on every kill. Live $/token meters and "$ saved by durability".
- **Exactly-once side effects:** scouts buy datasets with idempotency keys. The ghost double-buys; PHOENIX never does.
- **Relate by Neo4j:** the Analyst MERGEs facts into an embedded Cypher graph, and a Cypher query picks the Writer's focus.
- A **durable human sign-off** (`wait_for_external_event`) survives a kill while waiting.
- A Durability Scorecard with grade S/A/B/C.

How Diagrid is used: deterministic orchestrator + activities, `when_all` fan-out, RetryPolicy on every activity, external events for approval, instance ID = run ID, and the Catalyst console Workflows view as proof.

Recovery evidence (run `phx-2fae762c`): KILL during `analyze` → steps 1–4 (PID 69514) reused, `analyze` redelivered to PID 70027, steps 6–12 by PID 70027, 0 redone, grade S, $1.00 saved vs the ghost. Run `phx-3ad0254d`: a 429 storm + poison + KILL during retries + KILL while waiting for approval → completed on the third worker process.

Run it: `./start.sh` → http://localhost:5173 (see the README for the .env setup).

**PROJECT.STACK:** ☑ Diagrid ☑ Neo4j (Relate) ☐ CrewAI (crew pattern, not the library) ☐ Nasiko · Other: Dapr Workflows, OpenAI gpt-6.3-astra, FastAPI, React, Three.js / React Three Fiber, SQLite, Blender

**GIT.REMOTE:** https://github.com/vnmoorthy/phoenix

**PRE-EXISTING CODE:** None. Everything in the repo was written during the hackathon on Dec 11 2026. We read the event's starter repos (jpadams/durable-agents-starter-repo, diagrid-labs/crewai-research-demo) and the Diagrid docs to learn how to connect the Dapr workflow SDK directly to Catalyst, but no code was copied. Dependencies: dapr 1.19, relate-db 1.5, openai, FastAPI, React, three/@react-three/fiber, framer-motion.

**Demo video checklist** (required by the rules: run ID, one completed step before the interruption, and the outcome after recovery):
1. Show the run ID in the bottom bar right after LAUNCH.
2. Wait until at least 2 stars are gold (completed steps).
3. Press KILL, and show the "WORKER KILLED · PID …" overlay.
4. Show "RESURRECTED · resuming run … at step N".
5. Show the Resume Ledger (PIDs), the completed brief and the Scorecard.
6. Optional: show the same instance as COMPLETED in the Diagrid console → Workflows.
