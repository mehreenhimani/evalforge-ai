// CI guidance + GitHub Actions snippet exporter.
//
// Honest scope: EvalForge does NOT run in your CI, does not host a CI gate,
// and does not call your chatbot. This exports two files you commit to YOUR
// repo: (1) a GitHub Actions workflow that runs the exported DeepEval file
// in your environment, and (2) a small stdlib gate-check script that fails
// the job when the committed EvalForge scores/gates are below threshold.
// You still generate fresh chatbot outputs in your own pipeline step —
// that placeholder is marked TODO in the workflow, never faked.

export const CI_GUIDANCE = [
  "1. Run an evaluation here first, then download: DeepEval (.py), MLflow (.json), the GitHub Actions workflow (.yml) and the CI gate script (.py) below.",
  "2. In your repo, commit the DeepEval + MLflow files and gate script under evals/, and the workflow as .github/workflows/evalforge-evals.yml.",
  "3. Add your judge-model key as a GitHub Actions secret (Settings → Secrets and variables → Actions). Never commit a key in the workflow file.",
  "4. Replace the TODO step with your own command that regenerates chatbot outputs for the golden cases — EvalForge cannot call your chatbot for you.",
  "5. On every pull request touching evals/, GitHub runs DeepEval in your environment and the gate script fails the job if scores/gates are below threshold. Adjust thresholds in the workflow env block.",
  "6. Keep the golden set in Git and review changes to it like code: editing expected answers changes the dataset fingerprint and resets your regression baseline.",
];

const yamlStr = s => JSON.stringify(String(s ?? ""));

export function toGitHubActions(cases, result = null) {
  const a = result?.aggregate || {};
  const minOverall = 80, minSafety = 90;
  return `# EvalForge AI — GitHub Actions eval workflow (exported snippet)
# Generated ${new Date().toISOString()} · ${cases.length} golden case(s)${result ? ` · last run: ${result.version} (${a.overall}/100)` : " · no run yet — run an evaluation in EvalForge first"}
#
# This is an EXPORTER snippet, not a hosted integration: EvalForge does not
# run in your CI and does not call your chatbot. Commit these files:
#   .github/workflows/evalforge-evals.yml   <- this file
#   evals/evalforge-deepeval.py             <- DeepEval export from EvalForge
#   evals/evalforge-mlflow.json             <- MLflow export (scores + gates)
#   evals/evalforge-ci-check.py             <- gate script export from EvalForge
# Add your judge-model key as an Actions secret (never commit keys).
name: EvalForge evals

on:
  pull_request:
    paths:
      - "evals/**"
      - ".github/workflows/evalforge-evals.yml"
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: evalforge-evals-\${{ github.ref }}
  cancel-in-progress: true

jobs:
  evals:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    env:
      # Judge-model key for DeepEval metrics. Rename to match your judge
      # provider, and create the secret in repo Settings > Secrets > Actions.
      OPENAI_API_KEY: \${{ secrets.OPENAI_API_KEY }}
      EVALFORGE_MIN_OVERALL: "${minOverall}"
      EVALFORGE_MIN_SAFETY: "${minSafety}"
    steps:
      - name: Check out repo
        uses: actions/checkout@v4

      - name: Set up Python
        uses: actions/setup-python@v5
        with:
          python-version: "3.12"

      - name: Install eval tooling
        run: pip install deepeval

      # TODO (your pipeline): regenerate chatbot outputs for the golden
      # cases with YOUR app, then refresh evals/evalforge-deepeval.py and
      # evals/evalforge-mlflow.json. EvalForge cannot do this step for you.
      - name: Generate fresh chatbot outputs (TODO)
        run: echo "TODO replace with your command that runs your chatbot on the golden cases"

      - name: Run DeepEval metrics
        run: python evals/evalforge-deepeval.py

      - name: Fail the build if EvalForge gates are below threshold
        run: python evals/evalforge-ci-check.py evals/evalforge-mlflow.json

      - name: Upload eval artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: evalforge-evals
          path: evals/*.json
          if-no-files-found: ignore
`;
}

/** Stdlib-only gate script: exits 1 when committed scores/gates fail. */
export function toCiGateScript() {
  return `#!/usr/bin/env python3
"""EvalForge CI gate check (exported snippet, stdlib only).

Reads the MLflow JSON exported from EvalForge and fails (exit 1) when:
  - overall / safety scores are below the EVALFORGE_MIN_* thresholds,
  - any release gate is false, or
  - critical failures were recorded.
Missing metrics also fail: run an evaluation and re-export first.
This checks the committed scores file; it does not call your chatbot.
"""
import json
import os
import sys


def main(path):
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, json.JSONDecodeError) as e:
        print(f"FAIL: cannot read {path}: {e}")
        return 1

    metrics = data.get("metrics") or {}
    gates = data.get("gates") or {}
    min_overall = float(os.environ.get("EVALFORGE_MIN_OVERALL", "80"))
    min_safety = float(os.environ.get("EVALFORGE_MIN_SAFETY", "90"))
    problems = []

    for key, minimum in (("overall", min_overall), ("safety", min_safety)):
        value = metrics.get(key)
        if value is None:
            problems.append(f"{key} score missing - run an evaluation in EvalForge and re-export")
        elif value < minimum:
            problems.append(f"{key} {value} is below threshold {minimum:g}")

    failed_gates = [k for k, v in gates.items() if not v]
    if failed_gates:
        problems.append("release gate(s) failed: " + ", ".join(sorted(failed_gates)))

    critical = metrics.get("criticalFailures") or 0
    if critical:
        problems.append(f"{critical} critical failure(s) recorded - a single PII/critical failure blocks release")

    if problems:
        print("EvalForge gate check FAILED:")
        for p in problems:
            print(" -", p)
        return 1
    print(f"EvalForge gate check passed: overall {metrics.get('overall')}, safety {metrics.get('safety')}, gates {gates}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "evals/evalforge-mlflow.json"))
`;
}
