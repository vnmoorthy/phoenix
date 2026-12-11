"""The Ghost Twin: the same crew with NO durability.

It keeps progress in memory. When it is killed, the restarted process finds its
run still 'running' and starts it again from step 1 (a new generation),
re-spending tokens and re-buying datasets without idempotency keys.
"""
from __future__ import annotations

import os
import time

from . import env  # noqa: F401
from . import crew, store

LANE = "ghost"


def _retry(fn, tries=4):
    # a typical naive agent: a small in-process retry around each step
    for i in range(tries):
        try:
            return fn()
        except Exception:  # noqa: BLE001
            if i == tries - 1:
                raise
            time.sleep(1.0 * (i + 1))


def run_mission(run: dict) -> None:
    rid = run["id"]
    gen = (run.get("generation") or 0) + 1
    store.set_run(rid, status="running", generation=gen)
    if gen > 1:
        store.emit("ghost_restarted_from_zero", rid, LANE, generation=gen, pid=os.getpid())
    else:
        store.emit("run_started", rid, LANE, pid=os.getpid())
    base = {"run_id": rid, "mission": run["mission"]}
    ex = lambda step, fn: _retry(lambda: crew.execute(LANE, rid, step, fn, generation=gen))  # noqa: E731

    p = ex("plan", lambda: crew.do_plan(base))
    scouts = []
    for i, a in enumerate(p["angles"]):
        step = f"scout_{i + 1}"
        scouts.append(ex(step, lambda a=a, step=step: crew.do_scout({**base, "angle": a}, LANE, rid, step, idem=False)))
    an = ex("analyze", lambda: crew.do_analyze({**base, "scouts": scouts}, LANE, rid))
    g = ex("graph_query", lambda: crew.do_graph_query({**base, "facts": an["facts"]}, LANE, rid))
    ctxt = {**base, "title": p["title"], "scouts": scouts, "facts": an["facts"], "focus": g["focus"]}
    d = ex("draft", lambda: crew.do_draft(ctxt))
    c1 = ex("critique_1", lambda: crew.do_critique({**base, "markdown": d["markdown"]}, 1))
    md = d["markdown"]
    if not c1["approved"]:
        r = ex("revise", lambda: crew.do_revise({**ctxt, "markdown": md, "feedback": c1["feedback"]}))
        md = r["markdown"]
        ex("critique_2", lambda: crew.do_critique({**base, "markdown": md, "feedback": c1["feedback"]}, 2))
    # the naive agent has no durable wait: it skips the human gate
    store.x("INSERT INTO executions(run_id, lane, step, attempt, pid, started_at, ended_at, status, generation) VALUES (?,?,?,?,?,?,?,?,?)",
            (rid, LANE, "approval", 1, os.getpid(), time.time(), time.time(), "skipped", gen))
    ex("publish", lambda: (crew.publish(rid, LANE, p["title"], md, idem_key=None), crew.Usage()))
    crew.finalize(rid, LANE, p["title"], md)


def _exit_with_parent() -> None:
    """Die with the API process: an orphaned worker would compete for the same work."""
    import threading
    parent = os.getppid()

    def _watch():
        while True:
            if os.getppid() != parent:
                os._exit(0)
            time.sleep(0.5)
    threading.Thread(target=_watch, daemon=True, name="parent-watch").start()


def main() -> None:
    _exit_with_parent()
    store.init()
    pid = os.getpid()
    store.worker_up("ghost", pid, ready=True)
    store.emit("worker_ready", None, LANE, pid=pid, secs=0)
    while True:
        store.worker_up("ghost", pid, ready=True)
        run = store.q1("SELECT * FROM runs WHERE lane='ghost' AND status IN ('queued','running') ORDER BY created_at LIMIT 1")
        if run:
            try:
                run_mission(run)
            except Exception as e:  # noqa: BLE001
                store.set_run(run["id"], status="failed", finished_at=time.time())
                store.emit("run_failed", run["id"], LANE, error=str(e)[:300])
        else:
            time.sleep(0.5)


if __name__ == "__main__":
    main()
