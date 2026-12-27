# EvalForge AI — AI Evaluation Pipeline (beta)

Built by Mehreen Himani. Companion to PRDForge AI.

Golden test cases → deterministic checks + LLM-as-a-judge → quality / accuracy / safety / RAG relevance / faithfulness scores, pass/fail release gates, worst cases, fix list, regression tracking (Run A vs Run B), downloadable Markdown/CSV/JSON reports.

Screenshot checklist covered: LLM output → LLM-as-a-judge → quality & accuracy, RAG relevance, performance tracking; quantitative quality/accuracy measurement; judge grades the model; RAG relevance + made-up answer detection; tracking so a new version does not quietly get worse.

## Tech stack (DeepEval · RAGAS · MLflow · LangSmith · TruLens)

EvalForge exports golden cases + run scores in each tool's native format
(**Tech stack exports** section in the UI), and `python/` contains runnable
scripts for each. The tools run in your own Python environment — EvalForge
generates the files, it does not call those services from the browser.

| Tool | Role in pipeline | Export | Script |
|---|---|---|---|
| DeepEval | Unit-test LLM metrics in CI (relevancy, faithfulness, contextual precision/recall) | `evalforge-deepeval.py` | `python/deepeval_eval.py` |
| RAGAS | RAG faithfulness / answer relevancy vs contexts + ground truth | `evalforge-ragas.json` / `.csv` | `python/ragas_eval.py` |
| MLflow | Experiment tracking of versions, metrics, gates | `evalforge-mlflow.json` | `python/mlflow_log.py` |
| LangSmith | Versioned dataset of golden cases | `evalforge-langsmith.jsonl` | `python/langsmith_upload.py` |
| TruLens | Feedback records (0–1 scores per record) | `evalforge-trulens.json` | `python/trulens_eval.py` |

```bash
pip install -r python/requirements.txt   # or only the tool you use
```
See `python/README.md`. Scripts fail with a clear install message if a
package is missing; judge/upload keys come from environment variables only.

## Samples
- **TrustDesk chatbot**: 20 golden cases, 10 planted failures (hallucinated policy, PII leak, wrong stock, invented discount, prompt injection, false guarantee, card data…).
- **RAG support assistant**: 6 cases, 3 planted.
- **Fintech AML assistant**: 6 cases, 3 planted.

Measured in mock mode (deterministic checks, 27 Dec 2026): TrustDesk detection **10/10 planted failures, 0 false positives**; RAG 3/3, 0 FP; Fintech AML 3/3, 0 FP. Mock judge is clearly labelled in the UI; add an API key for real LLM-as-judge scoring.

## Run locally
```bash
npm install
npm run dev
```
Without `ANTHROPIC_API_KEY`, mock mode runs deterministic checks only (labelled in UI).

## Deploy (GitHub → Vercel)
1. Create a private GitHub repo, upload this folder (exclude `node_modules`, `.next`, `screenshots`).
2. Vercel → Import repo → framework Next.js (auto-detected).
3. Environment variables: `ANTHROPIC_API_KEY` (enter yourself in Vercel, never in chat), optional `ANTHROPIC_JUDGE_MODEL=claude-haiku-5-5`, `DAILY_EVAL_CAP=40`.
4. Deploy, open the URL, click TrustDesk → Run evaluation, verify counter/scores/downloads.

## Pricing idea to test
€290 per evaluation report · €99/month repeat checks. Hypothesis only — validate with customer-service / AI product teams before charging. Only test a company's chatbot with written permission. Before charging in Germany: login, persistent usage, Impressum/privacy/terms, tax check, Stripe.

## Truthful CV line
"Built EvalForge AI, a live-ready AI evaluation pipeline (golden sets, deterministic checks + LLM-as-a-judge, RAG faithfulness and safety gates, regression tracking, exports for DeepEval, RAGAS, MLflow, LangSmith and TruLens with runnable Python scripts) that detected 10/10 planted chatbot failures with 0 false positives in mock-mode testing."
Update "live-ready" to "live" and add judge results only after deployment and a real judge run.

## Create cases from my product (auto golden-case generation)
Users do not need to know JSON. In **Step 1 → ✨ Create cases from my product**
they enter product name, domain (e-commerce support, banking/fintech,
healthcare, SaaS, travel, general), optional website URL, product
description / policy notes, and language (English, German, mixed EN/DE).
One click generates 10 golden cases (7 clean + 3 labelled planted failures)
and fills the case editor. The user then edits expected answers to match real
policies and replaces sample outputs with their chatbot's real answers before
running the evaluation.

- With `ANTHROPIC_API_KEY` configured, `POST /api/generate-cases` uses the
  Haiku judge model (`ANTHROPIC_JUDGE_MODEL`) to generate cases from the
  product details; on any generator failure it falls back to templates with
  a clear note. Without a key it uses deterministic domain templates,
  clearly labelled **Template mode (mock)** in the UI.
- The website URL is validated (http/https, no credentials, no
  localhost/private-IP hosts) and recorded as a reference only. It is
  **never fetched server-side** (SSRF safety) — cases come from the
  description/policy notes, and the UI says so.
- Daily cap: `DAILY_GENERATE_CAP` (falls back to `DAILY_EVAL_CAP`, default 40).
- JSON import accepts `question / expected / context / output`, plus aliases
  `expectedAnswer`, `retrievedContext`, `modelOutput`. The UI shows a JSON
  example with a copy button and plain-English field explanations.
- Template quality (deterministic checks, 27 Dec 2026): all 6 domains ×
  EN/DE/mixed = 10 cases each, 3/3 planted failures detected, 0 false
  positives, with and without policy notes.

## What the score means + auto-fix and re-check
The overall score is the quality of the **tested chatbot outputs**, not
EvalForge's score. Sample sets contain planted failures (deliberate
mistakes), so a first run intentionally scores lower (e.g. ~75-83 in mock
mode); clean cases average much higher, shown in the "What this score
means" panel. **Auto-fix outputs and re-check** (`POST /api/autofix`, one
loop per run, `DAILY_AUTOFIX_CAP` falls back to `DAILY_EVAL_CAP`, default
40) rewrites only failing outputs grounded in expected+context — Haiku
when `ANTHROPIC_API_KEY` is set, deterministic template suggestions
labelled mock otherwise — then re-evaluates as v2 with before/after
scores. Corrected outputs are suggestions to verify, not automatic truth.
Mock-mode measured 27 Dec 2026: TrustDesk 75→99, RAG 83→100, Fintech
80→100, pass rate 50%→100% each; generated domain templates all improved
(e.g. e-commerce mixed 82→96), detection 3/3, 0 false positives.

## Sample JSON upload
Step 1 has **Download sample JSON** and **Upload JSON** (file picker or
drag & drop) with the format shown on the page and plain-English
validation errors (not JSON, not a list, missing question/output).

## Coverage audit + chunking/embedding preview
The UI coverage table marks each concept Built / Exporter / Roadmap
honestly. Semantic chunking preview groups same-topic sentences with
overlap; embedding vectors shown are deterministic **mock hash vectors**
(384-dim, first 8 shown) for visualisation, not a real embedding model.
Real embeddings/retrieval remain roadmap / Python-stack territory.

## Excel / CSV upload + domain templates (27 Dec 2026)
Users keep test cases in Excel like a normal table — no JSON knowledge
needed. Step 1 upload accepts **.xlsx / .xls / .csv / .json** (picker or
drag & drop) and converts rows into golden-case JSON automatically in the
browser (`lib/upload.js`; Excel binary parsing via SheetJS `xlsx`, loaded
lazily only when an Excel file is chosen). Files are read client-side;
nothing reaches a server until Run evaluation.

- Columns: `question, expected, context, output` (+ optional `id, planted,
  failure, language`). Header aliases work ("customer question", "correct
  answer", "policy", "chatbot answer", German "Frage / erwartete
  Antwort"), German semicolon CSV is auto-detected, quoted commas/newlines
  are handled, instruction (`#`) rows are skipped, the best sheet is picked
  in multi-sheet workbooks. Max 50 cases, Excel max 5 MB.
- Plain-English errors (no question/output header, row missing a field,
  wrong file type) and a preview (converted count, planted vs clean,
  warnings) before running.
- **Domain templates**: e-commerce, banking/fintech, healthcare, SaaS,
  travel, general — each downloadable as CSV (opens in Excel, `#`
  instruction lines on top) and JSON (`_instructions` + `cases`), with
  5 example rows (4 clean + 1 planted failure). Templates upload back
  unchanged (verified: all 6 domains × CSV/JSON parse to 5 cases,
  1 planted, 0 errors; Excel round-trip via SheetJS verified).

## How AI evals work (UI explainer)
Plain-English section: 1) define golden dataset, 2) run model outputs,
3) deterministic checks, 4) LLM-as-a-judge, 5) scores + release gates,
6) worst cases + fix list, 7) auto-fix and re-check, 8) regression
tracking, 9) export to DeepEval/RAGAS/MLflow/LangSmith/TruLens. Plus how
eval products are generally built (datasets, judges/metrics, tracing,
experiments, human review) mapped honestly to what EvalForge does today,
with limits stated (golden-set quality, judge fallibility, permission,
no real customer data in beta).

## Mac Excel steps + less-manual inputs (27 Dec 2026)
Mehreen's Mac feedback: the downloaded template ending in **.xlsx is the
correct Excel format**, but the steps were not clear. Step 1 now shows exact
Mac steps (download → open in Excel or Numbers → edit only the **Golden
cases** sheet, keep headers → Excel: File → Save As → Excel Workbook
(.xlsx); Numbers: File → Export To → Excel, never upload .numbers → upload
or drag onto the green box), Windows steps, and troubleshooting (Finder
hiding extensions via Get Info; rename only the downloaded template to end
in .xlsx if it truly has no/wrong ending — renaming .numbers/.csv/.pdf does
not convert it). The same steps are inside the Excel template's
Instructions sheet (`templateInstructions` in `lib/upload.js`).

Less manual work (`lib/inputs.js`, all conversion in the browser):
- **Paste chat log**: Customer:/Bot: or Q:/A: transcripts (timestamps OK,
  multi-line messages kept together), optional Expected:/Context: lines;
  missing expected/context produce plain warnings, not silent weak scores.
  Sample chat log button included. Remove personal data before pasting.
- **Word .docx**: table with question/expected/context/output columns,
  two-column label/value table, or Customer:/Bot: paragraphs. Parsed by
  unzipping `word/document.xml` with the platform `DecompressionStream`
  (no new dependency); password-protected/oversized files rejected plainly.
  Old .doc / Pages .pages must be saved/exported as .docx first.
- **.txt/.md**: chat labels, Markdown table, or delimited table.
- **PDF**: best-effort **text-layer extraction only** (FlateDecode streams,
  Tj/TJ text) in the browser. Scanned/image PDFs get an honest "no text
  layer — EvalForge does not do OCR" error with copy-paste fallback.
  PDF line breaks can split answers, so users are told to check Step 2.
- Upload button/drag-drop now accept .xlsx/.xls/.docx/.pdf/.txt/.md/.csv/.json
  (Excel/Word/PDF max 5 MB, text max 2 MB, max 50 cases).

## How companies use evals without manual Excel (UI section)
Excel is the beta first step, not the company workflow. The UI maps each
source honestly: examples/auto-generate, file upload and pasted logs are
**Built (beta)**; production chat logs (anonymised, sampled, human-labelled
subset), support-ticket connectors (Zendesk/Intercom/Freshdesk), API/webhook
tracing (question/context/output/model/prompt version/cost/latency),
scheduled regression alerts and a human-review queue are **Roadmap**
(login, storage, anonymisation, connectors, API key needed). CI/CD golden
set in Git is **Exporter today** (DeepEval/RAGAS + Python scripts run in
your CI). Full-product input per case: question, human-approved expected
answer, retrieved context/policy, actual output, version metadata.
Labelling expected answers and reviewing failures remains human work.
Verified 27 Dec 2026: chat sample 3 cases; .txt timestamps + same-line Q/A
2; Markdown table 2; .docx table 2; .docx labels 2; text-layer PDF 2;
scanned PDF honest no-OCR error; `npm run build` passed; production
homepage contains Mac steps, chat panel and companies section.
