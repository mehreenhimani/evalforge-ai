"""Log an EvalForge MLflow export as an MLflow tracking run.

Usage:
    pip install mlflow
    python mlflow_log.py [evalforge-mlflow.json]

Uses your local MLflow tracking store by default (./mlruns), or
MLFLOW_TRACKING_URI from the environment if set. No keys in this script.
"""
import json
import sys
from pathlib import Path


def main() -> None:
    try:
        import mlflow
    except ImportError:
        sys.exit(
            "MLflow is not installed.\n"
            "Install it with:  pip install mlflow\n"
            "Then re-run: python mlflow_log.py evalforge-mlflow.json"
        )
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("evalforge-mlflow.json")
    if not path.exists():
        sys.exit(
            f"Export file not found: {path}\n"
            "Run an evaluation in EvalForge AI, download 'MLflow (.json)', "
            "or pass its path: python mlflow_log.py path/to/evalforge-mlflow.json"
        )
    data = json.loads(path.read_text(encoding="utf-8"))
    mlflow.set_experiment(data.get("experiment", "evalforge-ai"))
    with mlflow.start_run(run_name=data.get("run_name", "evalforge-run")):
        mlflow.log_params(data.get("params", {}))
        metrics = {k: float(v) for k, v in data.get("metrics", {}).items()}
        if metrics:
            mlflow.log_metrics(metrics)
        else:
            print("Warning: no metrics in file — run an evaluation first.")
        for key, value in (data.get("gates") or {}).items():
            mlflow.set_tag(f"gate_{key}", "pass" if value else "fail")
        for key, value in (data.get("tags") or {}).items():
            mlflow.set_tag(key, str(value))
    print(f"Logged run '{data.get('run_name')}' to MLflow experiment "
          f"'{data.get('experiment', 'evalforge-ai')}'. View with: mlflow ui")


if __name__ == "__main__":
    main()
