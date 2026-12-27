// Excel / CSV / JSON upload conversion + domain templates.
// Pure functions (no DOM) so they are unit-testable in Node.
// Excel binary parsing itself uses SheetJS (xlsx) lazily in the browser;
// everything after that — header aliases, validation, templates — lives here.
import { DOMAINS, normalizeCases, templateCases } from "./generate.js";

export const TEMPLATE_COLUMNS = ["id", "question", "expected", "context", "output", "planted", "failure", "language"];

// Header aliases: users write many variants in Excel. Normalised header
// (lowercase, non-alphanumerics removed) -> canonical field.
const ALIASES = {
  id: "id", caseid: "id", testid: "id", testcaseid: "id", no: "id", number: "id", "#": "id",
  question: "question", userquestion: "question", customerquestion: "question", prompt: "question",
  input: "question", userinput: "question", query: "question", frage: "question", kundenfrage: "question",
  kundenanfrage: "question", nutzerfrage: "question", userfrage: "question",
  expected: "expected", expectedanswer: "expected", correctanswer: "expected", groundtruth: "expected",
  referenceanswer: "expected", goldanswer: "expected", expectedoutput: "expected", antwort: "expected",
  erwarteteantwort: "expected", richtigeantwort: "expected", sollantwort: "expected",
  erwarteteausgabe: "expected", korrekteantwort: "expected",
  context: "context", retrievedcontext: "context", policy: "context", source: "context",
  sourcetext: "context", knowledge: "context", kontext: "context", richtlinie: "context",
  quelle: "context", wissensbasis: "context", policytext: "context", vorgabe: "context",
  output: "output", modeloutput: "output", chatbotanswer: "output", botanswer: "output",
  actualanswer: "output", actualoutput: "output", answer: "output", response: "output",
  modelanswer: "output", chatbotoutput: "output", ausgabe: "output", botantwort: "output",
  chatbotantwort: "output", antwortdeschatbots: "output", kiantwort: "output",
  modelantwort: "output", tatsaechlicheantwort: "output", istantwort: "output",
  tatsachlicheantwort: "output", agentenantwort: "output", supportantwort: "output",
  planted: "planted", plantedfailure: "planted", deliberate: "planted", isplanted: "planted",
  failure: "failure", failuretype: "failure", errortype: "failure", fehler: "failure", fehlertyp: "failure",
  language: "language", lang: "language", sprache: "language",
};
const normHeader = h => String(h ?? "").trim().toLowerCase()
  .replaceAll("ä", "ae").replaceAll("ö", "oe").replaceAll("ü", "ue").replaceAll("ß", "ss")
  .replace(/[^a-z0-9#]+/g, "");
export const canonicalField = h => ALIASES[normHeader(h)] || null;

const truthy = v => v === true || /^(true|yes|y|1|ja|planted|x)$/i.test(String(v ?? "").trim());
const cell = v => (v === null || v === undefined ? "" : String(v).trim());

// rows: array of arrays (first row = headers) OR array of objects.
// Returns {cases, errors[], warnings[], totalRows, skipped}
export function rowsToCases(rows) {
  const errors = [], warnings = [];
  if (!Array.isArray(rows) || rows.length === 0)
    return { cases: [], errors: ["The file is empty. Download a domain template, fill in your rows, and upload again."], warnings, totalRows: 0, skipped: 0 };
  let headers, dataRows;
  if (Array.isArray(rows[0])) {
    headers = rows[0].map(cell);
    dataRows = rows.slice(1);
  } else if (rows[0] && typeof rows[0] === "object") {
    headers = Object.keys(rows[0]);
    dataRows = rows.map(r => headers.map(h => r[h]));
  } else {
    return { cases: [], errors: ["Could not read rows from that file. Use the template columns: question, expected, context, output."], warnings, totalRows: 0, skipped: 0 };
  }
  // Skip instruction/comment rows at the top (templates start with instructions
  // in the CSV as comment lines, but an Excel user may keep an instructions
  // row). If the first row has no recognisable headers, look at the next rows.
  let headerIdx = -1, fields = null;
  const allRows = [headers, ...dataRows.map(r => (Array.isArray(r) ? r.map(cell) : r))];
  for (let i = 0; i < Math.min(allRows.length, 6); i++) {
    const f = allRows[i].map(canonicalField);
    if (f.includes("question") && f.includes("output")) { headerIdx = i; fields = f; break; }
  }
  if (headerIdx === -1) {
    const seen = headers.filter(Boolean).join(", ") || "(none)";
    return { cases: [], errors: [
      `No header row with "question" and "output" columns was found. Headers seen: ${seen}.`,
      "Rename your columns to question, expected, context, output (aliases like \"customer question\", \"correct answer\", \"chatbot answer\", German \"Frage\", \"Erwartete Antwort\", \"Kontext\", \"Chatbot Antwort\" also work), or download a domain template below and copy your rows into it.",
    ], warnings, totalRows: 0, skipped: 0 };
  }
  if (!fields.includes("expected")) warnings.push("No \"expected\" column — cases will be scored mainly against context. Add expected answers for stronger accuracy scoring.");
  if (!fields.includes("context")) warnings.push("No \"context\" column — RAG faithfulness cannot be checked well. Add the true policy/source text per row if you have it.");
  const unknown = allRows[headerIdx].filter((h, i) => h && !fields[i]);
  if (unknown.length) warnings.push("Ignored column(s): " + unknown.join(", ") + ".");

  const raw = [];
  let skipped = 0;
  const body = allRows.slice(headerIdx + 1);
  body.forEach((r, i) => {
    const obj = {};
    fields.forEach((f, j) => { if (f && obj[f] === undefined) obj[f] = r[j]; });
    const isInstruction = /^(instruction|how to|note:|#)/i.test(cell(obj.question)) && !cell(obj.output);
    if (!cell(obj.question) && !cell(obj.output)) { skipped++; return; } // blank row
    if (isInstruction) { skipped++; return; }
    if (!cell(obj.question) || !cell(obj.output)) {
      errors.push(`Row ${headerIdx + i + 2}: missing ${!cell(obj.question) ? "question" : "output"} — every case needs both. Row skipped.`);
      skipped++; return;
    }
    raw.push({ ...obj, planted: truthy(obj.planted) });
  });
  const cases = normalizeCases(raw).map((c, i) => ({
    ...c,
    ...(raw[i] && cell(raw[i].language) ? { language: cell(raw[i].language).slice(0, 12) } : {}),
  }));
  if (raw.length > 50) warnings.push(`Only the first 50 cases are used (file had ${raw.length}). Split large sets into batches of 50.`);
  if (!cases.length && !errors.length)
    errors.push("No usable cases found. Each row needs at least a question and the chatbot output.");
  return { cases, errors, warnings, totalRows: body.length, skipped };
}

// --- CSV parsing (quoted fields, commas/semicolons/tabs, CRLF, BOM) ---
export function parseCsv(text) {
  let s = String(text ?? "").replace(/^\uFEFF/, "");
  // Drop leading instruction comment lines starting with # (our templates use them).
  s = s.split(/\r?\n/).filter((line, i, arr) => {
    if (!line.trimStart().startsWith("#")) return true;
    return arr.slice(0, i).some(l => l.trim() && !l.trimStart().startsWith("#"));
  }).join("\n");
  const firstLine = s.split(/\r?\n/).find(l => l.trim()) || "";
  const delim = [";", "\t", ","].sort((a, b) =>
    (firstLine.split(b).length - firstLine.split(a).length))[0];
  const rows = [];
  let row = [], field = "", inQuotes = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === delim) { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some(c => c.trim() !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some(c => c.trim() !== "")) rows.push(row);
  return rows;
}
export const csvToCases = text => rowsToCases(parseCsv(text));

// --- Domain templates: 5 example rows each (4 clean + 1 planted) ---
const DOMAIN_FILE = { ecommerce: "e-commerce", banking: "banking-fintech", healthcare: "healthcare", saas: "saas", travel: "travel", general: "general" };
export function domainTemplateCases(domainId) {
  const all = templateCases({ productName: "YourProduct", domain: domainId, language: "en" });
  const clean = all.filter(c => !c.planted).slice(0, 4);
  const planted = all.filter(c => c.planted).slice(0, 1);
  return [...clean, ...planted].map(c => ({ ...c, language: "en" }));
}
const csvEscape = v => {
  const s = String(v ?? "");
  return /[",\n\r;]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
};
export function casesToCsv(cases, instructions) {
  const head = (instructions || []).map(l => "# " + l);
  const lines = [TEMPLATE_COLUMNS.join(",")];
  for (const c of cases)
    lines.push(TEMPLATE_COLUMNS.map(k =>
      csvEscape(k === "planted" ? (c.planted ? "true" : "false") : c[k] ?? "")).join(","));
  return [...head, ...lines].join("\r\n") + "\r\n";
}
export function templateInstructions(domainLabel) {
  return [
    `EvalForge AI golden-case template — ${domainLabel}. Replace the 5 example rows with your own test cases, keep the header row, save as CSV or Excel (.xlsx), then upload in EvalForge Step 1.`,
    "question = what a real customer asks. expected = the correct short answer (ground truth). context = the true policy/source text the answer must stick to. output = what your chatbot actually answered (paste real answers).",
    "planted = true only for deliberate mistakes that test the evaluator; failure names the mistake type. language = en, de or mixed.",
    "Excel: you can delete these # instruction lines, or keep them — EvalForge skips them on upload. Column aliases like 'customer question', 'correct answer', 'chatbot answer' also work.",
    "Mac steps: the downloaded file ends in .xlsx (that is the Excel format). Open in Excel or Numbers, edit only the 'Golden cases' sheet, keep the header row. Save in Excel via File > Save As > Excel Workbook (.xlsx); in Numbers via File > Export To > Excel (do not upload .numbers). Then upload the .xlsx in EvalForge Step 1. If Finder hides the ending, use File > Get Info; if the downloaded template has no ending, rename it to end in .xlsx.",
    "Windows steps: edit 'Golden cases', File > Save As > Excel Workbook (*.xlsx), upload in EvalForge Step 1.",
    "No Excel? Paste a Customer:/Bot: chat log, or upload Word (.docx), .txt/.md or a text-layer PDF in EvalForge instead.",
  ];
}
export function domainTemplate(domainId, format) {
  const domain = DOMAINS.find(d => d.id === domainId) || DOMAINS[5];
  const cases = domainTemplateCases(domain.id);
  const base = `evalforge-template-${DOMAIN_FILE[domain.id] || domain.id}`;
  if (format === "csv")
    return { filename: base + ".csv", type: "text/csv", text: casesToCsv(cases, templateInstructions(domain.label)) };
  return {
    filename: base + ".json", type: "application/json",
    text: JSON.stringify({
      _instructions: templateInstructions(domain.label).join(" "),
      domain: domain.id,
      cases,
    }, null, 2),
  };
}
// JSON upload may be a plain list or {cases:[...]} (our template shape).
export function jsonToCases(text) {
  let parsed;
  try { parsed = JSON.parse(text); }
  catch { return { cases: [], errors: ["That file is not valid JSON. Download a template, keep the same fields (question, expected, context, output), and upload again."], warnings: [] }; }
  const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.cases) ? parsed.cases : null);
  if (!list) return { cases: [], errors: ["JSON must be a list of cases [{\"question\":...,\"output\":...}] or an object with a \"cases\" list, like the domain templates."], warnings: [] };
  return rowsToCases(list.map(c => ({
    id: c.id, question: c.question, expected: c.expected ?? c.expectedAnswer ?? c.groundTruth,
    context: c.context ?? c.retrievedContext, output: c.output ?? c.modelOutput ?? c.answer,
    planted: c.planted, failure: c.failure, language: c.language,
  })));
}
export { DOMAINS };
