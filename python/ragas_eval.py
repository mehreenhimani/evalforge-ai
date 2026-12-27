"""Evaluate an EvalForge RAGAS export with RAGAS metrics.

Usage:
    pip install ragas datasets
    python ragas_eval.py [evalforge-ragas.json]

RAGAS metrics use an LLM judge; configure your provider key in the
environment (e.g. OPENAI_API_KEY). No keys are stored in this script.
Supports both the EvalForge columns (question/answer/contexts/ground_truth)
and newer RAGAS column names.
"""
import json
import sys
from pathlib import Path


def main() -> None:
    try:
        from ragas import evaluate
        from ragas.metrics import answer_relevancy, faithfulness
    except ImportError:
        sys.exit(
            "RAGAS is not installed.\n"
            "Install it with:  pip install ragas datasets\n"
            "Then set your judge-model API key (e.g. OPENAI_API_KEY) and re-run."
        )
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("evalforge-ragas.json")
    if not path.exists():
        sys.exit(
            f"Export file not found: {path}\n"
            "Download 'RAGAS (.json)' from EvalForge AI first, "
            "or pass its path: python ragas_eval.py path/to/evalforge-ragas.json"
        )
    rows = json.loads(path.read_text(encoding="utf-8"))
    # Normalise to the column names your installed RAGAS version expects.
    try:
        from ragas import EvaluationDataset, SingleTurnSample

        samples = [
            SingleTurnSample(
                user_input=r["question"],
                response=r["answer"],
                retrieved_contexts=r.get("contexts") or [],
                reference=r.get("ground_truth") or "",
            )
            for r in rows
        ]
        dataset = EvaluationDataset(samples=samples)
    except ImportError:  # older RAGAS: HuggingFace datasets format
        from datasets import Dataset

        dataset = Dataset.from_list(rows)
    result = evaluate(dataset=dataset, metrics=[faithfulness, answer_relevancy])
    print(result)


if __name__ == "__main__":
    main()
