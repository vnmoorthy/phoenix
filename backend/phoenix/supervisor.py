"""Spawns the durable and ghost workers, SIGKILLs them on demand, resurrects them."""
from __future__ import annotations

import os
import signal
import subprocess
import sys
import threading
import time

from . import store
from .env import BACKEND, DATA, RESURRECT_SECS


class Worker:
    def __init__(self, name: str, module: str):
        self.name, self.module = name, module
        self.popen: subprocess.Popen | None = None
        self.started_at: float | None = None
        self.restarts = 0
        self.kills = 0
        self.down_until = 0.0
        self.ever_started = False
        self.enabled = True

    @property
    def pid(self) -> int | None:
        return self.popen.pid if self.popen else None

    def alive(self) -> bool:
        return self.popen is not None and self.popen.poll() is None

    def start(self) -> None:
        log = open(DATA / "logs" / f"{self.name}.log", "ab")
        self.popen = subprocess.Popen([sys.executable, "-u", "-m", f"phoenix.{self.module}"], cwd=str(BACKEND),
                                      stdout=log, stderr=log, start_new_session=True, env={**os.environ})
        self.started_at = time.time()
        if self.ever_started:
            self.restarts += 1
        self.ever_started = True
        store.emit("worker_started", None, self.name, pid=self.popen.pid, restarts=self.restarts)

    def kill(self, down_secs: float, kind: str) -> int | None:
        pid = self.pid if self.alive() else None
        if pid:
            try:
                os.kill(pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            try:
                self.popen.wait(timeout=3)
            except Exception:
                pass
            self.kills += 1
        self.down_until = time.time() + down_secs
        return pid

    def status(self) -> dict:
        row = store.q1("SELECT * FROM workers WHERE name=?", (self.name,)) or {}
        alive = self.alive()
        return {"pid": self.pid if alive else None, "alive": alive,
                "ready": bool(alive and row.get("pid") == self.pid and row.get("ready")),
                "started_at": self.started_at if alive else None, "restarts": self.restarts, "kills": self.kills,
                "resurrect_at": self.down_until if not alive and self.down_until > time.time() else None}


class Supervisor:
    def __init__(self):
        self.workers = {"durable": Worker("durable", "worker"), "ghost": Worker("ghost", "ghost")}
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def reap_stale(self) -> None:
        """Kill workers left over from a previous API process (they would compete for work)."""
        for row in store.q("SELECT name, pid FROM workers"):
            pid = row.get("pid")
            if not pid:
                continue
            try:
                cmd = subprocess.run(["ps", "-o", "command=", "-p", str(pid)], capture_output=True, text=True, timeout=2).stdout
            except Exception:
                cmd = ""
            if "phoenix." in cmd:
                try:
                    os.kill(pid, signal.SIGKILL)
                except OSError:
                    pass

    def start(self) -> None:
        self.reap_stale()
        self._thread = threading.Thread(target=self._loop, daemon=True, name="supervisor")
        self._thread.start()

    def _loop(self) -> None:
        while not self._stop.is_set():
            now = time.time()
            for w in self.workers.values():
                if not w.enabled or w.alive():
                    continue
                if w.popen is not None and w.popen.returncode not in (None, -9) and w.down_until < now:
                    # crashed on its own (not our SIGKILL): back off before retrying
                    store.emit("worker_crashed", None, w.name, code=w.popen.returncode)
                    w.down_until = now + 5
                    w.popen = None
                    continue
                if now >= w.down_until and not self._stop.is_set() and w.enabled:
                    w.start()
            time.sleep(0.25)

    def kill(self, targets: list[str], kind: str, down_secs: float | None = None) -> dict:
        down = RESURRECT_SECS if down_secs is None else down_secs
        pids = {}
        for t in targets:
            pids[t] = self.workers[t].kill(down, kind)
        store.x("INSERT INTO kills(ts, target, kind, durable_pid, ghost_pid) VALUES (?,?,?,?,?)",
                (time.time(), ",".join(targets), kind, pids.get("durable"), pids.get("ghost")))
        store.emit("worker_killed", None, None, targets=targets, pids=pids, kind=kind, resurrect_in=down,
                   signal="SIGKILL")
        return pids

    def shutdown(self) -> None:
        self._stop.set()
        for w in self.workers.values():
            w.enabled = False
            if w.alive():
                try:
                    os.kill(w.pid, signal.SIGKILL)
                except OSError:
                    pass
