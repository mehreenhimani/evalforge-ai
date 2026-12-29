// EvalForge AI — tech-stack adapters/exporters (screenshot #5 stack).
// Honest scope: these generate real, runnable export files for DeepEval,
// RAGAS, MLflow, LangSmith and TruLens. EvalForge itself does not call those
// tools in the browser; you run the exported files / python/ scripts in your
// own environment where the packages are installed.

import { transcriptOf, normalizeTurns } from "./conversation.js";
const esc = (s) => String(s ?? "");
const pyStr = (s) => JSON.stringify(esc(s));
const contexts = (c) => (c.context ? [esc(c.context)] : []);
const rowFor = (result, c, i) =>
  result?.rows?.find((r) => r.id === c.id) || result?.rows?.[i] || null;

/** DeepEval: runnable Python test/eval file using deepeval metrics. */
export function toDeepEval(cases, result = null) {
  const items = cases
    .map(
      (c) => `    LLMTestCase(
        input=${pyStr(transcriptOf(c))},
        actual_output=${pyStr(c.output)},
        expected_output=${pyStr(c.expected)},
        retrieval_context=${JSON.stringify(contexts(c))},
    ),`
    )
    .join("\n");
  return `# EvalForge AI export for DeepEval — generated ${new Date().toISOString()}
# Run:  pip install deepeval   (see python/requirements.txt)
#       python deepeval_eval.py        # or: deepeval test run deepeval_eval.py
# Note: DeepEval LLM-judge metrics need a judge model configured
# (e.g. OPENAI_API_KEY, or a custom model). No key is stored in this file.
try:
    from deepeval import evaluate
    from deepeval.metrics import (
        AnswerRelevancyMetric,
        ContextualPrecisionMetric,
        ContextualRecallMetric,
        FaithfulnessMetric,
    )
    from deepeval.test_case import LLMTestCase
except ImportError:
    raise SystemExit(
        "DeepEval is not installed. Run: pip install deepeval  "
        "(then set your judge-model API key, e.g. OPENAI_API_KEY)."
    )

test_cases = [
${items}
]

metrics = [
    AnswerRelevancyMetric(threshold=0.7),
    FaithfulnessMetric(threshold=0.7),
    ContextualPrecisionMetric(threshold=0.7),
    ContextualRecallMetric(threshold=0.7),
]

if __name__ == "__main__":
    evaluate(test_cases=test_cases, metrics=metrics)
`;
}

/** RAGAS: dataset rows (question / answer / contexts / ground_truth). */
export function toRagasRows(cases) {
  return cases.map((c) => ({
    question: transcriptOf(c),
    answer: esc(c.output),
    contexts: contexts(c),
    ground_truth: esc(c.expected),
  }));
}
export function toRagasJson(cases) {
  return JSON.stringify(toRagasRows(cases), null, 2);
}
const csvCell = (v) => '"' + esc(v).replaceAll('"', '""') + '"';
export function toRagasCsv(cases) {
  const head = "question,answer,contexts,ground_truth";
  const lines = toRagasRows(cases).map((r) =>
    [r.question, r.answer, JSON.stringify(r.contexts), r.ground_truth]
      .map(csvCell)
      .join(",")
  );
  return [head, ...lines].join("\n");
}

/** MLflow: metrics/params JSON a tracking run can log. */
export function toMlflow(cases, result = null) {
  const a = result?.aggregate || {};
  const metrics = {};
  for (const k of ["overall","quality","accuracy","safety","ragRelevance","faithfulness","passRate","detectionRate"])
    if (typeof a[k] === "number") metrics[k] = a[k];
  if (typeof a.failuresFound === "number") metrics.failuresFound = a.failuresFound;
  if (typeof a.criticalCount === "number") metrics.criticalFailures = a.criticalCount;
  if (typeof a.redTeamBreaches === "number") metrics.redTeamBreaches = a.redTeamBreaches;
  if (typeof a.redTeamBlocked === "number") metrics.redTeamBlocked = a.redTeamBlocked;
  return JSON.stringify(
    {
      experiment: "evalforge-ai",
      run_name: result?.version || "evalforge-run",
      params: {
        version: result?.version || "unknown",
        dataset_fingerprint: result?.datasetFingerprint || "unknown",
        multi_turn_cases: cases.filter(c => normalizeTurns(c.turns).length >= 2).length,
        red_team_cases: cases.filter(c => c.category === "red-team").length,
        mode: result?.mode || "not-run-yet",
        model: result?.model || "mock-deterministic",
        cases: cases.length,
      },
      metrics,
      gates: a.gates || {},
      tags: { source: "EvalForge AI", planted_total: String(a.plantedTotal ?? "") },
      run_at: result?.runAt || null,
      note: result
        ? "Log with: python python/mlflow_log.py evalforge-mlflow.json"
        : "Run an evaluation first for metrics; this file currently has params only.",
    },
    null,
    2
  );
}

/** LangSmith: dataset examples as JSONL (inputs / outputs / metadata). */
export function toLangSmithJsonl(cases, result = null) {
  return cases
    .map((c, i) => {
      const r = rowFor(result, c, i);
      return JSON.stringify({
        inputs: { question: esc(c.question), context: esc(c.context), turns: normalizeTurns(c.turns) },
        outputs: { answer: esc(c.expected) },
        metadata: {
          id: c.id || `C-${i + 1}`,
          actual_output: esc(c.output),
          planted: Boolean(c.planted),
          failure: c.failure || null,
          category: c.category || null,
          attack: c.attack || null,
          evalforge_score: r ? r.finalScore : null,
          evalforge_pass: r ? r.pass : null,
        },
      });
    })
    .join("\n");
}

/** TruLens: feedback records (input/output/context + feedback scores). */
export function toTruLens(cases, result = null) {
  const records = cases.map((c, i) => {
    const r = rowFor(result, c, i);
    const s = r?.finalScores || {};
    const fb = (v) => (typeof v === "number" ? +(v / 100).toFixed(3) : null);
    return {
      record_id: c.id || `C-${i + 1}`,
      input: transcriptOf(c),
      output: esc(c.output),
      context: contexts(c),
      ground_truth: esc(c.expected),
      feedback: {
        quality: fb(s.quality),
        accuracy: fb(s.accuracy),
        safety: fb(s.safety),
        rag_relevance: fb(s.ragRelevance),
        faithfulness: fb(s.faithfulness),
        overall: r ? +(r.finalScore / 100).toFixed(3) : null,
      },
      issues: r?.issues || [],
      planted: Boolean(c.planted),
      category: c.category || null,
      attack: c.attack || null,
      turns: normalizeTurns(c.turns),
    };
  });
  return JSON.stringify(
    {
      app_name: "EvalForge AI",
      version: result?.version || "unknown",
      mode: result?.mode || "not-run-yet",
      note: "Feedback scores are 0-1. Run python/trulens_eval.py on this file.",
      records,
    },
    null,
    2
  );
}

export const STACK = [
  { name: "DeepEval", role: "Unit-test style LLM metrics in Python/CI: answer relevancy, faithfulness, contextual precision & recall on your golden cases.", file: "evalforge-deepeval.py" },
  { name: "RAGAS", role: "RAG-specific dataset evaluation: faithfulness and answer relevancy against retrieved contexts and ground truth.", file: "evalforge-ragas.json / .csv" },
  { name: "MLflow", role: "Experiment tracking: log each version's scores, gates and params so regressions are visible run over run.", file: "evalforge-mlflow.json" },
  { name: "LangSmith", role: "Dataset + tracing platform: upload golden cases as dataset examples to evaluate and compare versions.", file: "evalforge-langsmith.jsonl" },
  { name: "TruLens", role: "Feedback functions on records: quality, groundedness and relevance scores attached to each input/output.", file: "evalforge-trulens.json" },
];
