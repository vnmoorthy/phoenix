"""PHOENIX benchmark: naive baseline (Ghost Twin) vs durable (Diagrid) under failure.

Each mission runs on both lanes at once: the same crew, the same model, the same mission.
  * control:  no failure injected
  * kill:     SIGKILL both workers mid-mission (once the Analyst step has started)

Usage (API must be running on :8000):
  uv run python scripts/benchmark.py --control 1 --kills 3
  uv run python scripts/benchmark.py --report-only RUN_ID [RUN_ID ...]
Writes ../BENCHMARK.md and data/benchmark.json.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import phoenix.env  # noqa: E402,F401
from phoenix import store  # noqa: E402
from phoenix.env import MODEL  # noqa: E402

API = "http://127.0.0.1:8000"
c = httpx.Client(base_url=API, timeout=60)


def wait_ready(t=180):
    t0 = time.time()
    while time.time() - t0 < t:
        s = c.get("/api/status").json()
        if s["workers"]["durable"]["ready"] and s["workers"]["ghost"]["ready"]:
            return
        time.sleep(1)
    raise SystemExit("workers not ready")


def lane_stats(rid: str, lane: str) -> dict:
    run = store.get_run(rid)
    ex = store.q("SELECT step, status, tokens, cost, generation FROM executions WHERE run_id=? AND lane=?", (rid, lane))
    done = [e for e in ex if e["status"] == "done"]
    unique = {e["step"] for e in done}
    buys = store.q("SELECT deduped, amount FROM purchases WHERE run_id=? AND lane=?", (rid, lane))
    charged = [b for b in buys if not b["deduped"]]
    pubs = store.q1("SELECT COUNT(*) AS n FROM outbox WHERE run_id=? AND lane=?", (rid, lane))["n"]
    llm_cost = sum(e["cost"] or 0 for e in ex)
    data_cost = sum(b["amount"] or 0 for b in charged)
    return {
        "status": run["status"],
        "step_executions": len(done),
        "unique_steps": len(unique),
        "redone_steps": len(done) - len(unique),
        "llm_calls": len([e for e in ex if e["step"] not in ("approval", "publish") and e["status"] in ("done", "failed", "running")]),
        "tokens": int(sum(e["tokens"] or 0 for e in ex)),
        "llm_cost": round(llm_cost, 4),
        "paid_purchases": len(charged),
        "duplicate_purchases": max(0, len(charged) - 3),
        "duplicate_publishes": max(0, pubs - 1),
        "total_cost": round(llm_cost + data_cost, 4),
        "wall_secs": round((run.get("finished_at") or time.time()) - run["created_at"], 1),
    }


def run_one(kind: str) -> str:
    wait_ready()
    tmpl = c.get("/api/templates").json()[0]
    r = c.post("/api/missions", json={"mission": tmpl["mission"], "template": tmpl["id"], "require_approval": False, "ghost": True})
    r.raise_for_status()
    rid = r.json()["durable_run_id"]
    gid = r.json()["ghost_run_id"]
    print(f"[{kind}] {rid}", flush=True)
    t0 = time.time()
    killed = kind == "control"
    while True:
        d = store.get_run(rid)
        g = store.get_run(gid)
        if not killed:
            started = store.q1("SELECT id FROM executions WHERE run_id=? AND lane='durable' AND step='analyze'", (rid,))
            if started:
                time.sleep(1.5)
                msg = c.post("/api/chaos", json={"kind": "kill"}).json()["message"]
                print(f"   KILL at {time.time() - t0:.0f}s: {msg}", flush=True)
                killed = True
        if d["status"] in ("completed", "failed") and g["status"] in ("completed", "failed"):
            break
        if time.time() - t0 > 600:
            print("   timeout", flush=True)
            break
        time.sleep(1)
    print(f"   done in {time.time() - t0:.0f}s", flush=True)
    return rid


def pct(a, b):
    return f"{(a - b) / b * 100:+.0f}%" if b else "n/a"


def report(rows: list[dict]) -> str:
    out = ["# PHOENIX benchmark: naive baseline vs durable (Diagrid)", "",
           f"Same crew, same mission, same model (`{MODEL}`), run side by side on real infrastructure. "
           "The **baseline** is the Ghost Twin: a plain agent loop with in-process retries, no durable state and no "
           "idempotency keys. **PHOENIX** is the same crew as a Dapr workflow on Diagrid Catalyst, with "
           "RetryPolicies and idempotency keys. *control* = no failure; *kill* = both workers SIGKILLed once, mid-mission "
           "(right after the Analyst step starts). Costs: LLM tokens at list price plus sandbox dataset purchases ($0.50 each).",
           "", "## Per run", "",
           "| Run | Scenario | Lane | Completed | Step executions (11 needed) | Redone steps | LLM calls | Tokens | Duplicate charges | Total $ |",
           "|---|---|---|---|---|---|---|---|---|---|"]
    agg = {"ghost": {}, "durable": {}}
    for r in rows:
        for lane, label in (("ghost", "Baseline (naive)"), ("durable", "**PHOENIX (durable)**")):
            s = r[lane]
            out.append(f"| `{r['run']}` | {r['kind']} | {label} | {'✅' if s['status'] == 'completed' else '❌'} | "
                       f"{s['step_executions']} | {s['redone_steps']} | {s['llm_calls']} | {s['tokens']:,} | "
                       f"{s['duplicate_purchases'] + s['duplicate_publishes']} | ${s['total_cost']:.2f} |")
            if r["kind"] == "kill":
                a = agg[lane]
                for k in ("step_executions", "redone_steps", "llm_calls", "tokens", "duplicate_purchases", "total_cost", "llm_cost"):
                    a[k] = a.get(k, 0) + s[k]
                a["n"] = a.get("n", 0) + 1
                a["completed"] = a.get("completed", 0) + (s["status"] == "completed")
    g, d = agg["ghost"], agg["durable"]
    if g and d:
        n = d["n"]
        out += ["", f"## Under failure: totals across {n} killed mission(s)", "",
                "| Metric | Baseline (naive) | PHOENIX (durable) | Change |", "|---|---|---|---|",
                f"| Missions completed | {g['completed']}/{n} | {d['completed']}/{n} | |",
                f"| Steps redone after the crash | {g['redone_steps']} | **{d['redone_steps']}** | {pct(d['redone_steps'], g['redone_steps'])} |",
                f"| Step executions | {g['step_executions']} | {d['step_executions']} | {pct(d['step_executions'], g['step_executions'])} |",
                f"| LLM calls | {g['llm_calls']} | {d['llm_calls']} | {pct(d['llm_calls'], g['llm_calls'])} |",
                f"| Tokens | {g['tokens']:,} | {d['tokens']:,} | {pct(d['tokens'], g['tokens'])} |",
                f"| Duplicate paid side effects | {g['duplicate_purchases']} | **{d['duplicate_purchases']}** | {pct(d['duplicate_purchases'], g['duplicate_purchases'])} |",
                f"| Total cost (LLM + data) | ${g['total_cost']:.2f} | **${d['total_cost']:.2f}** | {pct(d['total_cost'], g['total_cost'])} |"]
    out += ["", "## Techniques that produce the difference", "",
            "1. **Durable orchestration (Diagrid Catalyst / Dapr Workflows):** every step is an activity whose result is checkpointed in the workflow history. After a SIGKILL the new worker replays the history, so finished steps return instantly instead of re-running.",
            "2. **Retry policies on every activity:** 6 attempts with exponential backoff absorb 429s, poison responses and the step that was in flight at the crash.",
            "3. **Idempotency keys on side effects:** `{run}:{step}:dataset` and `{run}:publish`, so a redelivered activity can't charge twice.",
            "4. **Idempotent graph writes:** Cypher `MERGE` into Relate (Neo4j), so re-running the Analyst can't duplicate nodes.",
            "5. **Deterministic orchestrator + fan-out:** `when_all` over the 3 scouts, each checkpointed individually.",
            "", "Reproduce: `cd backend && uv run python scripts/benchmark.py --control 1 --kills 3`"]
    return "\n".join(out) + "\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--control", type=int, default=1)
    ap.add_argument("--kills", type=int, default=3)
    ap.add_argument("--report-only", nargs="*")
    a = ap.parse_args()
    plan = []
    if a.report_only:
        plan = [(rid, "kill" if store.q("SELECT id FROM kills WHERE ts>=? AND ts<=?", (store.get_run(rid)["created_at"], store.get_run(rid).get("finished_at") or time.time())) else "control") for rid in a.report_only]
    else:
        for _ in range(a.control):
            plan.append((run_one("control"), "control"))
        for _ in range(a.kills):
            plan.append((run_one("kill"), "kill"))
    rows = []
    for rid, kind in plan:
        gid = store.get_run(rid)["twin_id"]
        rows.append({"run": rid, "kind": kind, "durable": lane_stats(rid, "durable"), "ghost": lane_stats(gid, "ghost")})
    md = report(rows)
    root = Path(__file__).resolve().parent.parent.parent
    (root / "BENCHMARK.md").write_text(md)
    (Path(phoenix.env.DATA) / "benchmark.json").write_text(json.dumps(rows, indent=2))
    print(md)


if __name__ == "__main__":
    main()
