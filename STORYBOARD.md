# PHOENIX: 3-minute pitch storyboard

**Deck:** `deck/index.html` (press **F** for fullscreen, **→** to advance) or `deck/PHOENIX.pptx`.
**Live app:** http://localhost:5173. Have it open in a second tab with a mission *already launched*, so the kill lands mid-run.
**Pace:** about 150 spoken words per minute. Bold lines are the ones to land. Stage directions are *in italics*.

| Time | Slide | On screen (motion) | You say |
|---|---|---|---|
| **0:00–0:15** | 1 · Cover | The phoenix hero; the 12 stars ignite one by one | "Every AI agent you've shipped is one `kill -9` away from starting over. **This is PHOENIX: a chaos observatory that proves your agent won't quit.**" |
| **0:15–0:35** | 2 · The problem | Icons drop in: deploy, OOM, spot preemption, 429; a $ counter ticks up | "Agents now run long, expensive, multi-step jobs. Processes die all the time: deploys, OOM kills, rate limits. A naive agent restarts from step one. **It pays for every token twice, and it repeats side effects: double charges, double refunds.**" |
| **0:35–0:50** | 3 · The insight | The line "Durability is invisible until it fails" types out | "Durability is invisible until it fails. **So we made failure the demo.** It's chaos engineering, for agents." |
| **0:50–1:05** | 4 · The product | The feature grid staggers in | "PHOENIX runs a real six-role AI crew as a durable Diagrid workflow, renders it as a 3D constellation, and gives you a kill switch. A naive **Ghost Twin** runs the same mission next to it." |
| **1:05–1:45** | 7 · The kill (**switch to the live app**) | *Alt-Tab to the app. Press **K**. The constellation shatters red, both PIDs die, and a phoenix rises 3 seconds later.* | "Watch. I'm SIGKILLing the worker mid-thought, right now. *(beat)* It's dead. Three seconds later it's resurrected, and **it's the same run ID, resuming at step five.** Look at the ghost: it just went back to zero. *(point at the ledger)* PID A did steps one to four, PID B is doing the rest. **Zero steps redone.**" |
| **1:45–2:05** | 5 · How it works | The architecture SVG draws itself, line by line | "Under the hood, the orchestrator is a Dapr workflow on **Diagrid Catalyst**. Every step is an activity with a retry policy, the scouts fan out with `when_all`, and the human sign-off is a durable external event. When the worker dies, Catalyst replays the history, so completed work comes back instantly." |
| **2:05–2:20** | 6 · The crew | The crew pipeline animates; the Critic stamps REJECTED | "It's a real crew. The scouts buy datasets with **idempotency keys**. The analyst writes a **Relate / Neo4j** graph, and a **Cypher query decides what the writer focuses on**. The critic genuinely rejects the first draft." |
| **2:20–2:40** | 8 · Durability = money | The race bars grow; the ghost bar turns red; the $ counter counts up | "On one real run, the ghost re-bought its data and re-spent its tokens after a single kill. **Durability saved a dollar per run. At ten thousand runs a day, that's millions a year,** and zero duplicate charges." |
| **2:40–2:50** | 9 · Sponsors & next | Logos fade in; the roadmap checklist ticks | "Diagrid for durable execution, Relate for graph memory. Next: `pip install phoenix-chaos`, so you can chaos-test any agent, plus a CI gate that fails the build if your agent redoes work." |
| **2:50–3:00** | 10 · Close | The scorecard stamps "S"; the repo link appears | "**Agents that won't quit.** PHOENIX. The code's on GitHub. Break your agents on purpose." |

## Backup plan
- If the live kill misbehaves, stay on **slide 7**: it animates the same shatter-and-re-form sequence and shows the proof table from the real run on Diagrid (`phx-2fae762c`).
- If Wi-Fi drops, append `?mock=1` to the app URL. It replays the full mission, kill and resume in-browser.

---

# PHOENIX: the 10-minute live demo (for judging)

| Time | Beat | Click | Talking point |
|---|---|---|---|
| 0:00 | Hook | — | "Agents die. Naive ones start over and pay twice. PHOENIX proves yours won't." |
| 0:45 | Launch | 🔥 template → **Human sign-off** ON → **Race a Ghost Twin** ON → **LAUNCH** | "The same mission is going to two agents: one durable on Diagrid, and one naive ghost." |
| 1:15 | Ignition | — | "The Planner splits the mission, and three Scouts fan out in parallel. Each one *buys a dataset*: a real paid side effect." |
| 1:45 | **KILL #1** | **KILL WORKER** (or `K`) while *Extract knowledge* is glowing | "SIGKILL. No graceful shutdown." |
| 2:00 | Resurrection | — | "Same run ID. Steps 1 to 4 come back as REUSED, and the in-flight step is redelivered. The ghost? Back to zero." |
| 2:30 | **Resume Ledger** | Ledger tab | "This is proof, not vibes: every step shows the PID that executed it. Zero redone." |
| 3:15 | Graph + Cypher | Graph tab | "The Analyst MERGEs facts into Relate. This Cypher query picked the focus entity, and the Writer centres on it." |
| 4:00 | Critic loop | Critic card | "Round 1: REJECTED with three fixes. The Writer revises, and round 2 approves." |
| 4:45 | **Chaos presets** | **429 Storm**, then **Poison Step** (on a fresh mission, or before the critique) | "Rate limits and malformed tool output: Diagrid's retry policy absorbs both. The retries are visible in the ledger." |
| 5:45 | Human gate + **KILL #2** | When *Human sign-off* is breathing blue, press **KILL**, wait for the resurrect, then **Approve** | "It's waiting for a human, and I'm killing it while it waits. The approval still lands, on a brand-new process." |
| 7:00 | **Race** | Race tab | "Ghost vs durable: dollars, tokens, LLM calls and duplicate charges. Projected savings at 10k runs a day." |
| 7:45 | Exactly-once | Brief tab, side-effects card | "Durable: each dataset bought once, the brief published once. Ghost: DUPLICATE." |
| 8:15 | **Scorecard** | Scorecard tab | "Grade S: recovery time, zero redone, duplicates prevented." |
| 8:45 | Diagrid console | Browser tab: catalyst.diagrid.io → Workflows → the run | "And this is Diagrid's own view of the same run: the parallel scouts, the retries, then completed." |
| 9:30 | Close | — | "PHOENIX: chaos-test any AI agent. Agents that won't quit." |

**Before you present:** run `./start.sh` → open http://localhost:5173 → do one full warm-up mission (it pre-warms the LLM and the Catalyst connection) → keep the Diagrid console Workflows tab open.
