# PHOENIX: demo video script (≈3 minutes)

Format: **1. The Problem → 2. Tech Stack → 3. Benchmark evaluation**.
*Lines in italics are actions.* Everything else, read it aloud.
**Before recording:** the app is open at http://localhost:5173. In another tab, open `BENCHMARK.md` on GitHub (https://github.com/vnmoorthy/phoenix/blob/main/BENCHMARK.md) or the deck at https://vnmoorthy.github.io/phoenix/deck/.

---

## 1 · The Problem (~35 sec)

*Show deck slide 2 ("Agents die mid-task"), or just the app.*

> "Hi, I'm Moorthy. This is **PHOENIX**.
> AI agents now run long, multi-step jobs that cost real money: research, refunds, bookings.
> But the processes running them **die all the time**: deploys, out-of-memory kills, spot instances, rate limits.
> When a normal agent crashes at step nine, it **starts over at step one**. It pays for every token again, and worse, it **repeats side effects**: it charges the card twice, refunds twice, buys the same data twice.
> And today nobody can actually *see* or *prove* how their agent behaves when it fails. That's the problem PHOENIX solves."

## 2 · Tech Stack (~45 sec)

*Show deck slide 5 (architecture), then switch to the app.*

> "The core is **Diagrid Catalyst**, which runs **Dapr Workflows**. Our whole six-agent crew (a planner, three parallel scouts, an analyst, a writer, a critic, a human approver and a publisher) runs as one durable workflow. Every step is checkpointed in Diagrid.
> What that enables: when the worker process is killed, a new process picks up **the same run** from Diagrid's history, without redoing finished work. It also gives us retry policies, parallel fan-out, and a human-approval step that can wait through a crash.
> **Without Diagrid**, we'd have to build our own workflow engine, state store and replay logic. That's not something you do in a day.
> We also use **Relate by Neo4j** as the agents' graph memory. The analyst writes facts with Cypher, and a **Cypher query decides** what the writer focuses on.
> The agents run on **OpenAI gpt-6.3-astra**, and the **3D observatory** is React Three Fiber, streaming live events from a FastAPI control plane that can kill and resurrect workers on command."

## 3 · Benchmark evaluation (~90 sec)

**The baseline.**

*Click **LAUNCH MISSION**.*

> "Here's how we evaluate it. Every mission runs **twice, side by side**: the gold lane is PHOENIX on Diagrid, and the blue lane is our **baseline**, the *Ghost Twin*. It's the exact same agents and the same model, written as a normal agent loop with retries but no durability."

*Wait for 3–5 gold stars. Point at the run ID under the title.*

> "This is the run ID. These gold stars are finished steps, and the scouts have each bought a dataset."

**The failure.**

*Press **K**.*

> "Now I kill both workers, SIGKILL, mid-thought."

*Wait for the resurrect.*

> "PHOENIX comes back on the **same run ID** and continues from the step it was on. The finished steps are marked **REUSED**. The baseline went **back to step one**."

*Click the **Ledger** tab.*

> "The ledger proves it: every step shows which process ran it. The first process did the early steps, the new process did the rest, and **zero steps were redone**."

**The numbers.**

*Switch to BENCHMARK.md.*

> "We benchmarked this on Diagrid with the real model: one control run with no failure, and three runs with a kill mid-mission.
> With no failure, both lanes cost about the same, so the comparison is fair.
> Under failure, the baseline **redid 6 steps** and made **6 duplicate paid charges**. PHOENIX redid **zero** and made **zero** duplicate charges.
> Total cost went from **$8.11 to $5.04**, which is **38% less**, and every mission still completed."

**The techniques.**

> "Five techniques get us there:
> one, **durable orchestration** on Diagrid: every step is checkpointed and replayed after a crash;
> two, **retry policies** on every activity, which absorb rate limits and the step that was in flight;
> three, **idempotency keys** on every paid action, so a retried step can never charge twice;
> four, **idempotent graph writes** with Cypher MERGE in Relate;
> and five, a **deterministic orchestrator** with parallel fan-out, so each scout is checkpointed separately."

*Optional: open the **Score** tab or the Diagrid console run.*

> "PHOENIX gives every run a durability grade, and this one's an **S**.
> **Chaos-test any AI agent. Agents that won't quit.** Thank you!"
