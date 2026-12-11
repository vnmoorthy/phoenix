"""Relate by Neo4j: an embedded Cypher graph, one .rl file per durable run.

The Analyst writes facts with MERGE (idempotent: a retried activity cannot
duplicate nodes or edges). The Cartographer runs a Cypher query whose answer
(the most connected entity) decides what the Writer focuses on.
"""
from __future__ import annotations

import threading
from collections import Counter

import relate

from .env import DATA

_lock = threading.Lock()

FOCUS_CYPHER = (
    "MATCH (e:Entity)-[r:RELATES]-(n:Entity)\n"
    "RETURN e.name AS entity, count(DISTINCT n) AS connections,\n"
    "       collect(DISTINCT n.name)[0..4] AS neighbours\n"
    "ORDER BY connections DESC, entity ASC LIMIT 5"
)


def path(run_id: str) -> str:
    return str(DATA / "graphs" / f"{run_id}.rl")


def write_facts(run_id: str, facts: list[dict], step: str) -> None:
    with _lock:
        db = relate.Database(path(run_id))
        try:
            for f in facts:
                db.execute(
                    "MERGE (a:Entity {name:$s}) MERGE (b:Entity {name:$o}) "
                    "MERGE (a)-[r:RELATES {p:$p}]->(b) SET r.step=$step",
                    {"s": f["s"], "o": f["o"], "p": f["p"], "step": step})
        finally:
            db.close()


def focus_query(run_id: str) -> dict:
    with _lock:
        db = relate.Database(path(run_id), read_only=True)
        try:
            rows = db.execute(FOCUS_CYPHER).data
        finally:
            db.close()
    rows = [{"entity": r["entity"], "connections": int(r["connections"]), "neighbours": list(r["neighbours"] or [])} for r in rows]
    return {"cypher": FOCUS_CYPHER, "rows": rows, "focus": rows[0]["entity"] if rows else "the market"}


def focus_from_facts(facts: list[dict]) -> dict:
    c: Counter = Counter()
    for f in facts:
        c[f["s"]] += 1
        c[f["o"]] += 1
    rows = [{"entity": e, "connections": n, "neighbours": []} for e, n in c.most_common(5)]
    return {"cypher": "(naive agent: in-memory count, no graph)", "rows": rows, "focus": rows[0]["entity"] if rows else "the market"}
