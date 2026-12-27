# EvalForge AI — LLM Evaluation Pipeline

**Live beta:** https://evalforge-ai-xi.vercel.app  
**Built by:** Mehreen Himani, Senior AI Product Manager, Stuttgart  
**Status:** Public beta. Pricing hypothesis €290/evaluation report, €99/month — to validate before charging.

EvalForge AI answers one question for AI product and customer-service teams: **is our chatbot good enough to release, and what must we fix first?** It evaluates model outputs against golden test cases, detects hallucinations, PII leaks and false guarantees, applies release gates, suggests fixes and tracks regression between versions.

## How a user runs it

1. **Create golden cases** — download an Excel/CSV domain template, upload Excel/CSV/Word/PDF/text/chat logs, paste a chat log, or auto-generate cases from product name, domain, description and language (EN/DE/mixed).
2. **Check cases:** question, expected answer, true context/policy, actual chatbot output.
3. **Run evaluation:** deterministic checks plus LLM-as-a-judge.
4. **Read results:** overall score, quality, accuracy, safety, RAG relevance, faithfulness, release gates, worst cases and fix list.
5. **Auto-fix and re-check:** failing outputs are rewritten from expected/context, then re-evaluated with before/after scores.
6. **Download/export:** Markdown, CSV, JSON and DeepEval, RAGAS, MLflow, LangSmith and TruLens formats.

> The overall score is the tested chatbot's quality, not EvalForge's score. Sample sets contain planted failures, so a first run should score low; fixing outputs raises it.

## Architecture

```mermaid
flowchart LR
    A[Inputs<br/>Excel CSV Word PDF TXT<br/>chat logs, auto-generate] --> B[Golden cases<br/>question expected context output]
    B --> C[Deterministic checks<br/>grounding, numbers, PII,<br/>guarantees, injection, German]
    B --> D[LLM-as-a-judge<br/>Claude Haiku batched grading]
    C --> E[Scores and release gates<br/>quality accuracy safety<br/>RAG relevance faithfulness]
    D --> E
    E --> F[Worst cases + fix list]
    F --> G[Auto-fix outputs<br/>grounded in expected/context]
    G --> H[Re-evaluate v2<br/>before / after regression]
    E --> I[Reports<br/>Markdown CSV JSON]
    E --> J[Stack exports<br/>DeepEval RAGAS MLflow<br/>LangSmith TruLens]
```

## Proof points

- Live TrustDesk sample, 27 Dec 2026: **10/10 planted failures detected, 0 false positives**.
- Auto-fix loop on the same live sample: tested chatbot score **62 → 97/100**, pass rate 50% → 100%.
- ShopNest auto-generated e-commerce cases: 3/3 planted failures detected, 0 false positives.
- Domain templates and generated cases tested across e-commerce, banking/fintech, healthcare, SaaS, travel and general business in EN/DE/mixed.

Planted failures include hallucinated policy, PII leak, invented numbers/discounts, prompt injection, false guarantees and wrong payment/stock answers.

## Inputs without manual Excel

Excel is the beta starting point, not the company workflow. EvalForge already converts Excel, CSV, Word, PDF text, text/Markdown and pasted chat logs in the browser. The company roadmap is production chat-log sampling with anonymisation, support-ticket connectors, API/webhook tracing, CI/CD golden sets in Git, scheduled regression alerts and a human-review queue. Human labelling of expected answers and review of failures remains essential.

## Tech stack

- Next.js, React, Vercel deployment
- Anthropic Claude Haiku as LLM judge via environment variables; deterministic mock mode without a key, clearly labelled
- SheetJS for Excel parsing/generation in the browser
- Semantic chunking and embedding-vector preview for RAG education; preview vectors are mock hash vectors, not a real embedding model
- Python scripts in `python/` for DeepEval, RAGAS, MLflow, LangSmith and TruLens exports

| Tool | Role | Export |
|---|---|---|
| DeepEval | LLM unit-test metrics in CI | `evalforge-deepeval.py` |
| RAGAS | RAG faithfulness and answer relevancy | `evalforge-ragas.json` / `.csv` |
| MLflow | Experiment and version tracking | `evalforge-mlflow.json` |
| LangSmith | Versioned golden dataset | `evalforge-langsmith.jsonl` |
| TruLens | Feedback records | `evalforge-trulens.json` |

## Screenshots

> Placeholder — add before making the repository public:
>
> - `docs/screenshots/home.png` — Excel-first Step 1 and example golden sets
> - `docs/screenshots/results.png` — score gauges, gates, worst cases
> - `docs/screenshots/autofix.png` — before/after auto-fix comparison
> - `docs/screenshots/mobile.png` — phone layout

![EvalForge AI home](docs/screenshots/home.png)

## Run locally

```bash
npm install
npm run dev
```

Without `ANTHROPIC_API_KEY`, deterministic mock mode runs and is labelled in the UI. Add your own key in environment variables for real LLM-as-judge scoring. Never commit keys.

## Roadmap to paid

1. Validate with 5 customer-service / AI product managers: would they pay €290/report or €99/month?
2. Test only with written permission; never use real customer data without anonymisation and consent.
3. Login, saved projects/runs, persistent usage and team sharing.
4. API/webhook and CI/CD integration; scheduled regression alerts.
5. German business/tax check, Impressum, privacy/terms, then Stripe.
6. Human-review queue and judge-calibration reporting before enterprise claims.

## Safety and limits

LLM judges can be wrong; deterministic checks and human review remain part of the workflow. Auto-fixed outputs are suggestions to verify against real policy, not automatic truth. Scanned PDFs are not OCR-processed in beta; paste text instead.
