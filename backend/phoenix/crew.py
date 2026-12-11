"""The PHOENIX crew: 12 steps shared by the durable lane and the ghost lane.

Each step is a plain function `(payload) -> (output, Usage)`. The durable lane
runs each one as a Diagrid workflow activity; the ghost lane calls them in a
plain loop. `execute()` wraps a step with the ledger: one `executions` row per
attempt (with the PID that ran it), live events, chaos injection and pacing.
"""
from __future__ import annotations

import json
import os
import threading
import time
import uuid
from typing import Any, Callable

from . import graphdb, store
from .env import DATASET_PRICE, MIN_STEP_SECS
from .llm import Usage, chat

STEPS = [
    # step, label, agent
    ("plan", "Plan the mission", "Planner"),
    ("scout_1", "Scout angle 1", "Scout"),
    ("scout_2", "Scout angle 2", "Scout"),
    ("scout_3", "Scout angle 3", "Scout"),
    ("analyze", "Extract knowledge", "Analyst"),
    ("graph_query", "Query the graph (Cypher)", "Cartographer"),
    ("draft", "Write the draft", "Writer"),
    ("critique_1", "Critique round 1", "Critic"),
    ("revise", "Revise the draft", "Writer"),
    ("critique_2", "Critique round 2", "Critic"),
    ("approval", "Human sign-off", "Human"),
    ("publish", "Publish the brief", "Publisher"),
]
STEP_META = {s: {"idx": i + 1, "label": l, "agent": a} for i, (s, l, a) in enumerate(STEPS)}

TEMPLATES = [
    {"id": "durable-agents", "emoji": "🔥", "title": "Market brief: durable AI agents",
     "mission": "Write an executive market brief on 'durable execution for AI agents' in 2026: who needs it, why agents fail in production, the main approaches (workflow engines, checkpointing, actor models) and where the opportunity is."},
    {"id": "competitor", "emoji": "🛰️", "title": "Competitor teardown",
     "mission": "Produce a competitor teardown of durable-execution platforms for AI agents (Diagrid/Dapr Workflows, Temporal, Restate, Inngest, AWS Step Functions): positioning, strengths, weaknesses, and the wedge a newcomer should take."},
    {"id": "postmortem", "emoji": "🚨", "title": "Incident postmortem",
     "mission": "Write a postmortem for a fictional incident: an AI customer-support agent crashed mid-refund during a cloud outage, issuing some refunds twice. Cover timeline, root cause, blast radius and how durable workflows with idempotency keys prevent recurrence."},
    {"id": "launch", "emoji": "🚀", "title": "Launch plan",
     "mission": "Create a go-to-market launch plan for 'PHOENIX', a chaos-testing observatory that proves AI agents survive crashes: target buyers, pricing, launch channels and the first 90 days."},
]

_pace_lock = threading.Lock()


class Chaos(Exception):
    pass


# ---------------------------------------------------------------------------
# ledger wrapper
# ---------------------------------------------------------------------------

def execute(lane: str, run_id: str, step: str, fn: Callable[[], tuple[Any, Usage]], generation: int = 0) -> Any:
    meta = STEP_META[step]
    pid = os.getpid()
    prev = store.q1("SELECT COUNT(*) AS n FROM executions WHERE run_id=? AND lane=? AND step=?", (run_id, lane, step))
    attempt = (prev["n"] if prev else 0) + 1
    started = time.time()
    exec_id = store.x(
        "INSERT INTO executions(run_id, lane, step, attempt, pid, started_at, status, generation) VALUES (?,?,?,?,?,?,?,?)",
        (run_id, lane, step, attempt, pid, started, "running", generation))
    store.emit("step_started", run_id, lane, step=step, idx=meta["idx"], agent=meta["agent"], label=meta["label"],
               attempt=attempt, pid=pid)
    try:
        kind = store.take_chaos(lane)
        if kind == "slow":
            store.emit("chaos", run_id, lane, kind="slow", step=step, message=f"Slow tool: +6s latency on {step}")
            time.sleep(6)
        elif kind == "rate_limit":
            # two 429s in a row: put one more token back for this lane
            store.add_chaos("rate_limit_tail", [lane], 1)
            raise Chaos("429 Too Many Requests (chaos: rate-limit storm)")
        elif kind == "rate_limit_tail":
            raise Chaos("429 Too Many Requests (chaos: rate-limit storm)")
        elif kind == "poison":
            raise Chaos("Poisoned tool response (chaos): malformed JSON from upstream")
        output, usage = fn()
        # pacing so humans can see (and kill) every step
        elapsed = time.time() - started
        if elapsed < MIN_STEP_SECS:
            time.sleep(MIN_STEP_SECS - elapsed)
        preview = _preview(step, output)
        store.x("UPDATE executions SET ended_at=?, status='done', tokens=?, cost=?, output=? WHERE id=?",
                (time.time(), usage.tokens, usage.cost, json.dumps(output, default=str)[:20000], exec_id))
        store.emit("step_done", run_id, lane, step=step, idx=meta["idx"], agent=meta["agent"], attempt=attempt, pid=pid,
                   tokens=usage.tokens, cost=round(usage.cost, 6), preview=preview,
                   secs=round(time.time() - started, 2))
        return output
    except Exception as e:  # noqa: BLE001
        store.x("UPDATE executions SET ended_at=?, status='failed', error=? WHERE id=?", (time.time(), str(e)[:500], exec_id))
        store.emit("step_retry", run_id, lane, step=step, idx=meta["idx"], attempt=attempt, pid=pid, error=str(e)[:300])
        raise


def _preview(step: str, out: Any) -> str:
    try:
        if step == "plan":
            return out.get("title", "") + " — " + " · ".join(out.get("angles", []))
        if step.startswith("scout"):
            return (out.get("findings") or [""])[0]
        if step == "analyze":
            return f"{len(out.get('facts', []))} facts → graph"
        if step == "graph_query":
            return f"focus: {out.get('focus')}"
        if step.startswith("critique"):
            return ("APPROVED" if out.get("approved") else "REJECTED") + f" ({out.get('score')}/10) " + "; ".join(out.get("feedback", [])[:1])
        if step in ("draft", "revise"):
            return (out.get("markdown", "")[:140]).replace("\n", " ")
        if step == "approval":
            return "approved" if out.get("approved") else "rejected"
        if step == "publish":
            return out.get("url", "")
    except Exception:
        pass
    return str(out)[:140]


# ---------------------------------------------------------------------------
# sandbox side effects
# ---------------------------------------------------------------------------

def buy_dataset(run_id: str, lane: str, step: str, angle: str, idem_key: str | None) -> dict:
    """Sandbox 'data market' purchase: a paid side effect.

    With an idempotency key (durable lane) a repeat purchase is deduplicated by
    the market and costs nothing. Without one (ghost lane) every call charges.
    """
    now = time.time()
    if idem_key:
        existing = store.q1("SELECT id FROM purchases WHERE idem_key=? AND deduped=0", (idem_key,))
        if existing:
            store.x("INSERT INTO purchases(idem_key, run_id, lane, step, kind, amount, ts, deduped) VALUES (?,?,?,?,?,?,?,1)",
                    (idem_key, run_id, lane, step, "dataset", 0.0, now))
            store.emit("purchase_deduped", run_id, lane, step=step, idem_key=idem_key)
            return {"charged": 0.0, "deduped": True}
    key = idem_key or f"naive-{uuid.uuid4().hex[:8]}"
    store.x("INSERT INTO purchases(idem_key, run_id, lane, step, kind, amount, ts, deduped) VALUES (?,?,?,?,?,?,?,0)",
            (key, run_id, lane, step, "dataset", DATASET_PRICE, now))
    n = store.q1("SELECT COUNT(*) AS n FROM purchases WHERE run_id=? AND lane=? AND step=? AND deduped=0", (run_id, lane, step))["n"]
    store.emit("purchase", run_id, lane, step=step, amount=DATASET_PRICE, idem_key=key, angle=angle,
               duplicate=n > 1, times=n)
    return {"charged": DATASET_PRICE, "deduped": False}


def publish(run_id: str, lane: str, title: str, brief_md: str, idem_key: str | None) -> dict:
    now = time.time()
    key = idem_key or f"naive-{uuid.uuid4().hex[:8]}"
    url = f"/api/published/{run_id}"
    with store.db() as c:
        row = c.execute("SELECT count FROM outbox WHERE idem_key=?", (key,)).fetchone()
        if row and idem_key:
            store.emit("publish_deduped", run_id, lane, idem_key=key)
            return {"url": url, "deduped": True}
        c.execute("INSERT INTO outbox(idem_key, run_id, lane, kind, payload, count, first_ts, last_ts) VALUES (?,?,?,?,?,?,?,?)",
                  (key, run_id, lane, "publish", json.dumps({"title": title, "brief_md": brief_md}), 1, now, now))
    n = store.q1("SELECT COUNT(*) AS n FROM outbox WHERE run_id=? AND lane=?", (run_id, lane))["n"]
    store.emit("duplicate_publish" if n > 1 else "published", run_id, lane, url=url, times=n, idem_key=key)
    return {"url": url, "deduped": False, "times": n}


# ---------------------------------------------------------------------------
# the agents
# ---------------------------------------------------------------------------

def do_plan(p: dict) -> tuple[dict, Usage]:
    u = Usage()
    out = chat(
        "You are the Planner of an elite research crew. Return JSON only.",
        f"Mission: {p['mission']}\n\nReturn JSON: {{\"title\": short punchy brief title, \"angles\": [exactly 3 distinct research angles, each <= 12 words]}}",
        u, as_json=True, max_tokens=250)
    angles = (out.get("angles") or [])[:3]
    while len(angles) < 3:
        angles.append(f"Angle {len(angles) + 1}")
    return {"title": out.get("title") or "Mission brief", "angles": angles}, u


def do_scout(p: dict, lane: str, run_id: str, step: str, idem: bool) -> tuple[dict, Usage]:
    u = Usage()
    # paid side effect first: buy the dataset for this angle
    receipt = buy_dataset(run_id, lane, step, p["angle"], f"{run_id}:{step}:dataset" if idem else None)
    out = chat(
        "You are a Scout. You research one angle and report concrete, specific findings that name real organisations, "
        "products, technologies, people or concepts. Return JSON only.",
        f"Mission: {p['mission']}\nYour angle: {p['angle']}\n\nReturn JSON: {{\"findings\": [5 crisp findings, each one sentence naming specific entities], "
        f"\"sources\": [3 plausible source names]}}",
        u, as_json=True, max_tokens=500)
    return {"angle": p["angle"], "findings": out.get("findings", [])[:6], "sources": out.get("sources", [])[:4],
            "receipt": receipt}, u


def do_analyze(p: dict, lane: str, run_id: str) -> tuple[dict, Usage]:
    u = Usage()
    findings = "\n".join(f"- {f}" for s in p["scouts"] for f in s.get("findings", []))
    out = chat(
        "You are the Analyst. Turn research findings into a knowledge graph. Use short canonical entity names "
        "(1-3 words, Title Case). Reuse the same name for the same entity so the graph connects. Return JSON only.",
        f"Mission: {p['mission']}\nFindings:\n{findings}\n\nReturn JSON: {{\"facts\": [12-16 objects {{\"s\": entity, \"p\": short verb phrase, \"o\": entity}}]}}",
        u, as_json=True, max_tokens=1600, temperature=0.3)
    facts = [f for f in out.get("facts", []) if f.get("s") and f.get("p") and f.get("o")][:22]
    if lane == "durable":
        graphdb.write_facts(run_id, facts, step="analyze")
    for f in facts:
        try:
            store.x("INSERT OR IGNORE INTO facts(run_id, s, p, o, step) VALUES (?,?,?,?,?)",
                    (run_id, f["s"], f["p"], f["o"], "analyze"))
        except Exception:
            pass
    store.emit("fact_added", run_id, lane, count=len(facts))
    return {"facts": facts}, u


def do_graph_query(p: dict, lane: str, run_id: str) -> tuple[dict, Usage]:
    u = Usage()
    if lane == "durable":
        res = graphdb.focus_query(run_id)
    else:
        res = graphdb.focus_from_facts(p.get("facts", []))
    store.x("INSERT OR REPLACE INTO graph_queries(run_id, cypher, rows, focus, ts) VALUES (?,?,?,?,?)",
            (run_id, res["cypher"], json.dumps(res["rows"]), res["focus"], time.time()))
    store.emit("graph_query", run_id, lane, cypher=res["cypher"], focus=res["focus"], rows=res["rows"][:5])
    return res, u


def _brief_context(p: dict) -> str:
    findings = "\n".join(f"- {f}" for s in p["scouts"] for f in s.get("findings", []))
    facts = "\n".join(f"- {f['s']} —{f['p']}→ {f['o']}" for f in p.get("facts", [])[:20])
    return f"Mission: {p['mission']}\nTitle: {p['title']}\nFindings:\n{findings}\nKnowledge graph:\n{facts}\nFocus entity (most connected in the graph, chosen by a Cypher query): {p['focus']}"


def do_draft(p: dict) -> tuple[dict, Usage]:
    u = Usage()
    md = chat(
        "You are the Writer. Write a sharp executive brief in GitHub markdown: a '# ' title, a 2-sentence TL;DR, "
        "3-4 '## ' sections with bullets, and a '## Recommendation'. 260-340 words. Center the analysis on the focus entity.",
        _brief_context(p), u, max_tokens=900)
    return {"markdown": md}, u


def do_critique(p: dict, round_: int) -> tuple[dict, Usage]:
    u = Usage()
    strict = ("Round 1 policy: you are a demanding editor and must send the draft back with exactly 3 specific, "
              "actionable improvements (missing numbers, vague claims, weak recommendation, structure). Set approved=false."
              if round_ == 1 else
              "Round 2: check whether the revision addressed the earlier feedback. Approve if it is publishable; "
              "otherwise list what is still missing.")
    out = chat(
        "You are the Critic, an exacting editor-in-chief. Return JSON only.",
        f"{strict}\n\nPrevious feedback (if any): {json.dumps(p.get('feedback', []))}\n\nDraft:\n{p['markdown']}\n\n"
        "Return JSON: {\"approved\": bool, \"score\": integer 1-10, \"feedback\": [up to 3 strings]}",
        u, as_json=True, max_tokens=350, temperature=0.2)
    approved = bool(out.get("approved")) and round_ > 1
    if round_ > 1 and not approved and (out.get("score") or 0) >= 7:
        approved = True
    if round_ > 1 and not approved:
        approved = True  # final round: approve with notes so the mission completes
        out.setdefault("feedback", []).insert(0, "Approved with reservations after final round")
    verdict = {"approved": approved, "score": out.get("score", 6), "feedback": (out.get("feedback") or [])[:3], "round": round_}
    return verdict, u


def do_revise(p: dict) -> tuple[dict, Usage]:
    u = Usage()
    md = chat(
        "You are the Writer revising after the Critic's review. Apply every piece of feedback. Keep GitHub markdown, "
        "same structure, 280-360 words, add concrete numbers or examples where the critic asked.",
        f"{_brief_context(p)}\n\nCritic feedback:\n" + "\n".join(f"- {f}" for f in p["feedback"]) + f"\n\nDraft to revise:\n{p['markdown']}",
        u, max_tokens=1000)
    return {"markdown": md}, u


def finalize(run_id: str, lane: str, title: str, brief_md: str) -> None:
    store.set_run(run_id, status="completed", finished_at=time.time(), result={"title": title, "brief_md": brief_md})
    store.emit("run_completed", run_id, lane, title=title)
