# 10 Product Concepts: Durable Agents Hack Day

Every concept is a **full product** with 12–15 working features, a distinct **3D visual identity** (Three.js / React-Three-Fiber in the browser, plus Blender-rendered hero assets), and **Diagrid durable execution at its core**.

**Shared engine (built once, under every concept):** a Diagrid Catalyst workflow worker; a process supervisor that can SIGKILL and resurrect the worker; chaos presets; a live event stream (SSE) to the UI; and a resume ledger that proves which steps were *reused* and which were *redone*.

**Hard constraints:** submission at 4:30 PM PST today (~2h45m of build time). Diagrid is required: interrupt a run after visible progress, then show the *same run* finish. Optional sponsor tools: CrewAI, Relate by Neo4j (graph memory), Nasiko (hosting + traces).

---

## 1. PHOENIX: Chaos Observatory for AI Agents
*"Chaos-test any AI agent. Watch it die. Watch it rise."*
**Visual:** a deep-space observatory. Each workflow step is a star that ignites in a 3D constellation. A KILL shatters the constellation into embers, and a Blender-rendered phoenix rises as the worker resurrects and the constellation re-forms exactly where it stopped.
**Features:**
1. Mission launcher with templates (market research brief, competitor teardown, incident postmortem)
2. A 5-agent crew (Planner, Scout, Analyst, Writer, Critic) running as a durable Diagrid workflow
3. A live 3D constellation, one star per step, colour-coded by state
4. A big red **KILL** button that SIGKILLs the worker mid-thought
5. A supervisor that auto-resurrects the worker, with a resume countdown
6. **Ghost Twin:** a naive, non-durable copy of the same agent racing in parallel, restarting from zero on every kill
7. A live **$ / token / time burn meter** for both lanes, plus a "money saved by durability" counter
8. Chaos presets: process kill, LLM 429 storm, network partition, slow-tool timeout, poison step (activity retries)
9. **Resume Diff:** a ledger of reused vs redone steps, proving 0 duplicated side effects (idempotency keys)
10. **Human approval gate:** the Critic pauses for human sign-off (a durable external event) and survives a kill while waiting
11. A live knowledge graph (Relate/Neo4j): every fact the crew learns becomes a node linked to the step that produced it (provenance)
12. A **time scrubber** to replay the run's history step by step after it finishes
13. A **Durability Scorecard:** recovery time, steps reused, $ saved, and a shareable certificate
14. Run history with all past runs and their kill/resume events
15. A trace link per step (Nasiko-style spans)

## 2. ATLAS: Durable Due-Diligence War Room
*"An investment memo that writes itself and survives anything."*
**Visual:** a 3D holographic globe and a company relationship graph orbiting it (investors, competitors, founders), lighting up as the agents discover them.
**Features:** company input; a 6-analyst crew (market, product, team, financials, risks, comps); parallel fan-out/fan-in workflow; a live 3D relationship graph (Relate); a memo assembling section by section; kill mid-memo with resume; an analyst confidence meter; partner approval gate; red-flag detector; source citations; memo PDF export; comparison mode (2 companies); run history; cost meter.

## 3. SENTINEL: Self-Healing Incident Commander
*"Your 3 AM on-call that never drops the pager."*
**Visual:** a 3D city skyline of microservices. The incident spreads as red fire across buildings, and the agent's fixes "extinguish" them.
**Features:** a synthetic incident generator; an alert storm; a triage agent querying the service-dependency graph (Relate); blast-radius visualization; runbook retrieval; hypothesis ranking; human approve-to-remediate gate; a remediation saga with rollback; kill the commander mid-incident, then resume; a live incident timeline; an auto-written postmortem; MTTR clock; Slack-style war-room feed; replay.

## 4. ODYSSEY: Crash-Proof Travel Concierge
*"Book a 5-city trip. Pull the plug mid-booking. Pay exactly once."*
**Visual:** a 3D Earth with flight arcs drawn as each leg books, and hotels popping up as pins.
**Features:** a natural-language trip request; a planner agent; a multi-leg booking **saga** (flights, hotels, cars) against sandbox APIs; idempotency keys (no double charges); compensation/rollback when a leg fails; a durable price-watch timer; a traveler approval gate; kill mid-saga with resume; a live ledger of charges; itinerary PDF; budget guardrails; a disruption simulator (cancelled flight → re-plan); run history.

## 5. CHRONOS: Multiverse Time-Travel Debugger for Agents
*"Git for agent runs. Rewind, fork, compare timelines."*
**Visual:** a 3D branching multiverse tree. Each run is a glowing timeline, and forks split off like branches of light.
**Features:** record every step (inputs, outputs, prompts); scrub any run; **fork from step N** with an edited prompt or model; side-by-side timeline diff; outcome comparison scoring; kill and resume inside any branch; a deterministic replay check; cost per branch; "what-if" model swap; annotations; share a timeline link; history browser; export.

## 6. HIVE: Durable Agent Swarm
*"Kill 3 of 5 workers. Every task still finishes exactly once."*
**Visual:** a 3D honeycomb. Worker bees carry glowing tasks between cells, and a dead bee falls while its task flies to another bee.
**Features:** a 100-document map-reduce mission; a coordinator workflow; worker leases; kill random workers; lease expiry and re-assignment; exactly-once completion proof; throughput meter; a heat-map of the swarm; scale workers up and down live; poison-task quarantine; final synthesized report; cost meter; replay.

## 7. FORGE: Durable Codebase Migration Fleet
*"Migrate 500 files. Crash at file 312. Zero duplicate PRs."*
**Visual:** the repo as a 3D city of files. Buildings turn from rust to steel as each one is migrated.
**Features:** repo import; migration recipe (e.g. Python 2→3, JS→TS); per-file durable activities; test-run gating; kill mid-fleet with resume; idempotent PR creation; diff viewer; failure triage; human review gate; progress city; cost meter; migration report; replay.

## 8. NEWSROOM 24: An Autonomous Durable Newsroom
*"A newspaper staffed by agents that never misses an edition."*
**Visual:** a 3D printing press. Pages assemble in mid-air and the front page "prints" live.
**Features:** a beat assignment; reporter agents researching stories; an editor agent; a fact-checker with citations; an editor-in-chief approval gate; kill the press mid-edition with resume; a live front-page layout; story knowledge graph; corrections workflow; scheduled editions (durable timers); archive; cost meter; replay.

## 9. GENESIS: Idea-to-Startup Agent Factory
*"Type an idea. Get a startup kit. Pull the plug halfway; it finishes anyway."*
**Visual:** a 3D factory assembly line. Each station (market, brand, product, landing page, deck) builds a glowing artifact on a conveyor.
**Features:** idea input; market sizing agent; competitor scout; brand and name generator; product spec writer; landing-page generator (live preview); pitch outline; financial sketch; founder approval gate; kill mid-factory with resume; a startup knowledge graph; export kit (ZIP/PDF); cost meter; history.

## 10. AEGIS: Durable Contract Negotiation Desk
*"Multi-round negotiations that span days and survive every restart."*
**Visual:** a 3D chessboard. Each clause is a piece, and moves animate as the agents negotiate.
**Features:** contract upload; clause extraction; risk scoring; a counter-party agent simulator; multi-round negotiation with durable timers; counsel approval gate; kill mid-round with resume; redline diff view; clause knowledge graph; negotiation timeline; final contract export; cost meter; replay.
