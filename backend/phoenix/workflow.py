"""The durable lane: the PHOENIX mission as a Dapr Workflow on Diagrid Catalyst.

The orchestrator is deterministic (no I/O, no clocks); every step is an
activity. Catalyst stores each completed activity's output in the workflow
history, so when the worker is SIGKILLed and comes back, the orchestrator
replays from history: completed steps return their recorded output instantly
and only the remaining steps execute. The workflow instance ID is the run ID.
"""
from __future__ import annotations

from datetime import timedelta

from . import env  # noqa: F401  (load .env before the Dapr SDK)

import dapr.ext.workflow as wf  # noqa: E402

from . import crew, store  # noqa: E402

wfr = wf.WorkflowRuntime()

RETRY = wf.RetryPolicy(first_retry_interval=timedelta(seconds=1), max_number_of_attempts=6,
                       backoff_coefficient=1.6, max_retry_interval=timedelta(seconds=8))
LANE = "durable"


def _run(step: str, inp: dict, fn):
    return crew.execute(LANE, inp["run_id"], step, fn)


@wfr.activity(name="plan")
def plan(ctx, inp: dict):
    store.set_run(inp["run_id"], status="running")
    return _run("plan", inp, lambda: crew.do_plan(inp))


@wfr.activity(name="scout")
def scout(ctx, inp: dict):
    return _run(inp["step"], inp, lambda: crew.do_scout(inp, LANE, inp["run_id"], inp["step"], idem=True))


@wfr.activity(name="analyze")
def analyze(ctx, inp: dict):
    return _run("analyze", inp, lambda: crew.do_analyze(inp, LANE, inp["run_id"]))


@wfr.activity(name="graph_query")
def graph_query(ctx, inp: dict):
    return _run("graph_query", inp, lambda: crew.do_graph_query(inp, LANE, inp["run_id"]))


@wfr.activity(name="draft")
def draft(ctx, inp: dict):
    return _run("draft", inp, lambda: crew.do_draft(inp))


@wfr.activity(name="critique")
def critique(ctx, inp: dict):
    return _run(inp["step"], inp, lambda: crew.do_critique(inp, inp["round"]))


@wfr.activity(name="revise")
def revise(ctx, inp: dict):
    return _run("revise", inp, lambda: crew.do_revise(inp))


@wfr.activity(name="request_approval")
def request_approval(ctx, inp: dict):
    import time
    rid = inp["run_id"]
    existing = store.q1("SELECT id FROM executions WHERE run_id=? AND lane=? AND step='approval' AND status='waiting'", (rid, LANE))
    if not existing:
        import os
        store.x("INSERT INTO executions(run_id, lane, step, attempt, pid, started_at, status) VALUES (?,?,?,?,?,?,?)",
                (rid, LANE, "approval", 1, os.getpid(), time.time(), "waiting"))
    store.set_run(rid, status="waiting_approval")
    store.emit("approval_requested", rid, LANE, step="approval", idx=11, preview=inp.get("markdown", "")[:600])
    return True


@wfr.activity(name="record_approval")
def record_approval(ctx, inp: dict):
    import os
    import time
    rid = inp["run_id"]
    d = inp.get("decision") or {}
    store.x("UPDATE executions SET status='done', ended_at=?, output=?, pid=? WHERE run_id=? AND lane=? AND step='approval'",
            (time.time(), str(d), os.getpid(), rid, LANE))
    store.set_run(rid, status="running")
    store.emit("approval_received", rid, LANE, step="approval", idx=11, approved=bool(d.get("approved")),
               note=d.get("note", ""), pid=os.getpid())
    return True


@wfr.activity(name="publish")
def publish(ctx, inp: dict):
    def fn():
        u = crew.Usage()
        res = crew.publish(inp["run_id"], LANE, inp["title"], inp["markdown"], idem_key=f"{inp['run_id']}:publish")
        return res, u
    out = _run("publish", inp, fn)
    crew.finalize(inp["run_id"], LANE, inp["title"], inp["markdown"])
    return out


@wfr.activity(name="mark_skipped")
def mark_skipped(ctx, inp: dict):
    import time
    store.x("INSERT INTO executions(run_id, lane, step, attempt, pid, started_at, ended_at, status) VALUES (?,?,?,?,?,?,?,?)",
            (inp["run_id"], LANE, inp["step"], 1, 0, time.time(), time.time(), "skipped"))
    return True


@wfr.activity(name="mark_rejected")
def mark_rejected(ctx, inp: dict):
    import time
    store.set_run(inp["run_id"], status="failed", finished_at=time.time(),
                  result={"title": inp["title"] + " (rejected by human)", "brief_md": inp["markdown"]})
    store.emit("run_completed", inp["run_id"], LANE, title=inp["title"], rejected=True)
    return True


@wfr.workflow(name="phoenix_mission")
def phoenix_mission(ctx: wf.DaprWorkflowContext, inp: dict):
    base = {"run_id": inp["run_id"], "mission": inp["mission"]}
    p = yield ctx.call_activity(plan, input=base, retry_policy=RETRY)

    # parallel fan-out: three scouts, each buys a dataset (idempotent side effect)
    tasks = [ctx.call_activity(scout, input={**base, "step": f"scout_{i + 1}", "angle": a}, retry_policy=RETRY)
             for i, a in enumerate(p["angles"])]
    scouts = yield wf.when_all(tasks)

    a = yield ctx.call_activity(analyze, input={**base, "scouts": scouts}, retry_policy=RETRY)
    g = yield ctx.call_activity(graph_query, input={**base, "facts": a["facts"]}, retry_policy=RETRY)
    ctxt = {**base, "title": p["title"], "scouts": scouts, "facts": a["facts"], "focus": g["focus"]}

    d = yield ctx.call_activity(draft, input=ctxt, retry_policy=RETRY)
    c1 = yield ctx.call_activity(critique, input={**base, "step": "critique_1", "round": 1, "markdown": d["markdown"]},
                                 retry_policy=RETRY)
    md = d["markdown"]
    if not c1["approved"]:
        r = yield ctx.call_activity(revise, input={**ctxt, "markdown": md, "feedback": c1["feedback"]}, retry_policy=RETRY)
        md = r["markdown"]
        yield ctx.call_activity(critique, input={**base, "step": "critique_2", "round": 2, "markdown": md,
                                                 "feedback": c1["feedback"]}, retry_policy=RETRY)
    else:
        yield ctx.call_activity(mark_skipped, input={**base, "step": "revise"})
        yield ctx.call_activity(mark_skipped, input={**base, "step": "critique_2"})

    if inp.get("require_approval"):
        yield ctx.call_activity(request_approval, input={**base, "markdown": md}, retry_policy=RETRY)
        decision = yield ctx.wait_for_external_event("approval")
        yield ctx.call_activity(record_approval, input={**base, "decision": decision}, retry_policy=RETRY)
        if not (decision or {}).get("approved", False):
            yield ctx.call_activity(mark_rejected, input={**base, "title": p["title"], "markdown": md})
            return {"status": "rejected"}
    else:
        yield ctx.call_activity(mark_skipped, input={**base, "step": "approval"})

    pub = yield ctx.call_activity(publish, input={**base, "title": p["title"], "markdown": md}, retry_policy=RETRY)
    return {"status": "published", "title": p["title"], "url": pub.get("url")}
