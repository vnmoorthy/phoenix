# Judge Panel Results

8 judge agents (durable-execution architect, platform product lead, developer advocate, agent-framework lead, graph-DB advocate, observability lead, VC/product, design/UX) scored all 10 concepts 1-10 on 9 metrics. **Bold** = best in that metric.

| Rank | Concept | Wow | Durability | Tech | Sponsors | Impact | Visual | Demo | Feasible | Original | **Overall** | Top-pick votes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1. PHOENIX | **9.1** | **9.8** | 7.8 | **8.0** | 6.6 | **9.1** | 6.8 | 4.4 | 7.5 | **7.67** | 6 |
| 2 | 3. SENTINEL | 7.9 | 7.2 | 8.2 | 7.8 | **8.5** | 8.0 | 5.6 | 4.1 | 5.9 | **7.03** | 1 |
| 3 | 4. ODYSSEY | 7.2 | 8.8 | **8.4** | 5.8 | 7.1 | 8.4 | 6.8 | 5.2 | 5.0 | **6.96** | 1 |
| 4 | 6. HIVE | 7.8 | 8.0 | 6.9 | 5.1 | 5.4 | 8.1 | **6.9** | **5.6** | 6.0 | **6.64** | 0 |
| 5 | 5. CHRONOS | 7.1 | 6.0 | 7.8 | 6.0 | 7.1 | 7.6 | 4.4 | 3.2 | **8.1** | **6.38** | 0 |
| 6 | 2. ATLAS | 6.6 | 5.9 | 6.4 | 6.8 | 7.2 | 7.5 | 5.5 | 4.4 | 4.4 | **6.07** | 0 |
| 7 | 7. FORGE | 6.2 | 7.9 | 7.4 | 5.2 | 8.0 | 7.0 | 4.4 | 3.2 | 4.9 | **6.03** | 0 |
| 8 | 10. AEGIS | 5.5 | 6.6 | 7.0 | 6.0 | 7.2 | 6.0 | 5.1 | 4.1 | 6.5 | **6.01** | 0 |
| 9 | 8. NEWSROOM 24 | 6.4 | 5.5 | 5.4 | 5.6 | 4.6 | 7.2 | 5.9 | 4.8 | 5.9 | **5.69** | 0 |
| 10 | 9. GENESIS | 6.2 | 5.9 | 4.6 | 5.1 | 5.2 | 7.2 | 6.6 | 5.5 | 3.1 | **5.51** | 0 |


## Best per metric

- **Wow**: PHOENIX (9.1)
- **Durability**: PHOENIX (9.8)
- **Tech**: ODYSSEY (8.4)
- **Sponsors**: PHOENIX (8.0)
- **Impact**: SENTINEL (8.5)
- **Visual**: PHOENIX (9.1)
- **Demo**: HIVE (6.9)
- **Feasible**: HIVE (5.6)
- **Original**: CHRONOS (8.1)

## Each judge's verdict

### DURABLE-EXECUTION ARCHITECT
- **Top pick:** ODYSSEY. ODYSSEY makes durability load-bearing: a booking saga with idempotency keys and compensation has real side effects, so the proof (pay exactly once after a kill, versus a visible double charge from a naive retry) is crisp and honest. It is also the most buildable of the semantically rich concepts, since sandbox APIs can be mocked deterministically.
- **Make it win:** Add a split-screen 'naive retry' lane that double-charges on the same kill, backed by a Dapr-history-derived ledger showing which booking activities were replayed from history and which were executed fresh. Cut price-watch, PDF and disruption re-planning to protect the saga, plus one forced-failure compensation run.

### Multi-Agent Framework Lead (CrewAI)
- **Top pick:** PHOENIX. Phoenix is the one concept where the interrupt-then-same-run-resumes proof is the product, and it carries a role-based crew with a Critic and a human gate. The Ghost Twin turns the durability argument into something judges see rather than read.
- **Make it win:** Cut to about 6 features (crew, kill, resume diff, Ghost Twin, approval gate, one chaos preset) and make the Critic really reject the Writer's draft and force a second round, as a CrewAI Flow with @persist inside the Diagrid workflow. Then the crew is real collaboration and the build fits the time.

### Design & UX Lead
- **Top pick:** PHOENIX. PHOENIX has the best metaphor for the one thing judges must see: the constellation shatters on KILL and re-forms at the same stars, and the Ghost Twin lane makes the cost of non-durability visible from the back of the room. It also gives the strongest 60-second stage moment of the ten.
- **Make it win:** Cut to a ruthless core: constellation, KILL, auto-resurrect, Ghost Twin race with one burn meter, and a reused-vs-redone ledger, with the graph, scrubber and extra chaos presets as stretch goals. Pre-render the phoenix and rehearse one scripted kill at a fixed step so the shatter and re-form land every time.

### DEVREL (starter-repo author)
- **Top pick:** PHOENIX. Phoenix makes the required criterion the entire show: kill, constellation shatters, same run re-forms, with a Ghost Twin losing the race as proof. A judge grasps it in 30 seconds and it needs no external APIs beyond the LLM.
- **Make it win:** Ruthlessly cut to a 5-step crew, constellation, KILL, Ghost Twin race and Resume Diff ledger, and pre-record a fallback video of the kill/resume. Defer graph, scrubber, scorecard and chaos presets beyond process-kill and 429 until the core is rehearsed 5 times.

### Graph Database Advocate
- **Top pick:** SENTINEL. Sentinel is the only concept where the dependency graph is the decision engine: Cypher computes blast radius, root-cause paths and safe remediation order, and the memory survives the kill. It also pairs a saga, approval gate and kill/resume naturally with Diagrid.
- **Make it win:** Make a single Cypher query visibly drive the agent (blast radius to remediation order), display the query on screen, and show the graph and triage state still intact after the SIGKILL, with the resumed run reusing it.

### Agent Observability & Hosting Lead (Nasiko)
- **Top pick:** PHOENIX. PHOENIX is the only concept where inspectability is the product: resume ledger, per-step traces, retry and 429 chaos, and cost burn, all tied to the durable run. That is exactly what Nasiko and Diagrid judges want to see.
- **Make it win:** Cut to the core (5-agent crew, 3D constellation, KILL, resume ledger, Ghost Twin cost meter, one poison-step retry) and wire one real Nasiko-hosted trace per step that carries the Diagrid workflow instance ID, so a failed or retried tool call is visible in both systems.

### Platform product lead (Diagrid)
- **Top pick:** PHOENIX. PHOENIX sells durable execution itself rather than one vertical: kill, resurrect, a reused-versus-redone ledger and a dollars-saved counter against the naive twin. It is a demo I would put on the Diagrid homepage and in a keynote.
- **Make it win:** Cut scope hard to a thin vertical: one crew, KILL, auto-resurrect, Ghost Twin race with the $ counter, and the Resume Diff ledger, polished to be bulletproof. Pre-record a fallback of the kill and resume, and drop the scrubber, certificate and extra chaos presets.

### Early-stage VC & Product
- **Top pick:** PHOENIX. PHOENIX has the strongest name, the most retellable demo moment, and a dollar-denominated proof (Ghost Twin race plus money saved) that makes durability feel like a buying reason. Its buyer is anyone shipping agents to production, and it is the only concept where the kill is the product rather than a stunt.
- **Make it win:** Cut to the core and make it flawless: the 5-step crew, the live 3D constellation, KILL with auto-resurrect, the Ghost Twin race and the $ saved counter, and drop the other features. Open the pitch with a single line of buyer pain, such as 'agents fail 3 steps from the end and burn your money, here is the proof it doesn't'.


## What the judges said about the top 4

### PHOENIX
- *DURABLE-EXECUTION ARCHITECT*: 👍 The Ghost Twin plus Resume Diff directly answers 'a naive retry would look the same', with a reused-vs-redone ledger and a kill during a durable approval wait. 👎 The crew is generic LLM steps whose side effects are not real, so idempotency is asserted rather than demonstrated, and 15 features is far beyond 2h45m.
- *Multi-Agent Framework Lead (CrewAI)*: 👍 Planner/Scout/Analyst/Writer/Critic roles with a Critic gate and human approval, plus a Ghost Twin that makes the value of durability visible; CrewAI Flow with @persist maps naturally onto it. 👎 15 features in 2h45m is not buildable, and the crew risks being five sequential LLM calls unless the Critic actually sends work back to the Writer.
- *Design & UX Lead*: 👍 Stars-as-steps with shatter and re-form is the clearest kill-to-resume metaphor on the list, and the Ghost Twin lane makes the value of durability visible side by side from across the room. 👎 15 features and a Blender phoenix is far too much for 2h45m; the risk is a pretty constellation with a half-built ghost lane and ledger.
- *DEVREL (starter-repo author)*: 👍 The Ghost Twin racing a non-durable copy makes the durability story graspable in 30 seconds, and the kill button is the demo. 👎 15 features is wildly over-scoped for 2h45m; it must be cut to constellation + kill + ghost twin + resume ledger or it ships half-working.
- *Graph Database Advocate*: 👍 Provenance graph (fact -> producing step) is a real graph use and the constellation maps naturally onto it. 👎 The graph is one feature of 15 and is mostly write-only provenance, not queried to drive decisions; scope is huge.
- *Agent Observability & Hosting Lead (Na*: 👍 It is observability-first: a resume ledger of reused vs redone steps, per-step trace links, retry/429/poison-step chaos and a burn meter, all tied to one durable run, which is exactly the Nasiko-to-Diagrid story. 👎 15 features in 2h45m is not buildable; the Ghost Twin, scrubber, scorecard and graph must be cut hard, and 'Nasiko-style spans' is decorative unless real Nasiko traces are wired in.
- *Platform product lead (Diagrid)*: 👍 The Ghost Twin versus durable lane with a live dollars-saved counter is the single clearest pitch for why durable execution matters for agents, and it works on any agent. 👎 15 features in under 3 hours is a lot; the phoenix and constellation spectacle risks eating time needed for the reliable kill, resume and ledger path.
- *Early-stage VC & Product*: 👍 Memorable name, a retellable moment (kill, phoenix rises), and the Ghost Twin race with a 'money saved' counter turns durability into a dollar figure a buyer understands. 👎 The scope is 15 features, so it will ship thin; and 'chaos testing for agents' is a tool for builders, a narrow buyer, unless the pitch frames it as agent-reliability insurance.

### SENTINEL
- *DURABLE-EXECUTION ARCHITECT*: 👍 A remediation saga with rollback, a human approve-to-remediate external event and a dependency graph make durability load-bearing, since a half-applied remediation is dangerous. 👎 Triage, hypothesis ranking, runbook retrieval, postmortem and the war-room feed are a huge surface for one dev, and the incident-commander space is crowded.
- *Multi-Agent Framework Lead (CrewAI)*: 👍 The remediation saga with rollback, the human approval gate and the service-dependency graph make real durable-workflow engineering, and the hypothesis ranking could be a real agent debate. 👎 It needs a synthetic incident world, a city 3D scene and a saga, which is too much; the agents tend to be one triage call plus scripted fixes.
- *Design & UX Lead*: 👍 Fire spreading and extinguishing across a skyline is instantly legible, and the blast radius doubles as the graph view. 👎 A city plus alert storm plus saga rollback plus postmortem is a huge build, and the durability moment (commander killed) has no clear visual of its own.
- *DEVREL (starter-repo author)*: 👍 Remediation saga with rollback plus approval gate is genuine durable-workflow engineering with clear market pull. 👎 Synthetic incidents plus a city skyline plus a dependency graph is a lot of surface; the durability moment gets buried in the story.
- *Graph Database Advocate*: 👍 Service-dependency graph queried with Cypher for blast radius, root-cause paths and remediation ordering drives real decisions, and the saga with rollback and human gate pairs perfectly with Diagrid. 👎 Needs a convincing synthetic topology and the graph must persist across the kill to prove memory survives restarts; many features to wire up.
- *Agent Observability & Hosting Lead (Na*: 👍 Incident timeline, MTTR clock, saga with rollback and an auto-postmortem make agent actions auditable, and ops is a real market. 👎 It needs a synthetic incident world plus a saga plus a graph, and observability here is about the incident, not the agent's own failed or retried tool calls.
- *Platform product lead (Diagrid)*: 👍 An on-call agent that cannot drop a paged incident with a remediation saga and rollback maps directly to enterprise pain that buyers recognise. 👎 The synthetic incident world, service graph and city visuals are a lot of scaffolding, and it crowds out the durability proof.
- *Early-stage VC & Product*: 👍 On-call and incident response has a real buyer with budget and a clear metric (MTTR); a pager that never drops reads as a strong product line and the Neo4j dependency graph is a natural fit. 👎 It needs a synthetic incident and a saga with rollback to look credible, and incident agents are a crowded category (incident.io, Rootly), so it will look like a mock.

### ODYSSEY
- *DURABLE-EXECUTION ARCHITECT*: 👍 A multi-leg booking saga with idempotency keys, compensation and a charges ledger gives an unambiguous proof: kill mid-saga, resume, pay exactly once, where a naive retry visibly double-charges. 👎 Travel booking is a familiar hackathon theme, and the price-watch timer, PDF and disruption re-planner should be cut to keep the saga core tight.
- *Multi-Agent Framework Lead (CrewAI)*: 👍 Saga plus idempotency keys and 'pay exactly once' is the clearest Dapr durability story. 👎 It is one planner agent and mock APIs, so there is almost no multi-agent value, and travel booking is a stock hackathon idea.
- *Design & UX Lead*: 👍 Flight arcs drawing as each leg books gives clean progress, and the pay-exactly-once charge ledger makes idempotency easy to see. 👎 Sandbox booking APIs are mock work that adds no insight, and travel concierge is a well-worn hackathon idea.
- *DEVREL (starter-repo author)*: 👍 'Pay exactly once' is a perfect one-line proof of idempotency and the saga is textbook Dapr. 👎 Travel booking is a very common hackathon pitch, and the sandbox APIs are mock work that adds nothing but time.
- *Graph Database Advocate*: 👍 Saga with idempotency keys is the classic durable showcase. 👎 Almost no natural graph; Relate would be decorative, and travel booking is a common event example.
- *Agent Observability & Hosting Lead (Na*: 👍 A live ledger of charges with idempotency keys is a clear, auditable pay-exactly-once proof. 👎 It is a cliched travel-booking demo, and the sponsor tools (Nasiko, CrewAI) are barely used.
- *Platform product lead (Diagrid)*: 👍 Pull the plug mid-booking and pay exactly once is a one-sentence story anyone understands, and it shows sagas, idempotency and compensation, which are Dapr strengths. 👎 Travel is a familiar demo domain, and the sandbox APIs have to be faked convincingly.
- *Early-stage VC & Product*: 👍 'Pull the plug mid-booking, pay exactly once' is the single most retellable demo line, and sagas plus idempotency show durability in terms everyone gets. 👎 Travel booking is a graveyard category for startups, and sandbox APIs are mocks, so the buyer story is weak.

### HIVE
- *DURABLE-EXECUTION ARCHITECT*: 👍 Fan-out with an exactly-once completion proof is a good fit for durable activities and the visual metaphor is strong. 👎 Worker leases and re-assignment are your own scheduler layered over Dapr, which already retries activities, so the lease story partly duplicates the engine and is partly decorative.
- *Multi-Agent Framework Lead (CrewAI)*: 👍 Killing workers while tasks still complete exactly once is easy to understand and to verify. 👎 These are workers, not reasoning agents: it is fan-out of identical LLM calls and has nothing for CrewAI.
- *Design & UX Lead*: 👍 A falling bee with its task flying to another bee shows reassignment at a glance, and the simple honeycomb grid is cheap to build as instanced meshes. 👎 The bee metaphor is cute but the use case (100-document map-reduce) is thin, and it needs many workers running reliably.
- *DEVREL (starter-repo author)*: 👍 Kill three bees, tasks reassign, exactly-once finishes is a visceral and rehearsable demo with no external API dependence. 👎 Leases and swarm are a tidy narrative but the task payload (100 docs) is boring and impact is thin.
- *Graph Database Advocate*: 👍 Kill workers and tasks reassign exactly once is easy to understand. 👎 No graph relationships at all; Relate and Nasiko would be bolt-ons.
- *Agent Observability & Hosting Lead (Na*: 👍 The throughput meter, swarm heat-map and exactly-once proof give real operational visibility into a fleet. 👎 Multi-process worker leases add complexity, and per-agent reasoning traces are absent.
- *Platform product lead (Diagrid)*: 👍 Killing workers while tasks still finish exactly once is a visceral picture of durability with lease reassignment, and it is cheap to build. 👎 It reads as a distributed-systems demo more than an AI agent story, with limited enterprise pull.
- *Early-stage VC & Product*: 👍 'Kill 3 of 5 workers, every task finishes exactly once' is a clean visceral proof with an easy 3D metaphor. 👎 It is infrastructure with no customer: nobody pays for a swarm of bees, and Neo4j and CrewAI are barely used.
