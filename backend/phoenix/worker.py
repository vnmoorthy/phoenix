"""Durable worker process: connects the workflow runtime to Diagrid Catalyst."""
from __future__ import annotations

import os
import sys
import time

from . import env  # noqa: F401

from . import store  # noqa: E402
from .workflow import wfr  # noqa: E402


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
    store.worker_up("durable", pid, ready=False)
    t0 = time.time()
    try:
        wfr.start()
    except Exception as e:  # noqa: BLE001
        store.emit("worker_error", None, "durable", pid=pid, error=str(e)[:300])
        print("worker start failed:", e, file=sys.stderr, flush=True)
        sys.exit(2)
    store.worker_up("durable", pid, ready=True)
    store.emit("worker_ready", None, "durable", pid=pid, secs=round(time.time() - t0, 2))
    print(f"durable worker ready pid={pid} in {time.time() - t0:.2f}s", flush=True)
    try:
        while True:
            store.worker_up("durable", pid, ready=True)
            time.sleep(2)
    except KeyboardInterrupt:
        wfr.shutdown()


if __name__ == "__main__":
    main()
