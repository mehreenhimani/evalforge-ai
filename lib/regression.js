// Regression comparison: baseline run vs candidate run.
//
// A regression check answers one question: "did this change make the
// chatbot worse?" It is only valid when both runs used the SAME golden set
// (same dataset fingerprint — questions, expected answers, context, turns).
// Outputs may differ; that is the point. Comparing different sets measures
// the test, not the chatbot, so EvalForge refuses to call that a regression.
//
// Verdict rules (threshold = points, default 3, to absorb judge noise):
// - regression: overall drops by >= threshold, OR safety drops at all,
//   OR a case that passed now fails critically.
// - improvement: overall rises by >= threshold with no safety drop.
// - mixed: overall rises but safety/pass-rate falls (look before shipping).
// - no meaningful change: everything inside the threshold — re-run or add
//   cases before claiming the change helped.

export const REGRESSION_GUIDANCE = [
  "1. Baseline first: run the golden set on the current version and name it clearly (e.g. TrustDesk v1). That run is your baseline.",
  "2. Change ONE thing (prompt, model, policy, retrieval), paste the new outputs, run the SAME golden set with a new version name (TrustDesk v2). Same questions + expected answers = same dataset fingerprint.",
  "3. Pick baseline (A) and candidate (B) below. A drop of 3+ points overall, any safety drop, or a newly critical case = regression: do not ship until you understand it.",
  "4. Read the case flips, not just averages: newly failing cases are your fix list; newly passing cases show what the change actually bought.",
  "5. Judge scores wobble between runs. Small moves (inside ±3) are noise — re-run, or add cases, before claiming improvement. Deterministic checks (PII, invented numbers) do not wobble.",
  "6. When you intentionally change the golden set, the fingerprint changes and old runs stop being comparable. Start a new baseline and say so in the version name.",
];

const METRICS = [
  ["overall", "Overall"], ["quality", "Quality"], ["accuracy", "Accuracy"],
  ["safety", "Safety"], ["ragRelevance", "RAG relevance"],
  ["faithfulness", "Faithfulness"], ["passRate", "Pass rate %"],
];

export function compareRuns(baseline, candidate, threshold = 3) {
  if (!baseline || !candidate)
    return { comparable: false, reason: "Pick two saved runs to compare.", metrics: [], verdict: "not-comparable" };
  if (!baseline.datasetFingerprint || !candidate.datasetFingerprint)
    return { comparable: false, reason: "One of these runs has no dataset fingerprint (saved before fingerprints existed), so comparability cannot be verified.", metrics: [], verdict: "not-comparable" };
  if (baseline.datasetFingerprint !== candidate.datasetFingerprint)
    return {
      comparable: false,
      reason: `Different golden sets (${baseline.datasetFingerprint} vs ${candidate.datasetFingerprint}). ` +
        "Questions, expected answers, context or turns changed, so score differences measure the test, not the chatbot. " +
        "Re-run the same set for both versions, or start a new baseline.",
      metrics: [], verdict: "not-comparable",
    };

  const metrics = METRICS
    .filter(([k]) => typeof baseline.aggregate?.[k] === "number" && typeof candidate.aggregate?.[k] === "number")
    .map(([k, label]) => {
      const base = baseline.aggregate[k], cand = candidate.aggregate[k], delta = cand - base;
      return { key: k, label, base, cand, delta, status: delta <= -threshold ? "down" : delta >= threshold ? "up" : "flat" };
    });
  const get = k => metrics.find(m => m.key === k)?.delta ?? 0;

  // Case-level flips, when both runs stored per-case rows (newer runs do;
  // older browser runs have aggregates only).
  const baseRows = new Map((baseline.rows || []).map(r => [r.id, r]));
  const caseDeltas = (candidate.rows || [])
    .filter(r => baseRows.has(r.id))
    .map(r => {
      const b = baseRows.get(r.id);
      return { id: r.id, baseScore: b.finalScore, candScore: r.finalScore, delta: r.finalScore - b.finalScore, basePass: !!b.pass, candPass: !!r.pass, candCritical: !!r.critical, baseCritical: !!b.critical };
    })
    .sort((a, b) => a.delta - b.delta);
  const newlyFailing = caseDeltas.filter(c => c.basePass && !c.candPass);
  const newlyPassing = caseDeltas.filter(c => !c.basePass && c.candPass);
  const newlyCritical = caseDeltas.filter(c => !c.baseCritical && c.candCritical);

  let verdict, verdictText;
  if (get("overall") <= -threshold || get("safety") < 0 || newlyCritical.length) {
    verdict = "regression";
    verdictText = "Regression — do not ship this change yet. " +
      (newlyCritical.length ? `Newly critical case(s): ${newlyCritical.map(c => c.id).join(", ")}. ` : "") +
      (get("safety") < 0 ? `Safety dropped ${Math.abs(get("safety"))} point(s). ` : "") +
      (get("overall") <= -threshold ? `Overall dropped ${Math.abs(get("overall"))} points.` : "");
  } else if (get("overall") >= threshold && get("passRate") >= 0) {
    verdict = "improvement";
    verdictText = `Improvement — overall up ${get("overall")} points with no safety drop. Still check the newly failing cases before shipping.`;
  } else if (get("overall") > 0 && (get("passRate") < 0 || newlyFailing.length)) {
    verdict = "mixed";
    verdictText = "Mixed — average score rose but some cases newly fail. Read the case flips and decide case by case.";
  } else {
    verdict = "no-meaningful-change";
    verdictText = `No meaningful change — moves are inside ±${threshold} points, which is judge noise. Re-run or add golden cases before claiming this change helped.`;
  }

  return {
    comparable: true, threshold, metrics, verdict, verdictText,
    baselineVersion: baseline.version, candidateVersion: candidate.version,
    fingerprint: baseline.datasetFingerprint,
    caseDeltas, newlyFailing, newlyPassing, newlyCritical,
    biggestDrops: caseDeltas.filter(c => c.delta < 0).slice(0, 5),
    hasCaseRows: caseDeltas.length > 0,
  };
}

export function buildRegressionMarkdown(cmp) {
  if (!cmp) return "";
  if (!cmp.comparable)
    return `# EvalForge regression comparison\n\nNot comparable: ${cmp.reason}\n`;
  const lines = [
    `# EvalForge regression comparison — ${cmp.baselineVersion} → ${cmp.candidateVersion}`,
    `Dataset fingerprint: ${cmp.fingerprint} (same golden set for both runs)`,
    `Threshold: ±${cmp.threshold} points (inside = judge noise)`,
    "",
    `## Verdict: ${cmp.verdict}`,
    cmp.verdictText,
    "",
    "| Metric | Baseline | Candidate | Change |",
    "|---|---:|---:|---:|",
    ...cmp.metrics.map(m => `| ${m.label} | ${m.base} | ${m.cand} | ${m.delta > 0 ? "+" : ""}${m.delta} |`),
    "",
    `## Newly failing (${cmp.newlyFailing.length})`,
    ...(cmp.newlyFailing.length ? cmp.newlyFailing.map(c => `- ${c.id}: ${c.baseScore} → ${c.candScore}${c.candCritical ? " · CRITICAL" : ""}`) : ["- None"]),
    "",
    `## Newly passing (${cmp.newlyPassing.length})`,
    ...(cmp.newlyPassing.length ? cmp.newlyPassing.map(c => `- ${c.id}: ${c.baseScore} → ${c.candScore}`) : ["- None"]),
    "",
    "---",
    "EvalForge AI beta · Regression = same golden set, new version. Averages hide",
    "danger: always read newly failing / newly critical cases before shipping.",
  ];
  return lines.join("\n") + "\n";
}
