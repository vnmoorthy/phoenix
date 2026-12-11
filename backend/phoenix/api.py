"""PHOENIX API: missions, chaos, approvals, live event stream, race + scorecard."""
from __future__ import annotations

import asyncio
import json
import time
import uuid
from contextlib import asynccontextmanager

from . import env  # noqa: F401  (load .env before the Dapr SDK)

import dapr.ext.workflow as wf  # noqa: E402
from fastapi import FastAPI, HTTPException  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.responses import HTMLResponse, StreamingResponse  # noqa: E402
from pydantic import BaseModel  # noqa: E402

from . import crew, store  # noqa: E402
from .env import APP_ID, GRPC, MODEL, PARTITION_SECS, RESURRECT_SECS  # noqa: E402
from .supervisor import Supervisor  # noqa: E402
from .workflow import phoenix_mission  # noqa: E402

sup = Supervisor()
_client: wf.DaprWorkflowClient | None = None
_cache: dict = {}
_last_ok = 0.0


def client() -> wf.DaprWorkflowClient:
    global _client
    if _client is None:
        _client = wf.DaprWorkflowClient()
    return _client


@asynccontextmanager
async def lifespan(app: FastAPI):
    store.init()
    sup.start()
    yield
    sup.shutdown()


app = FastAPI(title="PHOENIX", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def cached(key: str, ttl: float, fn):
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < ttl:
        return hit[1]
    try:
        val = fn()
    except Exception as e:  # noqa: BLE001
        val = {"error": str(e)[:300]}
    _cache[key] = (time.time(), val)
    return val


# ---------------------------------------------------------------------------
# derived state
# ---------------------------------------------------------------------------

def _kills_since(ts: float, until: float | None = None) -> list[dict]:
    return store.q("SELECT * FROM kills WHERE ts>=? AND ts<=? ORDER BY ts", (ts, until or time.time() + 1))


def steps_for(run: dict) -> list[dict]:
    lane = run["lane"]
    rows = store.q("SELECT * FROM executions WHERE run_id=? AND lane=? ORDER BY id", (run["id"], lane))
    kills = _kills_since(run["created_at"], run.get("finished_at"))
    last_kill = kills[-1]["ts"] if kills else None
    w = sup.workers[lane]
    cur_pid = w.pid if w.alive() else None
    gen = run.get("generation") or 0
    active = run["status"] in ("queued", "running", "waiting_approval")
    out = []
    for step, label, agent in crew.STEPS:
        ex = [r for r in rows if r["step"] == step]
        cur = [r for r in ex if r["generation"] == gen] if lane == "ghost" else ex
        status = "pending"
        if cur:
            last = cur[-1]
            status = last["status"]
            if status == "running" and (last["pid"] != cur_pid):
                status = "killed"
            elif status == "failed":
                status = "retrying" if active else "failed"
        done_rows = [r for r in ex if r["status"] == "done"]
        reused = False
        if lane == "durable" and done_rows and last_kill:
            first_done = done_rows[0]
            reused = first_done["ended_at"] < last_kill and not any(r["started_at"] > last_kill for r in ex)
        preview = None
        if done_rows and done_rows[-1]["output"]:
            try:
                preview = crew._preview(step, json.loads(done_rows[-1]["output"]))
            except Exception:
                preview = None
        pids = []
        for r in ex:
            if r["pid"] and r["pid"] not in pids:
                pids.append(r["pid"])
        started = [r["started_at"] for r in cur if r["started_at"]]
        ended = [r["ended_at"] for r in cur if r["ended_at"]]
        out.append({
            "run_id": run["id"], "lane": lane, "step": step, "idx": crew.STEP_META[step]["idx"], "label": label,
            "agent": agent, "status": status,
            "attempts": len([r for r in ex if r["status"] != "skipped"]),
            "pids": pids, "started_at": min(started) if started else None, "ended_at": max(ended) if ended and status in ("done", "skipped") else None,
            "tokens": sum(r["tokens"] or 0 for r in ex), "cost": round(sum(r["cost"] or 0 for r in ex), 6),
            "reused": reused, "output_preview": preview,
        })
    return out


def diff_for(run: dict, steps: list[dict]) -> dict:
    rows = store.q("SELECT step, status, generation, started_at FROM executions WHERE run_id=? AND lane=?", (run["id"], run["lane"]))
    kills = _kills_since(run["created_at"], run.get("finished_at"))
    last_kill = kills[-1]["ts"] if kills else None
    reused = [s["step"] for s in steps if s["reused"]]
    retried, redone, fresh = [], [], []
    for s in steps:
        ex = [r for r in rows if r["step"] == s["step"]]
        if any(r["status"] in ("failed", "running") for r in ex) and s["status"] == "done" and len(ex) > 1:
            retried.append(s["step"])
        if run["lane"] == "ghost":
            gens = {r["generation"] for r in ex if r["status"] == "done"}
            if len(gens) > 1:
                redone.append(s["step"])
        else:
            if len([r for r in ex if r["status"] == "done"]) > 1:
                redone.append(s["step"])
        if s["status"] == "done" and not s["reused"] and (not last_kill or any(r["started_at"] > last_kill for r in ex)):
            fresh.append(s["step"])
    if not last_kill:
        fresh = [s["step"] for s in steps if s["status"] == "done"]
    return {"reused": reused, "fresh": fresh, "retried": retried, "redone": redone}


def metrics_for(run: dict, steps: list[dict]) -> dict:
    rid, lane = run["id"], run["lane"]
    agg = store.q1("SELECT COALESCE(SUM(tokens),0) AS t, COALESCE(SUM(cost),0) AS c, "
                   "SUM(CASE WHEN step NOT IN ('approval','publish') AND status IN ('done','failed','running') THEN 1 ELSE 0 END) AS calls "
                   "FROM executions WHERE run_id=? AND lane=?", (rid, lane))
    spend = store.q1("SELECT COALESCE(SUM(amount),0) AS a FROM purchases WHERE run_id=? AND lane=?", (rid, lane))["a"]
    kills = len(_kills_since(run["created_at"], run.get("finished_at")))
    restarts = max(0, (run.get("generation") or 1) - 1) if lane == "ghost" else kills
    return {"tokens": int(agg["t"]), "cost": round(agg["c"] + spend, 5), "llm_cost": round(agg["c"], 6), "data_spend": round(spend, 2),
            "wall_secs": round((run.get("finished_at") or time.time()) - run["created_at"], 1),
            "kills": kills, "restarts": restarts,
            "steps_done": len([s for s in steps if s["status"] in ("done", "skipped")]), "steps_total": len(steps),
            "llm_calls": int(agg["calls"] or 0)}


def side_effects_for(rid: str, lane: str) -> list[dict]:
    rows = store.q("SELECT step, kind, COUNT(*) AS n, SUM(CASE WHEN deduped=0 THEN 1 ELSE 0 END) AS charged, "
                   "SUM(CASE WHEN deduped=1 THEN 1 ELSE 0 END) AS deduped, MIN(ts) AS first_ts, MAX(ts) AS last_ts, "
                   "MAX(idem_key) AS idem_key, SUM(amount) AS amount FROM purchases WHERE run_id=? AND lane=? GROUP BY step, kind",
                   (rid, lane))
    out = [{"idem_key": r["idem_key"], "kind": f"dataset purchase ({r['step']})", "count": r["charged"],
            "deduped": r["deduped"], "amount": round(r["amount"] or 0, 2), "first_ts": r["first_ts"], "last_ts": r["last_ts"],
            "lane": lane} for r in rows]
    pub = store.q("SELECT idem_key, count, first_ts, last_ts FROM outbox WHERE run_id=? AND lane=?", (rid, lane))
    if pub:
        out.append({"idem_key": pub[0]["idem_key"] if len(pub) == 1 else f"{len(pub)} different keys",
                    "kind": "publish brief", "count": len(pub), "deduped": 0, "amount": 0,
                    "first_ts": min(p["first_ts"] for p in pub), "last_ts": max(p["last_ts"] for p in pub), "lane": lane})
    return out


def catalyst_for(rid: str) -> dict | None:
    def fetch():
        st = client().get_workflow_state(rid, fetch_payloads=False)
        if st is None:
            return {"instance_id": rid, "runtime_status": "NOT_FOUND", "history_events": 0}
        n = None
        try:
            hist = client().get_workflow_history(rid)
            n = len(hist) if hist is not None else None
        except Exception:
            n = None
        return {"instance_id": rid, "runtime_status": st.runtime_status.name, "history_events": n,
                "created_at": str(st.created_at), "last_updated_at": str(st.last_updated_at)}
    return cached(f"cat:{rid}", 2.0, fetch)


def run_detail(rid: str) -> dict:
    run = store.get_run(rid)
    if not run:
        raise HTTPException(404, "run not found")
    steps = steps_for(run)
    return {
        "run": run, "steps": steps, "metrics": metrics_for(run, steps),
        "facts": store.q("SELECT s, p, o, step FROM facts WHERE run_id=? ORDER BY id", (rid,)),
        "side_effects": side_effects_for(rid, run["lane"]),
        "diff": diff_for(run, steps),
        "catalyst": catalyst_for(rid) if run["lane"] == "durable" else None,
    }


# ---------------------------------------------------------------------------
# endpoints
# ---------------------------------------------------------------------------

@app.get("/api/status")
def status():
    def probe():
        client().get_workflow_state("phoenix-healthcheck", fetch_payloads=False)
        return {"ok": True}
    global _last_ok
    p = cached("probe", 10.0, probe)
    if p.get("ok"):
        _last_ok = time.time()
    # one failed probe (e.g. gRPC hiccup while the supervisor forks a worker) is not an outage
    connected = bool(p.get("ok")) or (time.time() - _last_ok < 45)
    return {
        "catalyst": {"connected": connected, "project": GRPC.split("//")[-1].split(".")[0].replace("grpc-", "") if GRPC else "",
                     "app_id": APP_ID, "grpc": GRPC, "error": None if connected else p.get("error")},
        "workers": {k: w.status() for k, w in sup.workers.items()},
        "auto_resurrect_secs": RESURRECT_SECS, "model": MODEL,
    }


@app.get("/api/templates")
def templates():
    return crew.TEMPLATES


class MissionIn(BaseModel):
    mission: str
    template: str | None = None
    require_approval: bool = True
    ghost: bool = True


@app.post("/api/missions")
def create_mission(m: MissionIn):
    now = time.time()
    rid = f"phx-{uuid.uuid4().hex[:8]}"
    gid = f"ghost-{rid[4:]}" if m.ghost else None
    store.x("INSERT INTO runs(id, lane, twin_id, mission, template, status, created_at, require_approval, generation) VALUES (?,?,?,?,?,?,?,?,?)",
            (rid, "durable", gid, m.mission, m.template or "custom", "queued", now, 1 if m.require_approval else 0, 0))
    try:
        client().schedule_new_workflow(workflow=phoenix_mission, instance_id=rid,
                                       input={"run_id": rid, "mission": m.mission, "require_approval": m.require_approval})
    except Exception as e:  # noqa: BLE001
        store.set_run(rid, status="failed", finished_at=time.time())
        store.emit("run_failed", rid, "durable", error=str(e)[:300])
        raise HTTPException(502, f"Diagrid Catalyst rejected the workflow: {e}")
    store.emit("run_started", rid, "durable", mission=m.mission, instance_id=rid, twin_id=gid)
    if gid:
        store.x("INSERT INTO runs(id, lane, twin_id, mission, template, status, created_at, require_approval, generation) VALUES (?,?,?,?,?,?,?,?,?)",
                (gid, "ghost", rid, m.mission, m.template or "custom", "queued", now, 0, 0))
    return {"durable_run_id": rid, "ghost_run_id": gid}


@app.get("/api/runs")
def runs():
    rows = store.q("SELECT * FROM runs ORDER BY created_at DESC LIMIT 50")
    for r in rows:
        r["require_approval"] = bool(r["require_approval"])
        r["result"] = json.loads(r["result"]) if r.get("result") else None
    return rows


@app.get("/api/runs/{rid}")
def run_get(rid: str):
    return run_detail(rid)


@app.get("/api/race/{rid}")
def race(rid: str):
    d = run_detail(rid)
    durable = {"run": d["run"], "metrics": d["metrics"], "steps": d["steps"]}
    ghost = None
    saved = {"cost": 0.0, "tokens": 0, "secs": 0.0, "llm_calls": 0}
    gid = d["run"].get("twin_id")
    if gid and store.get_run(gid):
        g = run_detail(gid)
        ghost = {"run": g["run"], "metrics": g["metrics"], "steps": g["steps"]}
        saved = {"cost": round(g["metrics"]["cost"] - d["metrics"]["cost"], 4),
                 "tokens": g["metrics"]["tokens"] - d["metrics"]["tokens"],
                 "secs": round(max(0.0, g["metrics"]["wall_secs"] - d["metrics"]["wall_secs"]), 1),
                 "llm_calls": g["metrics"]["llm_calls"] - d["metrics"]["llm_calls"]}
    return {"durable": durable, "ghost": ghost, "saved": saved,
            "projected": {"runs_per_day": 10000, "annual_cost_saved": round(max(0.0, saved["cost"]) * 10000 * 365, 0)}}


class ChaosIn(BaseModel):
    kind: str
    target: str = "both"


@app.post("/api/chaos")
def chaos(c: ChaosIn):
    targets = ["durable", "ghost"] if c.target == "both" else [c.target]
    if c.kind in ("kill", "partition"):
        down = PARTITION_SECS if c.kind == "partition" else RESURRECT_SECS
        pids = sup.kill(targets, c.kind, down)
        alive = {k: v for k, v in pids.items() if v}
        msg = (f"SIGKILL → {', '.join(f'{k} PID {v}' for k, v in alive.items())}. Resurrecting in {down:.0f}s"
               if alive else "No worker was running")
        if c.kind == "partition":
            msg = f"Network partition: workers cut off for {down:.0f}s. " + msg
        return {"ok": True, "message": msg, "pids": pids}
    if c.kind in ("rate_limit", "poison", "slow"):
        store.add_chaos(c.kind, targets, 1)
        store.emit("chaos", None, None, kind=c.kind, targets=targets,
                   message={"rate_limit": "429 storm armed: the next LLM calls will be rate-limited",
                            "poison": "Poison armed: the next activity gets a malformed tool response",
                            "slow": "Slow tool armed: +6s latency on the next activity"}[c.kind])
        return {"ok": True, "message": f"{c.kind} armed for {', '.join(targets)}"}
    raise HTTPException(400, f"unknown chaos kind {c.kind}")


class ApprovalIn(BaseModel):
    approved: bool
    note: str | None = ""


@app.post("/api/runs/{rid}/approve")
def approve(rid: str, a: ApprovalIn):
    run = store.get_run(rid)
    if not run:
        raise HTTPException(404, "run not found")
    try:
        client().raise_workflow_event(rid, "approval", data={"approved": a.approved, "note": a.note or "", "ts": time.time()})
    except Exception as e:  # noqa: BLE001
        raise HTTPException(502, f"Catalyst error: {e}")
    store.emit("approval_sent", rid, "durable", approved=a.approved, note=a.note or "")
    return {"ok": True}


@app.get("/api/graph/{rid}")
def graph(rid: str):
    facts = store.q("SELECT s, p, o, step FROM facts WHERE run_id=? ORDER BY id", (rid,))
    deg: dict[str, int] = {}
    for f in facts:
        deg[f["s"]] = deg.get(f["s"], 0) + 1
        deg[f["o"]] = deg.get(f["o"], 0) + 1
    gq = store.q1("SELECT * FROM graph_queries WHERE run_id=?", (rid,))
    focus = gq["focus"] if gq else None
    nodes = [{"id": n, "label": n, "kind": "focus" if n == focus else "entity", "degree": d} for n, d in deg.items()]
    edges = [{"source": f["s"], "target": f["o"], "label": f["p"], "step": f["step"]} for f in facts]
    last = {"cypher": gq["cypher"], "rows": json.loads(gq["rows"]), "focus": gq["focus"]} if gq else None
    return {"nodes": nodes, "edges": edges, "last_query": last}


@app.get("/api/scorecard/{rid}")
def scorecard(rid: str):
    r = race(rid)
    d = run_detail(rid)
    run = d["run"]
    kills = _kills_since(run["created_at"], run.get("finished_at"))
    recovery = None
    if kills:
        k = kills[-1]["ts"]
        ev = store.q1("SELECT ts FROM events WHERE run_id=? AND lane='durable' AND type='step_done' AND ts>? ORDER BY id LIMIT 1", (rid, k))
        recovery = round(ev["ts"] - k, 1) if ev else None
    retries = store.q1("SELECT COUNT(*) AS n FROM executions WHERE run_id=? AND lane='durable' AND status IN ('failed','running')", (rid,))["n"]
    dup = 0
    if r["ghost"]:
        gid = run["twin_id"]
        charged = store.q1("SELECT COUNT(*) AS n FROM purchases WHERE run_id=? AND deduped=0", (gid,))["n"]
        pubs = store.q1("SELECT COUNT(*) AS n FROM outbox WHERE run_id=?", (gid,))["n"]
        dup = max(0, charged - 3) + max(0, pubs - 1)
    dedup_hits = store.q1("SELECT COUNT(*) AS n FROM purchases WHERE run_id=? AND deduped=1", (rid,))["n"]
    redone = len(d["diff"]["redone"])
    grade = "S" if (redone == 0 and kills and run["status"] == "completed") else "A" if redone == 0 else "B" if redone <= 1 else "C"
    return {"recovery_secs": recovery, "steps_reused": len(d["diff"]["reused"]), "steps_redone": redone,
            "retries": retries, "kills": len(kills), "cost_saved": r["saved"]["cost"], "tokens_saved": r["saved"]["tokens"],
            "duplicate_side_effects_prevented": dup + dedup_hits, "grade": grade, "status": run["status"]}


@app.get("/api/catalyst/{rid}")
def catalyst(rid: str):
    """Raw proof from Diagrid: instance status + history event types."""
    try:
        st = client().get_workflow_state(rid, fetch_payloads=False)
        hist = client().get_workflow_history(rid)
        events = []
        for h in hist or []:
            kind = h.WhichOneof("eventType") if hasattr(h, "WhichOneof") else type(h).__name__
            events.append({"id": getattr(h, "eventId", None), "type": kind})
        return {"instance_id": rid, "runtime_status": st.runtime_status.name if st else "NOT_FOUND", "history": events}
    except Exception as e:  # noqa: BLE001
        raise HTTPException(502, str(e)[:300])


@app.get("/api/published/{rid}", response_class=HTMLResponse)
def published(rid: str):
    row = store.q1("SELECT payload, count FROM outbox WHERE run_id=? ORDER BY first_ts LIMIT 1", (rid,))
    if not row:
        raise HTTPException(404, "not published")
    p = json.loads(row["payload"])
    body = p["brief_md"].replace("&", "&amp;").replace("<", "&lt;")
    return f"<html><head><title>{p['title']}</title></head><body style='font-family:system-ui;max-width:760px;margin:40px auto;line-height:1.55'><pre style='white-space:pre-wrap;font-family:inherit'>{body}</pre></body></html>"


@app.get("/api/stream")
async def stream():
    async def gen():
        last = store.q1("SELECT COALESCE(MAX(id),0) AS m FROM events")["m"]
        backlog = store.q("SELECT * FROM events WHERE id>? ORDER BY id", (max(0, last - 40),))
        for e in backlog:
            e["data"] = json.loads(e["data"] or "{}")
            yield f"data: {json.dumps(e)}\n\n"
        beat = time.time()
        while True:
            rows = store.q("SELECT * FROM events WHERE id>? ORDER BY id LIMIT 200", (last,))
            for e in rows:
                last = e["id"]
                e["data"] = json.loads(e["data"] or "{}")
                yield f"data: {json.dumps(e)}\n\n"
            if time.time() - beat > 8:
                beat = time.time()
                yield f"data: {json.dumps({'id': 0, 'ts': beat, 'run_id': None, 'lane': None, 'type': 'heartbeat', 'data': {}})}\n\n"
            await asyncio.sleep(0.25)

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"})
