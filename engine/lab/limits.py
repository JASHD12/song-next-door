"""Keeps a run small, because the machine is shared: two threads, low priority, and a stop before too much memory is used."""

from __future__ import annotations

import ctypes
import gc
import os
import sys
import threading
import time

THREADS = 2
MOST_GB = 3.0
_THREADS = {
    k: str(THREADS) for k in ("PYTHON_CPU_COUNT", "OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "OMP_THREAD_LIMIT", "ARROW_IO_THREADS", "NUMEXPR_NUM_THREADS")
}
# No tool reports home (HANDOVER.md, section 4). MLflow counts its users by default:
# https://github.com/mlflow/mlflow/blob/master/docs/docs/community/usage-tracking.mdx
ENVIRONMENT = _THREADS | {
    "MLFLOW_DISABLE_TELEMETRY": "true",
    "DO_NOT_TRACK": "true",
    "MLFLOW_DISABLE_AGENT_HINT": "1",
    "MALLOC_ARENA_MAX": "2",  # these two: memory that is free goes back to the machine
    "ARROW_DEFAULT_MEMORY_POOL": "system",
}


def small(module: str = "lab") -> None:
    """Starts Python once more if the settings are missing: the libraries read them only when they are loaded."""
    if any(os.environ.get(k) != v for k, v in ENVIRONMENT.items()):
        os.execve(sys.executable, [sys.executable, "-m", module, *sys.argv[1:]], os.environ | ENVIRONMENT)
    if os.nice(0) < 10:
        os.nice(10)


def _status(key: str) -> float:
    with open("/proc/self/status", encoding="ascii") as f:
        return next(int(line.split()[1]) for line in f if line.startswith(key + ":")) / 1e6


def highest() -> float:
    """The most memory that this process ever used, in GB."""
    return round(_status("VmHWM"), 2)


def free() -> None:
    """Gives memory back between two parts of a run. Python alone would keep it."""
    gc.collect()
    if sys.platform == "linux":
        ctypes.CDLL("libc.so.6").malloc_trim(0)


def guard(most: float | None = None) -> None:
    """Ends the process when it needs more than `most` GB. LAB_MOST_GB sets another limit on a machine of one's own."""
    limit = most or float(os.environ.get("LAB_MOST_GB", MOST_GB))

    def watch() -> None:
        while True:
            if _status("VmRSS") > limit:
                print(f"STOP: more than {limit} GB of memory", file=sys.stderr, flush=True)
                os._exit(4)
            time.sleep(0.1)

    if sys.platform == "linux":
        threading.Thread(target=watch, daemon=True).start()
