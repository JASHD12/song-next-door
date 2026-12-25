"""Every run is written down with MLflow, in files on this disk: no server, no account, nothing leaves the machine.

MLflow's docs, read on 25 December 2026: a SQLite file is the default store. The older folder of text files gets no more updates,
and MLflow refuses it without a special switch (https://mlflow.org/docs/latest/self-hosting/architecture/backend-store/).
So the runs are in runs/mlflow.db and their files in runs/files/. Both stay out of git. What must last is in results/.
"""

from __future__ import annotations

import logging
import os
import subprocess
import time
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

HERE = Path(__file__).resolve().parent


def folder() -> Path:
    return Path(os.environ.get("LAB_RUNS") or HERE / "runs").resolve()


def _client():
    """MLflow is loaded only when it is needed: that takes two seconds."""
    os.environ["MLFLOW_DISABLE_TELEMETRY"] = os.environ["DO_NOT_TRACK"] = "true"
    os.environ["MLFLOW_DISABLE_AGENT_HINT"] = "1"
    import mlflow

    logging.getLogger("mlflow").setLevel(logging.WARNING)
    logging.getLogger("alembic").setLevel(logging.WARNING)
    folder().mkdir(parents=True, exist_ok=True)
    mlflow.set_tracking_uri(f"sqlite:///{folder()}/mlflow.db")
    return mlflow


def commit() -> str:
    """The commit of the code, with a + if files were changed after it."""

    def git(*words: str) -> str:
        return subprocess.run(["git", "-C", str(HERE), *words], capture_output=True, text=True, check=True).stdout.strip()

    try:
        return git("rev-parse", "--short=10", "HEAD") + ("+" if git("status", "--porcelain", "--", "..") else "")
    except (OSError, subprocess.CalledProcessError):
        return os.environ.get("LAB_COMMIT", "unknown")


def flat(numbers: dict, where: str = "") -> dict[str, float]:
    """{"a": {"b": 1}} -> {"a/b": 1}"""
    out = {}
    for k, v in numbers.items():
        path = f"{where}/{k}" if where else str(k)
        if isinstance(v, dict):
            out |= flat(v, path)
        elif isinstance(v, int | float) and not isinstance(v, bool):
            out[path] = v
    return out


@contextmanager
def tracked(family: str, name: str, settings: dict, tags: dict[str, str]) -> Iterator:
    """with tracked(...) as run: run.metrics({...}); run.file(path). A run that fails is kept as failed."""
    mlflow = _client()
    found = mlflow.get_experiment_by_name(family)
    number = found.experiment_id if found else mlflow.create_experiment(family, artifact_location=(folder() / "files").as_uri())

    class Run:
        def metrics(self, numbers: dict) -> None:
            mlflow.log_metrics({k: float(v) for k, v in flat(numbers).items()})

        def file(self, path: Path) -> None:
            mlflow.log_artifact(str(path))

    with mlflow.start_run(experiment_id=number, run_name=name, tags=tags | {"commit": commit()}):
        mlflow.log_params(settings)
        yield Run()


def runs(most: int = 30) -> list[str]:
    """The last runs as lines of text."""
    if not (folder() / "mlflow.db").exists():
        return []
    client = _client().MlflowClient()
    out = []
    for r in client.search_runs([e.experiment_id for e in client.search_experiments()], max_results=most):
        when = time.strftime("%Y-%m-%d %H:%M", time.gmtime(r.info.start_time / 1000))
        state = {"FINISHED": "done", "FAILED": "failed"}.get(r.info.status, "running or stopped")
        t, m = r.data.tags, r.data.metrics
        leads = ", ".join(f"{k[5:-5]} {v:+.2f}" for k, v in sorted(m.items()) if k.startswith("gate/") and k.endswith("/lead"))
        used = f"data {t.get('data', '')}  code {t.get('commit', '')}  {m.get('seconds', 0):.0f} s  {m.get('memory GB', 0):.1f} GB"
        out.append(f"{when}  {r.info.run_name:16s} {t.get('months', ''):5s} {state:7s} {used}  {leads}")
    return out
