# EvalForge AI — Python evaluation stack

EvalForge (web app) exports your golden cases and results in the native
formats of the five tools from the AI Evaluation Pipeline stack. These
scripts run those exports in your own Python environment. Nothing here
phones home, and no API keys are stored in code — set keys as environment
variables only.

## Install (only what you use)

```bash
pip install -r requirements.txt
```

## Workflow

1. In EvalForge AI, pick a golden set and **Run evaluation**.
2. In **Tech stack exports**, download the file for your tool.
3. Run the matching script:

| Tool | Export from EvalForge | Run |
|---|---|---|
| DeepEval | `evalforge-deepeval.py` | `python deepeval_eval.py evalforge-deepeval.py` |
| RAGAS | `evalforge-ragas.json` (or `.csv`) | `python ragas_eval.py evalforge-ragas.json` |
| MLflow | `evalforge-mlflow.json` | `python mlflow_log.py evalforge-mlflow.json` then `mlflow ui` |
| LangSmith | `evalforge-langsmith.jsonl` | `LANGSMITH_API_KEY=... python langsmith_upload.py evalforge-langsmith.jsonl` |
| TruLens | `evalforge-trulens.json` | `python trulens_eval.py evalforge-trulens.json` |

## What each tool does in the pipeline

- **DeepEval** — unit-test style LLM metrics (answer relevancy, faithfulness,
  contextual precision/recall) you can run in CI on every prompt/model change.
- **RAGAS** — RAG-specific evaluation of faithfulness and answer relevancy
  against retrieved contexts and ground-truth answers.
- **MLflow** — experiment tracking: every EvalForge run becomes a tracked run
  with params, metrics and gate tags, so regressions are visible over time.
- **LangSmith** — dataset and tracing platform: golden cases become a
  versioned dataset for evaluation and comparison.
- **TruLens** — feedback functions attached to records: quality, groundedness
  and relevance scores per input/output.

## Keys and honesty notes

- DeepEval/RAGAS judge metrics need a judge model key (e.g. `OPENAI_API_KEY`)
  in your environment. LangSmith needs `LANGSMITH_API_KEY`.
- Scripts fail with a clear install message if a package is missing.
- EvalForge scores in the export may come from mock/deterministic mode —
  the export records the mode. Do not present mock scores as judge results.
