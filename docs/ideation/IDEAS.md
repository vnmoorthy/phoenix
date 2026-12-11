# Durable Agents Hack Day — 50 ideas → Top 10

**Constraints that shape the pick**
- Deadline: **4:30 PM PST today** (Dec 12 00:30 UTC). Live demos at 5:30 PM PST.
- Required: Diagrid durable execution. *"Show an interruption, then show the same run carrying forward completed progress and reaching a result."*
- Optional (bonus points with sponsor judges): Relate by Neo4j (graph memory), Nasiko (hosting + traces), CrewAI (Flows).
- Judges include the creators of Dapr/Diagrid (Mark Fussell, Yaron Schneider), CrewAI, Nasiko and the starter-repo author (Jeremy Adams). The winning demo makes the **value of durability visible in seconds**.

---

## All 50

### A. Crash-proof showcases
1. **Chaos Arena:** a durable agent and a naive agent race on the same task while a chaos monkey kills both. Live meters show the tokens and $ the naive one burns redoing work.
2. **Kill Switch Mission Control:** a big red button SIGKILLs the worker mid-thought, and the run resumes from the exact step.
3. **Phoenix Handoff:** a run starts on the laptop, the laptop worker dies, and a Nasiko cloud worker finishes the same run.
4. **Agent Flight Recorder:** a black-box timeline of every step, inputs and outputs, replayable after a crash.
5. **Time-Travel Debugger:** fork any past run from step N with a changed prompt or model.
6. **Durable Chaos Lab:** fault-injection presets (kill, network drop, LLM 429, timeout) with a recovery scorecard.
7. **Resume Diff:** "redone vs reused" after a crash, proving no side effect ran twice.

### B. Human-in-the-loop that survives
8. A purchase request that waits days for a reviewer and survives restarts.
9. A contract redliner that waits for counsel's sign-off.
10. A hiring pipeline: screen, schedule, then wait for the hiring manager.
11. An expense auditor with durable escalation timers.
12. An on-call incident commander that asks a human before remediating.
13. A change-management bot: draft, wait for CAB approval, apply, verify.

### C. Long-running research and analysis
14. **Due-Diligence War Room:** multi-agent investor memo plus a live Relate knowledge graph.
15. A research brief that survives a restart (the event's own example).
16. A literature review of 100 papers with per-paper checkpoints.
17. A competitive-intel tracker that diffs competitor sites for weeks.
18. Patent prior-art search with durable fan-out and fan-in.
19. A grant writer that drafts durably section by section.
20. A podcast and video backlog summarizer (10+ hours of media).

### D. Ops, SRE and devtools
21. SRE incident triage over a graph of services and owners.
22. **Codebase Migration Agent:** migrates 500 files and resumes after a crash without duplicate PRs.
23. A flaky-test hunter that survives CI node loss.
24. A dependency-upgrade bot with a rollback saga.
25. A cloud-cost janitor: find waste, wait for approval, delete, verify.
26. A postmortem writer that assembles the timeline from logs and deploys.
27. A data backfill agent with exactly-once writes.

### E. Commerce and finance (sandboxed)
28. **Trip Saga:** book flight, then hotel, then car, with compensating rollback and exactly-once bookings.
29. Order fulfillment across sandbox APIs with idempotency keys.
30. Invoice reconciliation across thousands of line items.
31. A refund-dispute agent that waits on merchant replies.
32. A procurement negotiator: multi-round vendor emails over days.

### F. Multi-agent coordination
33. A handoff relay: structured batons between agents (the event's own example).
34. **Swarm with Leases:** a durable coordinator. Workers die and tasks are re-leased, never duplicated.
35. A CrewAI crew inside a Diagrid-durable Flow, crashed mid-crew.
36. An agent debate club: a judge agent waits on a multi-hour debate.
37. A job board where agents claim tasks with expiring leases.

### G. Personal and consumer
38. A life-admin agent (passport, DMV) that waits weeks on mail.
39. A job-application agent that runs for a week.
40. A spaced-repetition study coach with durable timers.
41. An event planner with vendor follow-up timers.
42. An insurance-claim chaser that follows up for weeks.

### H. Creative and fun
43. A durable novelist: kill it mid-chapter and it resumes in the same voice.
44. A D&D game master whose campaign survives crashes.
45. A film storyboarder that produces shot lists.
46. An agent newsroom: a reporter, editor and fact-checker pipeline.

### I. Meta and infra
47. A durability linter that flags non-deterministic workflow code.
48. **Make Any Agent Durable:** a CLI that wraps a plain agent script into a Diagrid workflow.
49. A cost guardian whose budget limits persist across restarts.
50. **Provenance Memory Graph:** Relate-backed memory where every fact links to the step that produced it.

---

## Top 10 (wow × impact × demo-ability in 3 hours)

| # | Idea | The 10-second "wow" on stage | Sponsors used | Build risk |
|---|---|---|---|---|
| **1** | **PHOENIX ARENA** (1+2+6+7+50): a durable vs naive agent race on a real research mission, with a chaos button | Hit **KILL**. The naive lane restarts from zero and its $ meter climbs. The Diagrid lane resumes at step 4/7 with **0 steps redone** and a live knowledge graph that keeps growing | Diagrid, Relate, Nasiko traces, OpenAI | Medium |
| 2 | **Phoenix Handoff** (3) | Kill the laptop worker and the cloud worker finishes the same run ID | Diagrid, Nasiko | High (deploy time) |
| 3 | **Time-Travel Debugger** (5) | Rewind a finished run to step 3, change the prompt, and fork a new timeline | Diagrid | Medium-high |
| 4 | **Due-Diligence War Room** (14) | An investor memo builds itself; kill it and it resumes, with the graph lit up | Diagrid, Relate, CrewAI | Medium |
| 5 | **Incident Commander** (12+21) | A pager fires, the agent triages and waits for human approval, survives a crash, then remediates | Diagrid, Relate | Medium |
| 6 | **Trip Saga** (28) | Kill it mid-booking: no double hotel charge, and a compensating rollback is shown | Diagrid | Medium |
| 7 | **Codebase Migration Agent** (22) | 200 files migrated; kill it at 120 and it resumes with no duplicate PR | Diagrid | Medium |
| 8 | **Swarm with Leases** (34) | Kill 3 of 5 workers and the tasks re-lease with exactly-once completion | Diagrid | Medium-high |
| 9 | **Make Any Agent Durable** (48) | One command turns a naive script into a crash-proof agent | Diagrid | High |
| 10 | **Approval that Waits** (8) | A reviewer clicks Approve after a restart and the run finishes | Diagrid | Low (but plain) |

### Recommendation: #1 PHOENIX ARENA
- It shows the *value* of durability, not just the feature: the judges watch money and time being saved live.
- It satisfies the required Diagrid proof in the first 30 seconds of the demo, then keeps impressing for 10 minutes (multiple kills, fault presets, resume diff, knowledge graph, run history).
- It is a reusable product: **"chaos-test any agent and get a durability scorecard."**
