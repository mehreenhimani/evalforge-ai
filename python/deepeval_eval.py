"""Run EvalForge golden cases with DeepEval metrics.

Usage:
    pip install deepeval
    python deepeval_eval.py [path-to-exported-deepeval.py]

Default: looks for ../evalforge-deepeval.py (the file downloaded from the
EvalForge UI). DeepEval judge metrics need a judge model configured, e.g.
OPENAI_API_KEY in your environment. No keys are stored in this script.
"""
import runpy
import sys
from pathlib import Path


def main() -> None:
    try:
        import deepeval  # noqa: F401
    except ImportError:
        sys.exit(
            "DeepEval is not installed.\n"
            "Install it with:  pip install deepeval\n"
            "Then set your judge-model API key (e.g. OPENAI_API_KEY) and re-run."
        )
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("evalforge-deepeval.py")
    if not path.exists():
        sys.exit(
            f"Export file not found: {path}\n"
            "Download 'DeepEval (.py)' from EvalForge AI first, "
            "or pass its path: python deepeval_eval.py path/to/evalforge-deepeval.py"
        )
    runpy.run_path(str(path), run_name="__main__")


if __name__ == "__main__":
    main()
