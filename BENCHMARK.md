# PHOENIX benchmark: naive baseline vs durable (Diagrid)

Same crew, same mission, same model (`gpt-6.3-astra`), run side by side on real infrastructure. The **baseline** is the Ghost Twin: a plain agent loop with in-process retries, no durable state and no idempotency keys. **PHOENIX** is the same crew as a Dapr workflow on Diagrid Catalyst, with RetryPolicies and idempotency keys. *control* = no failure; *kill* = both workers SIGKILLed once, mid-mission (right after the Analyst step starts). Costs: LLM tokens at list price plus sandbox dataset purchases ($0.50 each).

## Per run

| Run | Scenario | Lane | Completed | Step executions (11 needed) | Redone steps | LLM calls | Tokens | Duplicate charges | Total $ |
|---|---|---|---|---|---|---|---|---|---|
| `phx-8e2438f2` | control | Baseline (naive) | ✅ | 11 | 0 | 10 | 7,611 | 0 | $1.68 |
| `phx-8e2438f2` | control | **PHOENIX (durable)** | ✅ | 11 | 0 | 10 | 7,770 | 0 | $1.68 |
| `phx-b15b3afb` | kill | Baseline (naive) | ✅ | 13 | 2 | 13 | 8,101 | 2 | $2.69 |
| `phx-b15b3afb` | kill | **PHOENIX (durable)** | ✅ | 11 | 0 | 11 | 7,784 | 0 | $1.69 |
| `phx-a83bfdb5` | kill | Baseline (naive) | ✅ | 13 | 2 | 13 | 8,471 | 2 | $2.71 |
| `phx-a83bfdb5` | kill | **PHOENIX (durable)** | ✅ | 11 | 0 | 11 | 7,381 | 0 | $1.67 |
| `phx-b646b278` | kill | Baseline (naive) | ✅ | 13 | 2 | 13 | 8,451 | 2 | $2.71 |
| `phx-b646b278` | kill | **PHOENIX (durable)** | ✅ | 11 | 0 | 11 | 7,753 | 0 | $1.68 |

## Under failure: totals across 3 killed mission(s)

| Metric | Baseline (naive) | PHOENIX (durable) | Change |
|---|---|---|---|
| Missions completed | 3/3 | 3/3 | |
| Steps redone after the crash | 6 | **0** | -100% |
| Step executions | 39 | 33 | -15% |
| LLM calls | 39 | 33 | -15% |
| Tokens | 25,023 | 22,918 | -8% |
| Duplicate paid side effects | 6 | **0** | -100% |
| Total cost (LLM + data) | $8.11 | **$5.04** | -38% |

## Techniques that produce the difference

1. **Durable orchestration (Diagrid Catalyst / Dapr Workflows):** every step is an activity whose result is checkpointed in the workflow history. After a SIGKILL the new worker replays the history, so finished steps return instantly instead of re-running.
2. **Retry policies on every activity:** 6 attempts with exponential backoff absorb 429s, poison responses and the step that was in flight at the crash.
3. **Idempotency keys on side effects:** `{run}:{step}:dataset` and `{run}:publish`, so a redelivered activity can't charge twice.
4. **Idempotent graph writes:** Cypher `MERGE` into Relate (Neo4j), so re-running the Analyst can't duplicate nodes.
5. **Deterministic orchestrator + fan-out:** `when_all` over the 3 scouts, each checkpointed individually.

Reproduce: `cd backend && uv run python scripts/benchmark.py --control 1 --kills 3`
