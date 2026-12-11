"""SQLite run ledger shared by the API, the durable worker and the ghost worker.

Everything the UI shows is derived from here: events (the live stream),
executions (one row per activity attempt, with the PID that ran it), facts,
the sandbox purchase ledger (side effects) and worker state.
"""
from __future__ import annotations

import json
import os
import sqlite3
import time
from contextlib import contextmanager
from typing import Any

from .env import DATA

DB_PATH = DATA / "phoenix.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, lane TEXT, twin_id TEXT, mission TEXT, template TEXT,
  status TEXT, created_at REAL, finished_at REAL, result TEXT, require_approval INTEGER, generation INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT, ts REAL, run_id TEXT, lane TEXT, type TEXT, data TEXT);
CREATE TABLE IF NOT EXISTS executions(id INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT, lane TEXT, step TEXT,
  attempt INTEGER, pid INTEGER, started_at REAL, ended_at REAL, status TEXT, tokens INTEGER DEFAULT 0,
  cost REAL DEFAULT 0, output TEXT, error TEXT, generation INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS facts(id INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT, s TEXT, p TEXT, o TEXT, step TEXT,
  UNIQUE(run_id, s, p, o));
CREATE TABLE IF NOT EXISTS purchases(id INTEGER PRIMARY KEY AUTOINCREMENT, idem_key TEXT, run_id TEXT, lane TEXT,
  step TEXT, kind TEXT, amount REAL, ts REAL, deduped INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS outbox(idem_key TEXT PRIMARY KEY, run_id TEXT, lane TEXT, kind TEXT, payload TEXT,
  count INTEGER, first_ts REAL, last_ts REAL);
CREATE TABLE IF NOT EXISTS chaos(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, lane TEXT, remaining INTEGER, created_at REAL);
CREATE TABLE IF NOT EXISTS kills(id INTEGER PRIMARY KEY AUTOINCREMENT, ts REAL, target TEXT, kind TEXT, durable_pid INTEGER, ghost_pid INTEGER);
CREATE TABLE IF NOT EXISTS graph_queries(run_id TEXT PRIMARY KEY, cypher TEXT, rows TEXT, focus TEXT, ts REAL);
CREATE TABLE IF NOT EXISTS workers(name TEXT PRIMARY KEY, pid INTEGER, started_at REAL, ready INTEGER, restarts INTEGER DEFAULT 0,
  kills INTEGER DEFAULT 0, heartbeat REAL);
CREATE INDEX IF NOT EXISTS ix_exec_run ON executions(run_id, lane, step);
CREATE INDEX IF NOT EXISTS ix_events_id ON events(id);
"""


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=15, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA busy_timeout=15000")
    return conn


@contextmanager
def db():
    conn = connect()
    try:
        yield conn
    finally:
        conn.close()


def init() -> None:
    with db() as c:
        c.executescript(SCHEMA)


def q(sql: str, args: tuple = ()) -> list[dict]:
    with db() as c:
        return [dict(r) for r in c.execute(sql, args).fetchall()]


def q1(sql: str, args: tuple = ()) -> dict | None:
    rows = q(sql, args)
    return rows[0] if rows else None


def x(sql: str, args: tuple = ()) -> int:
    with db() as c:
        cur = c.execute(sql, args)
        return cur.lastrowid


def emit(type_: str, run_id: str | None = None, lane: str | None = None, **data: Any) -> None:
    x("INSERT INTO events(ts, run_id, lane, type, data) VALUES (?,?,?,?,?)",
      (time.time(), run_id, lane, type_, json.dumps(data, default=str)))


def set_run(run_id: str, **fields: Any) -> None:
    if not fields:
        return
    cols = ", ".join(f"{k}=?" for k in fields)
    vals = [json.dumps(v) if k == "result" and v is not None else v for k, v in fields.items()]
    x(f"UPDATE runs SET {cols} WHERE id=?", (*vals, run_id))


def get_run(run_id: str) -> dict | None:
    r = q1("SELECT * FROM runs WHERE id=?", (run_id,))
    if r and r.get("result"):
        try:
            r["result"] = json.loads(r["result"])
        except Exception:
            pass
    if r:
        r["require_approval"] = bool(r["require_approval"])
    return r


# ---- chaos -----------------------------------------------------------------

def add_chaos(kind: str, lanes: list[str], remaining: int = 1) -> None:
    for lane in lanes:
        x("INSERT INTO chaos(kind, lane, remaining, created_at) VALUES (?,?,?,?)", (kind, lane, remaining, time.time()))


def take_chaos(lane: str) -> str | None:
    """Atomically consume one pending chaos token for this lane."""
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        row = c.execute("SELECT id, kind, remaining FROM chaos WHERE lane=? AND remaining>0 ORDER BY id LIMIT 1", (lane,)).fetchone()
        if not row:
            c.execute("COMMIT")
            return None
        c.execute("UPDATE chaos SET remaining=remaining-1 WHERE id=?", (row["id"],))
        c.execute("COMMIT")
        return row["kind"]


# ---- workers -----------------------------------------------------------------

def worker_up(name: str, pid: int, ready: bool) -> None:
    now = time.time()
    with db() as c:
        c.execute("INSERT INTO workers(name, pid, started_at, ready, heartbeat) VALUES (?,?,?,?,?) "
                  "ON CONFLICT(name) DO UPDATE SET pid=excluded.pid, ready=excluded.ready, heartbeat=excluded.heartbeat, "
                  "started_at=CASE WHEN workers.pid=excluded.pid THEN workers.started_at ELSE excluded.started_at END",
                  (name, pid, now, 1 if ready else 0, now))


def pid_alive(pid: int | None) -> bool:
    if not pid:
        return False
    try:
        os.kill(pid, 0)
    except OSError:
        return False
    # zombie check (child of the API process that has exited but not been reaped)
    try:
        import subprocess
        out = subprocess.run(["ps", "-o", "stat=", "-p", str(pid)], capture_output=True, text=True, timeout=2).stdout.strip()
        return bool(out) and not out.startswith("Z")
    except Exception:
        return True
