"""Upload an EvalForge LangSmith export as a LangSmith dataset.

Usage:
    pip install langsmith
    export LANGSMITH_API_KEY=...        # your key, never hardcode it
    python langsmith_upload.py [evalforge-langsmith.jsonl] [dataset-name]
"""
import json
import os
import sys
from pathlib import Path


def main() -> None:
    try:
        from langsmith import Client
    except ImportError:
        sys.exit(
            "LangSmith SDK is not installed.\n"
            "Install it with:  pip install langsmith\n"
            "Then set LANGSMITH_API_KEY in your environment and re-run."
        )
    if not os.environ.get("LANGSMITH_API_KEY"):
        sys.exit(
            "LANGSMITH_API_KEY is not set.\n"
            "Get a key from smith.langchain.com, then:\n"
            "  export LANGSMITH_API_KEY=<your-key>\n"
            "Never paste the key into code or chat."
        )
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("evalforge-langsmith.jsonl")
    name = sys.argv[2] if len(sys.argv) > 2 else "evalforge-golden-set"
    if not path.exists():
        sys.exit(
            f"Export file not found: {path}\n"
            "Download 'LangSmith (.jsonl)' from EvalForge AI first, "
            "or pass its path: python langsmith_upload.py path/to/file.jsonl"
        )
    examples = [
        json.loads(line)
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    client = Client()
    dataset = client.create_dataset(
        dataset_name=name,
        description="Golden cases exported from EvalForge AI",
    )
    client.create_examples(
        inputs=[e["inputs"] for e in examples],
        outputs=[e.get("outputs", {}) for e in examples],
        metadata=[e.get("metadata", {}) for e in examples],
        dataset_id=dataset.id,
    )
    print(f"Uploaded {len(examples)} examples to LangSmith dataset '{name}'.")


if __name__ == "__main__":
    main()
