# PHOENIX: what to say out loud (demo video, about 2½ minutes)

*Lines in italics are actions. Everything else, read it aloud.*

---

**[Open on the app at http://localhost:5173]**

> "Hi, I'm Moorthy, and this is **PHOENIX**: a chaos observatory for AI agents.
> AI agents now run long, expensive, multi-step jobs. And the processes running them crash all the time: deploys, out-of-memory kills, rate limits.
> When a normal agent crashes, it starts over from step one. It pays for every token again, and it repeats side effects, like buying the same data twice.
> PHOENIX proves an agent can survive that."

*Click **LAUNCH MISSION** (Human sign-off and Ghost Twin both ON).*

> "I'm launching a research mission. The same mission goes to two agents.
> The gold one on top runs as a **durable workflow on Diagrid**. The blue one below is a **Ghost Twin**: the same agents, with no durability.
> Here's the run ID, right here." *(point at the run ID under the title)*

*Wait until 2 to 4 stars are gold.*

> "Each star is one step. The planner split the mission, and three scouts went out in parallel. Each scout **buys a dataset**, a real paid action.
> These gold stars are completed steps."

*Press **K** (KILL WORKER).*

> "Now I'm killing the worker. SIGKILL, mid-thought, no warning."
> *(overlay appears)* "Both workers are dead."

*Wait for the resurrect.*

> "A few seconds later, PHOENIX brings the worker back.
> Look: it's the **same run ID**, and it **picks up exactly where it stopped**. The finished steps are marked **REUSED**. Nothing is done twice.
> The ghost, meanwhile, went **back to zero** and is starting over."

*Click the **Ledger** tab.*

> "This is the proof. Every step shows which process ran it. The first steps ran on one process ID, the rest on a new one, and **zero steps were redone**."

*When the Critic rejects round 1, click the **Critic** tab (optional).*

> "These are real agents. The critic rejected the first draft at 7 out of 10, and the writer fixed it."

*When the **Human sign-off** card appears:*

> "Now it's waiting for a human to approve. Watch: I'll **kill it again while it's waiting**."

*Press **K**, wait for the resurrect, then click **Approve & publish**.*

> "It came back, it was still waiting for me, and I approve. It publishes, exactly once."

*Click the **Score** tab.*

> "Final scorecard: **grade S**. Zero steps redone, duplicate charges prevented, and money saved compared to the ghost, which had to buy its data twice."

*Optional: switch to the Diagrid console tab (Workflows → the run).*

> "And this is Diagrid's own console showing the same run: the parallel scouts, the retries, and **completed**."

> "PHOENIX: chaos-test any AI agent. **Agents that won't quit.** Thanks!"

---

## The 15-second version (if you're short on time)

> "PHOENIX runs a team of AI agents on Diagrid. I'm killing it mid-task. *(press K)*
> It comes back on the same run and continues; zero work redone. The ghost without durability starts over and pays twice.
> Agents that won't quit."
