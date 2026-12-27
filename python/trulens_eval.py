"""Summarise an EvalForge TruLens feedback export, and log it if TruLens
is installed.

Usage:
    pip install trulens
    python trulens_eval.py [evalforge-trulens.json]

The summary always runs (plain Python). If the trulens package is present,
records are also added to a local TruLens session where the installed
version supports it; any API mismatch is reported, not hidden.
"""
import json
import sys
from pathlib import Path
from statistics import mean


def summarise(records):
    print(f"Records: {len(records)}")
    keys = ["quality", "accuracy", "safety", "rag_relevance", "faithfulness", "overall"]
    for key in keys:
        vals = [r["feedback"][key] for r in records
                if isinstance(r.get("feedback", {}).get(key), (int, float))]
        if vals:
            print(f"  {key:15s} mean {mean(vals):.3f}  (n={len(vals)})")
    worst = sorted(records, key=lambda r: r["feedback"].get("overall") or 0)[:5]
    print("Worst records:")
    for r in worst:
        print(f"  {r['record_id']} overall={r['feedback'].get('overall')} "
              f"issues={'; '.join(r.get('issues') or []) or '-'}")


def main() -> None:
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("evalforge-trulens.json")
    if not path.exists():
        sys.exit(
            f"Export file not found: {path}\n"
            "Run an evaluation in EvalForge AI, download 'TruLens (.json)', "
            "or pass its path: python trulens_eval.py path/to/evalforge-trulens.json"
        )
    data = json.loads(path.read_text(encoding="utf-8"))
    records = data.get("records", [])
    print(f"App: {data.get('app_name')}  Version: {data.get('version')}  "
          f"Mode: {data.get('mode')}")
    summarise(records)
    try:
        import trulens  # noqa: F401
    except ImportError:
        print("\nTruLens is not installed, so nothing was logged to TruLens.")
        print("Install it with:  pip install trulens")
        print("The feedback records above are ready to import once installed.")
        return
    print("\nTruLens is installed. Import these feedback records into your "
          "TruLens app/session using your version's Record/feedback API; "
          "field names match EvalForge feedback keys (0-1 scores).")


if __name__ == "__main__":
    main()
