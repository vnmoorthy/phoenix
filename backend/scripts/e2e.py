"""End-to-end proof: launch a mission, KILL mid-run, approve, verify durability.

Usage: uv run python scripts/e2e.py [--no-approval] [--kill-after analyze]
Requires the API on :8000.
"""
import argparse
import json
import time

import httpx

API = "http://127.0.0.1:8000"
ap = argparse.ArgumentParser()
ap.add_argument("--kill-after", default="graph_query")
ap.add_argument("--no-approval", action="store_true")
ap.add_argument("--second-kill-during-approval", action="store_true")
a = ap.parse_args()
c = httpx.Client(base_url=API, timeout=60)

def wait_ready(t=60):
    t0 = time.time()
    while time.time() - t0 < t:
        s = c.get("/api/status").json()
        if s["workers"]["durable"]["ready"] and s["workers"]["ghost"]["ready"]:
            return s
        time.sleep(1)
    raise SystemExit(f"workers not ready: {s}")

def steps(rid):
    return {s["step"]: s for s in c.get(f"/api/runs/{rid}").json()["steps"]}

s = wait_ready()
print("catalyst:", s["catalyst"]["connected"], (s["catalyst"].get("error") or "")[:80])
tmpl = c.get("/api/templates").json()[0]
r = c.post("/api/missions", json={"mission": tmpl["mission"], "template": tmpl["id"], "require_approval": not a.no_approval, "ghost": True})
r.raise_for_status(); r = r.json(); rid = r["durable_run_id"]; print("run", r)
t0 = time.time()
while True:
    st = steps(rid)
    if st[a.kill_after]["status"] == "done":
        break
    if time.time() - t0 > 180: raise SystemExit("timeout before kill")
    time.sleep(0.5)
time.sleep(0.8)
print(f"{time.time()-t0:5.1f}s KILL ->", c.post("/api/chaos", json={"kind": "kill"}).json()["message"])
kill_t = time.time()
while True:
    d = c.get(f"/api/runs/{rid}").json()
    run = d["run"]
    if run["status"] == "waiting_approval":
        print(f"{time.time()-t0:5.1f}s waiting for approval")
        if a.second_kill_during_approval:
            print("   KILL during approval ->", c.post("/api/chaos", json={"kind": "kill"}).json()["message"]); wait_ready(); time.sleep(2)
        print("   approve ->", c.post(f"/api/runs/{rid}/approve", json={"approved": True, "note": "ship it"}).json())
        time.sleep(1)
    if run["status"] in ("completed", "failed"):
        break
    if time.time() - t0 > 400: raise SystemExit("timeout")
    time.sleep(1)
print(f"{time.time()-t0:5.1f}s run {run['status']}")
for sx in d["steps"]:
    print(f"  {sx['idx']:>2} {sx['step']:<12} {sx['status']:<8} attempts={sx['attempts']} pids={sx['pids']} reused={sx['reused']}")
print("diff:", json.dumps(d["diff"]))
print("side effects:", json.dumps(d["side_effects"]))
print("catalyst:", d["catalyst"])
print("scorecard:", c.get(f"/api/scorecard/{rid}").json())
print("race saved:", c.get(f"/api/race/{rid}").json()["saved"])
