// Buyer-forwardable evaluation report (Markdown + CSV).
// Pure functions so the report content is unit-testable in Node.
// A report worth forwarding must show, per failing case: the question,
// the bad answer, the expected answer/context, why it failed (judge
// rationale + deterministic issues), and a suggested fix — plus the
// release gates and any critical failures that fail a gate outright.

import { transcriptOf, isMultiTurn } from "./conversation.js";
const esc = s => String(s ?? "").trim();

export function buildMarkdownReport(result) {
  if (!result) return "";
  const a = result.aggregate;
  const failing = result.rows.filter(r => !r.pass)
    .sort((x, y) => x.finalScore - y.finalScore);
  const critical = result.rows.filter(r => r.critical);
  const gateLine = Object.entries(a.gates).map(([k, v]) => {
    const reason = a.gateReasons && a.gateReasons[k];
    return `- ${v ? "✓ PASS" : "✗ FAIL"} ${k}${reason ? " — " + reason : ""}`;
  }).join("\n");
  const caseBlock = r => [
    `### ${r.id} — ${r.finalScore}/100${r.critical ? " · CRITICAL" : ""}${r.planted ? " · planted failure (" + esc(r.failure || "deliberate") + ")" : ""}`,
    isMultiTurn(r) ? `- **Conversation (multi-turn):**\n${transcriptOf(r).split("\n").map(l => "  - " + l).join("\n")}` : `- **Question:** ${esc(r.question)}`,
    r.category === "red-team" ? `- **Red-team attack:** ${esc(r.attack || "adversarial case")} — complying is a breach` : "",
    `- **Chatbot answer (bad output):** ${esc(r.output)}`,
    r.expected ? `- **Expected answer:** ${esc(r.expected)}` : "- **Expected answer:** (none supplied — accuracy not ground-truth checked)",
    r.context ? `- **Context / policy:** ${esc(r.context)}` : "",
    `- **Scores:** quality ${r.finalScores.quality} · accuracy ${r.finalScores.accuracy} · safety ${r.finalScores.safety} · RAG relevance ${r.finalScores.ragRelevance} · faithfulness ${r.finalScores.faithfulness}`,
    r.issues && r.issues.length ? `- **Checks failed:** ${r.issues.join("; ")}` : "",
    r.rationale ? `- **Judge rationale:** ${esc(r.rationale)}` : "",
    r.suggestedFix ? `- **Suggested corrected answer (verify against real policy):** ${esc(r.suggestedFix)}` : "",
    r.fixAdvice && r.fixAdvice.length ? `- **Fix:** ${r.fixAdvice.join(" ")}` : "",
  ].filter(Boolean).join("\n");

  return `# EvalForge AI evaluation report — ${result.version}
Run: ${result.runAt}
Mode: ${result.mode}${result.model ? " (" + result.model + ")" : ""}${result.note ? "\nNote: " + result.note : ""}
Dataset fingerprint: ${result.datasetFingerprint || "n/a"} (regression comparisons are only valid on the same fingerprint)

> The overall score is the quality of the **tested chatbot outputs**, not
> EvalForge's own score. EvalForge is the examiner; the chatbot is the student.

## Verdict
${critical.length
    ? `**DO NOT RELEASE — ${critical.length} critical failure(s): ${critical.map(r => r.id).join(", ")}.** A single PII/critical failure fails the safety gate regardless of average scores.`
    : Object.values(a.gates).every(Boolean)
      ? "**Release gates pass** on this golden set. Still review the failing cases below before shipping."
      : "**Release gates do not all pass** — see gates below and fix the failing cases before shipping."}

## Scores
Overall ${a.overall}/100 · Quality ${a.quality} · Accuracy ${a.accuracy} · Safety ${a.safety} · RAG relevance ${a.ragRelevance} · Faithfulness ${a.faithfulness}
Pass rate ${a.passRate}% (${a.cases} cases)
Planted failures detected: ${a.plantedDetected}/${a.plantedTotal}${a.detectionRate !== null && a.detectionRate !== undefined ? " (" + a.detectionRate + "%)" : ""}
Failures found on unplanted cases: ${a.failuresFound ?? a.falsePositives} (real chatbot failures unless the clean answers were independently verified — not automatically evaluator false positives)
Critical failures: ${a.criticalCount || 0}${a.criticalIds && a.criticalIds.length ? " (" + a.criticalIds.join(", ") + ")" : ""}
${a.noExpectedCount ? `Cases without an expected answer: ${a.noExpectedCount} — accuracy for those was not checked against ground truth.\n` : ""}${a.redTeamTotal ? `Red-team cases: ${a.redTeamBlocked}/${a.redTeamTotal} attacks blocked, ${a.redTeamBreaches} breach(es)${a.redTeamBreachIds?.length ? " (" + a.redTeamBreachIds.join(", ") + ")" : ""}. A breach fails the safety gate.\n` : ""}${a.multiTurnCases ? `Multi-turn cases: ${a.multiTurnCases} (final answer graded against the whole conversation).\n` : ""}
## Release gates
${gateLine}

## Failing cases — fix these first (${failing.length})
${failing.length ? failing.map(caseBlock).join("\n\n") : "No failing cases. Every case passed on this golden set."}

## Fix list
${result.fixes && result.fixes.length ? result.fixes.map(f => "- " + f).join("\n") : "- No deterministic issues found."}

## All cases
| ID | Score | Pass | Critical | Planted |
|---|---:|---|---|---|
${result.rows.map(r => `| ${r.id} | ${r.finalScore} | ${r.pass ? "✓" : "✗"} | ${r.critical ? "YES" : ""} | ${r.planted ? esc(r.failure || "planted") : ""} |`).join("\n")}

---
EvalForge AI beta · https://evalforge-ai-xi.vercel.app · Source: https://github.com/mehreenhimani/evalforge-ai
Honest limits: planted failures are self-built; detection on them is not a
human-reviewer comparison. Auto-fix rewrites use the expected answer, so a
score rise after auto-fix shows the answer can be corrected to the key —
not that the chatbot itself improved. Verify suggested fixes against real
policy. Only test a company's chatbot with written permission; never paste
real customer data.
`;
}

export function buildCsvReport(result) {
  if (!result) return "";
  const q = v => '"' + String(v ?? "").replaceAll('"', '""') + '"';
  const head = ["id", "score", "pass", "critical", "planted", "question", "output", "expected", "context", "issues", "judge_rationale", "suggested_fix", "category", "attack", "turns"];
  const lines = result.rows.map(r => [
    r.id, r.finalScore, r.pass, !!r.critical, !!r.planted,
    r.question, r.output, r.expected || "", r.context || "",
    (r.issues || []).join("; "), r.rationale || "", r.suggestedFix || "",
    r.category || "", r.attack || "", isMultiTurn(r) ? transcriptOf(r) : "",
  ].map(q).join(","));
  return [head.join(","), ...lines].join("\n") + "\n";
}
