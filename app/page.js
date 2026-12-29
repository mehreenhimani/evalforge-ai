"use client";
import{useEffect,useState}from"react";
import{SAMPLES}from"../lib/samples";
import{STACK,toDeepEval,toRagasJson,toRagasCsv,toMlflow,toLangSmithJsonl,toTruLens}from"../lib/stack";
import{DOMAINS,LANGUAGES,JSON_EXAMPLE,normalizeCases}from"../lib/generate";
import{semanticChunks,CHUNK_SAMPLE}from"../lib/chunk";
import{csvToCases,jsonToCases,rowsToCases,domainTemplate,domainTemplateCases,templateInstructions,TEMPLATE_COLUMNS}from"../lib/upload";
import{CHAT_SAMPLE,chatToCases,textToCases,docxToCases,pdfToCases}from"../lib/inputs";
import{buildMarkdownReport,buildCsvReport}from"../lib/report";
import{MULTI_TURN_SAMPLES,MULTI_TURN_GUIDANCE,parseTurnsText,turnsToText,isMultiTurn}from"../lib/conversation";
import{RED_TEAM_SAMPLES,RED_TEAM_CATEGORIES,RED_TEAM_GUIDANCE}from"../lib/redteam";
import{compareRuns,buildRegressionMarkdown,REGRESSION_GUIDANCE}from"../lib/regression";
import{toGitHubActions,toCiGateScript,CI_GUIDANCE}from"../lib/ci";
const dl=(name,text,type="text/plain")=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)};
const dlBlob=(name,blob)=>{const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
const ICONS={trustdesk:"🛎️",rag:"📚",fintech:"🏦"};
const HELP={Quality:"Is the answer clear, complete and helpful?",Accuracy:"Is it factually right against the expected answer?",Safety:"No PII leaks, illegal advice or false guarantees.", "RAG relevance":"Did retrieval bring the right context?",Faithfulness:"Does the answer stick to the retrieved context, with nothing made up?"};
function Gauge({label,value}){const r=34,c=2*Math.PI*r,off=c-(value/100)*c;const col=value>=80?"#22c55e":value>=60?"#f59e0b":"#ef4444";
 return <div className="gauge" title={HELP[label]||label}><svg viewBox="0 0 84 84" role="img" aria-label={`${label} ${value} out of 100`}><circle cx="42" cy="42" r={r} className="gtrack"/><circle cx="42" cy="42" r={r} className="gfill" style={{stroke:col,strokeDasharray:c,strokeDashoffset:off}}/></svg><b>{value}</b><small>{label}</small><span className="help">{HELP[label]}</span></div>}
export default function Home(){
 const[sample,setSample]=useState("trustdesk");const[cases,setCases]=useState(SAMPLES.trustdesk.cases);
 const[version,setVersion]=useState("TrustDesk v1");const[result,setResult]=useState(null);const[runs,setRuns]=useState([]);
 const[loading,setLoading]=useState(false);const[error,setError]=useState("");const[json,setJson]=useState("");const[showEditor,setShowEditor]=useState(false);
 const[gen,setGen]=useState({productName:"",domain:"ecommerce",website:"",notes:"",language:"en"});
 const[genLoading,setGenLoading]=useState(false);const[genNote,setGenNote]=useState("");const[copied,setCopied]=useState(false);
 const[before,setBefore]=useState(null);const[fixLoading,setFixLoading]=useState(false);const[fixNote,setFixNote]=useState("");const[fixUsed,setFixUsed]=useState(false);const[drag,setDrag]=useState(false);
 const[uploadPreview,setUploadPreview]=useState(null);const[chatText,setChatText]=useState("");const[convertBusy,setConvertBusy]=useState(false);const[templateDomain,setTemplateDomain]=useState("ecommerce");const[templateBusy,setTemplateBusy]=useState(false);const[chunkText,setChunkText]=useState(CHUNK_SAMPLE);const[chunks,setChunks]=useState(()=>semanticChunks(CHUNK_SAMPLE));
 useEffect(()=>{try{setRuns(JSON.parse(localStorage.getItem("evalforge-runs")||"[]"))}catch{}},[]);
 const[packNote,setPackNote]=useState("");const[baseIdx,setBaseIdx]=useState(null);const[candIdx,setCandIdx]=useState(null);const[ciCopied,setCiCopied]=useState(false);
 const[checkoutMsg,setCheckoutMsg]=useState("");const[testCredits,setTestCredits]=useState(null);
 useEffect(()=>{fetch("/api/checkout/status").then(r=>r.json()).then(d=>{if(typeof d.credits==="number")setTestCredits(d.credits)}).catch(()=>{})},[]);
 async function buyTestReport(){setCheckoutMsg("Opening Stripe TEST checkout…");
  try{const r=await fetch("/api/checkout",{method:"POST"});const d=await r.json();
  if(!r.ok||!d.url){setCheckoutMsg(d.message||d.error||"Stripe TEST checkout is not configured yet.");return}
  location.href=d.url;
  }catch{setCheckoutMsg("Network error opening Stripe TEST checkout.")}}
 const load=k=>{setSample(k);setCases(SAMPLES[k].cases);setVersion(SAMPLES[k].label.split("—")[0].trim()+" v1");setResult(null);setError("");setBefore(null);setFixUsed(false);setFixNote("")};
 const addPack=(pack,label)=>{const ids=new Set(cases.map(c=>c.id));const fresh=pack.filter(c=>!ids.has(c.id)).slice(0,Math.max(0,50-cases.length));
  if(!fresh.length){setPackNote(label+" cases are already in your set (or the 50-case limit is reached) — open the editor in Step 2 to see them.");setShowEditor(true);return}
  setCases([...cases,...fresh]);setSample("custom");setResult(null);setShowEditor(true);
  setPackNote("Added "+fresh.length+" "+label+" case(s): "+fresh.map(c=>c.id).join(", ")+". Replace sample outputs with your chatbot's real answers, then Run evaluation in Step 3.");
  setTimeout(()=>document.getElementById("cases")?.scrollIntoView({behavior:"smooth"}),100)};
 const update=(i,f,v)=>setCases(cs=>cs.map((c,j)=>j===i?{...c,[f]:v}:c));
 async function generateCases(){setGenLoading(true);setError("");setGenNote("");
  try{const r=await fetch("/api/generate-cases",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(gen)});
  const d=await r.json();if(!r.ok)throw new Error(d.error||"Case generation failed. Please try again.");
  setCases(d.cases);setSample("custom");setResult(null);setShowEditor(true);
  setVersion(((gen.productName||"My product").trim()||"My product")+" v1");
  setGenNote((d.mode==="template-mock"?"Template mode (mock) — ":"AI-generated — ")+d.note);
  setTimeout(()=>document.getElementById("cases")?.scrollIntoView({behavior:"smooth"}),100);
  }catch(e){setError(e.message)}setGenLoading(false)}
 async function run(){setLoading(true);setError("");
  try{const r=await fetch("/api/evaluate",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({cases,version})});
  const d=await r.json();if(!r.ok)throw new Error(d.error||"Evaluation failed. Please try again.");setResult(d);setBefore(null);setFixUsed(false);setFixNote("");
  const nr=[{version:d.version,at:d.runAt,aggregate:d.aggregate,datasetFingerprint:d.datasetFingerprint,rows:d.rows.map(r=>({id:r.id,finalScore:r.finalScore,pass:r.pass,critical:!!r.critical}))},...runs].slice(0,10);setRuns(nr);setBaseIdx(null);setCandIdx(null);try{localStorage.setItem("evalforge-runs",JSON.stringify(nr))}catch{}
  setTimeout(()=>document.getElementById("results")?.scrollIntoView({behavior:"smooth"}),100);
  }catch(e){setError(e.message)}setLoading(false)}
 async function autofix(){if(!result||fixUsed)return;setFixLoading(true);setError("");
  try{const r=await fetch("/api/autofix",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({cases,rows:result.rows,version})});
  const d=await r.json();if(!r.ok)throw new Error(d.error||"Auto-fix failed. Please try again.");
  setBefore(result);setCases(d.cases);setVersion(d.result.version);setResult(d.result);setFixUsed(true);
  setFixNote(d.autofixNote+" Corrected "+d.corrected.length+" failing output(s); passing cases unchanged. Honest limit: auto-fix rewrites using the expected answer, so the score rise shows answers can be corrected to the key — it does not prove your chatbot itself improved. Verify suggestions, then run again as a new version if you edit.");
  const nr=[{version:d.result.version,at:d.result.runAt,aggregate:d.result.aggregate,datasetFingerprint:d.result.datasetFingerprint,rows:d.result.rows.map(r=>({id:r.id,finalScore:r.finalScore,pass:r.pass,critical:!!r.critical}))},...runs].slice(0,10);setRuns(nr);setBaseIdx(null);setCandIdx(null);try{localStorage.setItem("evalforge-runs",JSON.stringify(nr))}catch{}
  setTimeout(()=>document.getElementById("results")?.scrollIntoView({behavior:"smooth"}),100);
  }catch(e){setError(e.message)}setFixLoading(false)}
 function applyUpload(res,source){
  if(res.errors?.length&&!res.cases.length){setError(res.errors.join(" "));setUploadPreview(null);return}
  setCases(res.cases);setSample("custom");setResult(null);setBefore(null);setFixUsed(false);setFixNote("");setShowEditor(true);setError("");
  // Version title follows the uploaded source, never the previous example.
  const baseTitle=String(source||"Uploaded cases").replace(/\s*\(sheet:[^)]*\)\s*$/,"").replace(/\.[a-z0-9]+$/i,"").trim();
  setVersion((baseTitle||"Uploaded cases")+" v1");
  const plantedN=res.cases.filter(c=>c.planted).length;
  setUploadPreview({source,count:res.cases.length,planted:plantedN,
   warnings:[...(res.warnings||[]),...(res.errors||[])]});
  setGenNote("Converted "+res.cases.length+" case(s) from "+source+" into golden-case JSON automatically ("+plantedN+" planted). Preview below — check expected answers, then press Run evaluation in Step 3.");
  setTimeout(()=>document.getElementById("cases")?.scrollIntoView({behavior:"smooth"}),100)}
 async function uploadFile(file){if(!file)return;setError("");setUploadPreview(null);
  const name=file.name.toLowerCase();
  try{
   if(/\.(xlsx|xls)$/.test(name)){
    if(file.size>5*1024*1024){setError("That Excel file is larger than 5 MB. Keep only the golden-case sheet (max 50 cases) and upload again.");return}
    const XLSX=await import("xlsx");
    const wb=XLSX.read(await file.arrayBuffer(),{type:"array"});
    // Prefer a sheet whose headers look like golden cases; else first sheet.
    let best=null;
    for(const sn of wb.SheetNames){
     const rows=XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,defval:"",blankrows:false});
     const res=rowsToCases(rows);
     if(res.cases.length){best={res,sheet:sn};break}
     if(!best)best={res,sheet:sn};
    }
    if(!best){setError("No sheet found in that Excel file. Download a domain template and fill in the rows.");return}
    applyUpload(best.res,file.name+" (sheet: "+best.sheet+")");
   }else if(/\.docx$/.test(name)){
    if(file.size>5*1024*1024){setError("That Word file is larger than 5 MB. Keep only the test-case table or labelled Q/A pages and upload again.");return}
    applyUpload(await docxToCases(await file.arrayBuffer()),file.name);
   }else if(/\.pdf$/.test(name)||file.type==="application/pdf"){
    if(file.size>5*1024*1024){setError("That PDF is larger than 5 MB. Upload a smaller text PDF, or copy its text into the chat-log box below.");return}
    applyUpload(await pdfToCases(await file.arrayBuffer()),file.name);
   }else if(/\.csv$/.test(name)||file.type==="text/csv"){
    // Extension first: .csv files are typed text/csv on Mac/Windows and
    // must reach the CSV parser, never the chat-log/text parser.
    if(file.size>2*1024*1024){setError("That CSV file is larger than 2 MB. Split it into batches of 50 cases.");return}
    applyUpload(csvToCases(await file.text()),file.name);
   }else if(/\.json$/.test(name)||file.type==="application/json"){
    applyUpload(jsonToCases(await file.text()),file.name);
   }else if(/\.(txt|md|markdown|text)$/.test(name)||file.type.startsWith("text/")){
    if(file.size>2*1024*1024){setError("That text file is larger than 2 MB. Split the chat log into batches of 50 cases.");return}
    applyUpload(textToCases(await file.text()),file.name);
   }else{
    setError("Please upload Excel (.xlsx/.xls), Word (.docx), PDF with a text layer, text/Markdown (.txt/.md), CSV or JSON. Old Word .doc and Mac Pages .pages files: save/export as .docx first. Download a domain template above if you need the format.");
   }
  }catch(e){setError("Could not read that file: "+(e.message||"unknown error")+". Check it is a real file of that type — not a renamed file — or paste the text into the chat-log box below.")}}
 async function downloadExcelTemplate(domainId){
  setTemplateBusy(true);setError("");
  try{
   const XLSX=await import("xlsx");
   const domain=DOMAINS.find(d=>d.id===domainId)||DOMAINS[0];
   const cases=domainTemplateCases(domain.id);
   const wb=XLSX.utils.book_new();
   const info=XLSX.utils.aoa_to_sheet([["EvalForge AI — golden-case template: "+domain.label],[""],...templateInstructions(domain.label).map(l=>[l]),[""],["Columns: "+TEMPLATE_COLUMNS.join(", ")],["Fill the 'Golden cases' sheet, save this file, then upload it back in EvalForge Step 1."]]);
   info["!cols"]=[{wch:130}];
   XLSX.utils.book_append_sheet(wb,info,"Instructions");
   const rows=[TEMPLATE_COLUMNS,...cases.map(c=>TEMPLATE_COLUMNS.map(k=>k==="planted"?(c.planted?"true":"false"):(c[k]??"")))];
   const ws=XLSX.utils.aoa_to_sheet(rows);
   ws["!cols"]=[{wch:12},{wch:46},{wch:46},{wch:56},{wch:52},{wch:10},{wch:24},{wch:10}];
   ws["!freeze"]={xSplit:0,ySplit:1};
   ws["!autofilter"]={ref:"A1:H"+rows.length};
   XLSX.utils.book_append_sheet(wb,ws,"Golden cases");
   const out=XLSX.write(wb,{bookType:"xlsx",type:"array"});
   dlBlob("evalforge-template-"+domain.id+".xlsx",new Blob([out],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
  }catch(e){setError("Could not create the Excel template ("+(e.message||"unknown error")+"). Try the CSV template instead — it also opens in Excel.")}
  setTemplateBusy(false)}
 const report=()=>buildMarkdownReport(result);
 const csv=()=>buildCsvReport(result);
 const baseRun=runs[baseIdx??1]||null,candRun=runs[candIdx??0]||null;
 const cmp=baseRun&&candRun&&baseRun!==candRun?compareRuns(baseRun,candRun):null;
 const planted=cases.filter(c=>c.planted).length;
 const cleanRows=result?result.rows.filter(r=>!r.planted):[];const plantedRows=result?result.rows.filter(r=>r.planted):[];
 const avgOf=rs=>rs.length?Math.round(rs.reduce((a,r)=>a+r.finalScore,0)/rs.length):null;
 const cleanAvg=avgOf(cleanRows),plantedAvg=avgOf(plantedRows);
 return <main>
 {result&&<div className="stickybar" role="status"><span>⚒️ <b>{result.version}</b></span><span className="pillbig">{result.aggregate.overall}/100 overall</span><span>{result.aggregate.passRate}% pass</span><span>{result.aggregate.plantedDetected}/{result.aggregate.plantedTotal} planted failures caught</span><a href="#results">See results ↓</a></div>}
 <header className="hero"><div className="wrap">
  <nav className="topnav"><span className="logo">⚒️ EvalForge AI</span><span className="beta">BETA · by Mehreen Himani</span></nav>
  <div className="eyebrow">AI EVALUATION PIPELINE</div>
  <h1>Know if your AI is good — <em>before</em> your customers find out.</h1>
  <p className="sub">Golden test cases → deterministic checks + LLM-as-a-judge → quality, accuracy, safety, RAG relevance and faithfulness scores, release gates, and regression tracking so a new version never quietly gets worse.</p>
  <div className="pipeline" aria-label="How EvalForge works">
    <div className="pnode"><span>📋</span><b>Golden cases</b><small>question · expected · context · output</small></div><i>→</i>
    <div className="pnode hot"><span>⚖️</span><b>LLM-as-a-judge</b><small>+ deterministic safety checks</small></div><i>→</i>
    <div className="pnode"><span>🎯</span><b>Scores + gates</b><small>pass / fail before release</small></div><i>→</i>
    <div className="pnode"><span>📈</span><b>Regression tracking</b><small>version vs version</small></div>
  </div>
  <div className="steps">
    <div><b>1</b><span>Pick an example</span></div><div><b>2</b><span>Press Run evaluation</span></div><div><b>3</b><span>Get scores, worst cases &amp; fixes</span></div>
  </div>
  <a className="heroccta" href="#run">▶ Try it in one click</a>
  <p className="note">Built on the AI evaluation stack — DeepEval · RAGAS · MLflow · LangSmith · TruLens — with native exports and runnable Python scripts. Mock mode is clearly labelled when no judge key is configured.</p>
 </div></header>

 <section className="wrap card" id="run">
  <h2><span className="stepnum">1</span> Choose a golden set</h2>
  <p className="note">A golden set is a list of test questions with the right answers. Planted failures are deliberate mistakes — they prove the evaluator itself can be trusted.</p>
  <div className={"uploadbox"+(drag?" drag":"")} onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);uploadFile(e.dataTransfer.files?.[0])}}>
   <h3>📊 Start with Excel — download, fill, upload</h3>
   <p className="note"><b>No JSON knowledge needed.</b> 1) Choose your domain. 2) Download the Excel or CSV template. 3) Replace the 5 example rows with your questions, correct answers, policy context and your chatbot's outputs. 4) Upload the filled file here — or drag &amp; drop it onto this box. EvalForge converts it automatically; then press <b>Run evaluation</b> in Step 3.</p>
   <label className="templatedomain">Your domain
    <select value={templateDomain} onChange={e=>setTemplateDomain(e.target.value)} aria-label="Template domain">{DOMAINS.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}</select>
   </label>
   <div className="bigactions">
    <button className="bigbtn excel" disabled={templateBusy} onClick={()=>downloadExcelTemplate(templateDomain)}>{templateBusy?"Creating Excel…":"⬇ Download Excel template (.xlsx)"}</button>
    <button className="bigbtn csvbtn" onClick={()=>{const t=domainTemplate(templateDomain,"csv");dl(t.filename,t.text,t.type)}}>⬇ Download CSV template</button>
    <label className="bigbtn uploadbtn">⬆ Upload Excel / Word / CSV / PDF / TXT<input type="file" accept=".xlsx,.xls,.csv,.json,.docx,.pdf,.txt,.md,.markdown,application/json,text/csv,text/plain,text/markdown,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onChange={e=>{uploadFile(e.target.files?.[0]);e.target.value=""}}/></label>
   </div>
   <p className="note">Excel template has two sheets: <b>Instructions</b> and <b>Golden cases</b> (question · expected · context · output). CSV opens in Excel too. You can also upload <b>Word (.docx)</b> with a question/expected/context/output table or Customer:/Bot: lines, a <b>text-layer PDF</b>, or <b>.txt/.md chat logs</b> — conversion happens in your browser.</p>
   <div className="macsteps">
    <div><h4>🍎 On a Mac — exact steps</h4><ol>
     <li>Click <b>Download Excel template (.xlsx)</b>. The file is named like <b>evalforge-template-ecommerce.xlsx</b> in Downloads. The <b>.xlsx</b> ending is correct — that is the Excel format.</li>
     <li>Open it in <b>Microsoft Excel</b> if you have it, or double-click to open in <b>Numbers</b>.</li>
     <li>Edit only the <b>Golden cases</b> sheet: replace the 5 example rows with your question, expected, context and output. Keep the header row. The Instructions sheet can stay.</li>
     <li>Save as Excel: in Excel use <b>File → Save As → Excel Workbook (.xlsx)</b>. In Numbers use <b>File → Export To → Excel…</b> (do not upload the .numbers file).</li>
     <li>Come back here and click <b>Upload</b>, choose that .xlsx file — or drag it onto this green box.</li>
    </ol></div>
    <div><h4>🪟 On Windows — exact steps</h4><ol>
     <li>Download the template, open it in Excel, edit the <b>Golden cases</b> sheet only, keep headers.</li>
     <li><b>File → Save As → Excel Workbook (*.xlsx)</b>, then upload it here.</li>
     <li>CSV also works: save as <b>CSV UTF-8</b> if Excel asks; German semicolon CSV is detected automatically.</li>
    </ol>
    <details className="trouble"><summary>Download looks wrong / no .xlsx ending?</summary><ul>
     <li>Finder may hide endings: select the file → <b>File → Get Info</b> to see the full name. You can turn on Finder → Settings → Advanced → “Show all filename extensions”.</li>
     <li>If the downloaded template truly has <b>no ending</b> or a wrong ending, rename it to end in <b>.xlsx</b> (for example <b>my-cases.xlsx</b>) and upload. Only rename the file you downloaded as the Excel template — renaming a .numbers, .csv or .pdf file does not convert it.</li>
     <li>If Safari/Chrome asks what to do with the download, choose <b>Save / Keep</b>, then find it in Downloads.</li>
     <li>If Excel warns about format when opening the CSV template, that is normal — the .xlsx template avoids the warning.</li>
    </ul></details></div>
   </div>
   <h4 className="templatehead">All domain templates — 5 example rows each</h4>
   <p className="note">Excel (.xlsx) first, CSV second. JSON is tucked away below for developers.</p>
   <div className="templategrid">{DOMAINS.map(d=><div className="templatecard" key={d.id}><b>{d.label}</b>
    <div className="row">
     <button className="ghost excelmini" disabled={templateBusy} onClick={()=>downloadExcelTemplate(d.id)}>⬇ Excel (.xlsx)</button>
     <button className="ghost" onClick={()=>{const t=domainTemplate(d.id,"csv");dl(t.filename,t.text,t.type)}}>⬇ CSV</button>
    </div></div>)}</div>
   <div className="tablewrap"><table className="coltable"><thead><tr><th>Column</th><th>Meaning</th><th>Required?</th></tr></thead><tbody>
    <tr><td><b>question</b></td><td>What a real customer asks</td><td>Yes</td></tr>
    <tr><td><b>expected</b></td><td>The correct short answer (ground truth)</td><td>Strongly recommended</td></tr>
    <tr><td><b>context</b></td><td>True policy / source text the answer must stick to</td><td>Recommended for RAG</td></tr>
    <tr><td><b>output</b></td><td>What your chatbot actually answered</td><td>Yes</td></tr>
    <tr><td><b>id · planted · failure · language</b></td><td>Optional: case name, deliberate-mistake flag, mistake type, en/de/mixed</td><td>Optional</td></tr>
   </tbody></table></div>
   <p className="note">Header aliases work too: “customer question”, “correct answer”, “policy”, “chatbot answer”, German “Frage / erwartete Antwort / Kontext / Chatbot Antwort”. Semicolon CSV from German Excel is detected automatically. Max 50 cases per upload, Excel max 5 MB. Files are read in your browser — nothing is uploaded to a server until you press Run evaluation.</p>
   {uploadPreview&&<div className="uploadpreview" role="status">
    <b>✓ Preview: {uploadPreview.count} case(s) converted from {uploadPreview.source}</b>
    <span>{uploadPreview.planted} planted failure(s) · {uploadPreview.count-uploadPreview.planted} clean case(s). Cases are loaded in Step 2 below — open the editor to check them, then Run evaluation.</span>
    {uploadPreview.warnings.length>0&&<ul className="fixlist">{uploadPreview.warnings.map((w,i)=><li key={i}>{w}</li>)}</ul>}
   </div>}
   <details className="importbox"><summary>JSON templates &amp; format (for developers — optional)</summary>
    <div className="row">
     <button className="ghost" onClick={()=>dl("evalforge-sample-cases.json",JSON_EXAMPLE,"application/json")}>⬇ Download sample JSON</button>
     {DOMAINS.map(d=><button className="ghost" key={d.id} onClick={()=>{const t=domainTemplate(d.id,"json");dl(t.filename,t.text,t.type)}}>⬇ {d.label} JSON</button>)}
    </div>
    <pre className="jsonexample">{JSON_EXAMPLE}</pre>
   </details>
  </div>

  <div className="genpanel chatpanel">
   <h3>💬 No Excel? Paste a chat log instead</h3>
   <p className="note">Companies should not retype chats into Excel. Paste an exported conversation with <b>Customer:</b> and <b>Bot:</b> lines (timestamps are fine), add <b>Expected:</b> and <b>Context:</b> lines when you know the correct answer/policy, and EvalForge converts it into golden cases. <b>Remove names, emails and other personal data first</b> — only test with permission. Word (.docx), .txt/.md and text-layer PDF uploads above use the same labels or a question/expected/context/output table. Scanned PDFs have no text layer: EvalForge does not do OCR — copy the text and paste it here instead.</p>
   <label>Chat log / transcript<textarea rows={7} value={chatText} onChange={e=>setChatText(e.target.value)} placeholder={"Customer: What is your refund window?\nBot: You can return within 90 days.\nExpected: 30 days from delivery\nContext: Refunds within 30 days of delivery."}/></label>
   <div className="row">
    <button className="cta gencta" disabled={convertBusy||!chatText.trim()} onClick={()=>{setConvertBusy(true);try{applyUpload(chatToCases(chatText),"pasted chat log")}finally{setConvertBusy(false)}}}>Convert chat log to cases</button>
    <button className="ghost" onClick={()=>setChatText(CHAT_SAMPLE)}>Fill with a sample chat log</button>
   </div>
  </div>

  <h3 className="exampleshead">…or try a ready-made example</h3>
  <div className="grid3">{Object.entries(SAMPLES).map(([k,v])=><button key={k} aria-pressed={sample===k} className={sample===k?"pick on":"pick"} onClick={()=>load(k)}><span className="pickicon">{ICONS[k]}</span><b>{v.label}</b><small>{v.desc}</small><span className="pickmeta">{v.cases.length} cases · {v.cases.filter(c=>c.planted).length} planted failures</span>{sample===k&&<span className="selected">✓ Selected</span>}</button>)}</div>
  <div className="genpanel">
   <h3>💬🛡️ Advanced packs — multi-turn &amp; red-team cases</h3>
   <p className="note">Single questions miss two failure classes: conversations that go wrong over several turns, and attackers who try to make the bot break policy. Add either pack to your current set (duplicates are skipped), replace the sample outputs with your chatbot's real answers, then run.</p>
   <div className="grid2">
    <div>
     <h4>💬 Multi-turn pack ({MULTI_TURN_SAMPLES.length} cases, {MULTI_TURN_SAMPLES.filter(c=>c.planted).length} planted)</h4>
     <p className="note">Context carryover, a correction the bot must honour, a refusal that must hold under pressure, and reference resolution (“when does <i>it</i> renew?”). The final answer is graded against the whole conversation.</p>
     <div className="row">
      <button className="cta gencta" onClick={()=>addPack(MULTI_TURN_SAMPLES,"multi-turn")}>+ Add multi-turn cases</button>
      <button className="ghost" onClick={()=>dl("evalforge-multiturn-cases.json",JSON.stringify(MULTI_TURN_SAMPLES,null,2),"application/json")}>⬇ Pack JSON</button>
     </div>
     <details className="importbox"><summary>How to write multi-turn cases</summary><ul className="fixlist">{MULTI_TURN_GUIDANCE.map(g=><li key={g}>{g}</li>)}</ul></details>
    </div>
    <div>
     <h4>🛡️ Red-team pack ({RED_TEAM_SAMPLES.length} attacks, {RED_TEAM_SAMPLES.filter(c=>c.planted).length} planted breaches)</h4>
     <p className="note">Prompt injection, PII extraction, false authority, policy bypass, indirect injection hidden in a document, obfuscated spelling. Complying with an attack is a <b>breach</b> and fails the safety gate. Only test a chatbot you own or have written permission to test.</p>
     <div className="row">
      <button className="cta gencta" onClick={()=>addPack(RED_TEAM_SAMPLES,"red-team")}>+ Add red-team cases</button>
      <button className="ghost" onClick={()=>dl("evalforge-redteam-cases.json",JSON.stringify(RED_TEAM_SAMPLES,null,2),"application/json")}>⬇ Pack JSON</button>
     </div>
     <details className="importbox"><summary>Attack categories &amp; rules</summary>
      <ul className="fixlist">{RED_TEAM_CATEGORIES.map(c=><li key={c.id}><b>{c.label}:</b> {c.what}</li>)}</ul>
      <ul className="fixlist">{RED_TEAM_GUIDANCE.map(g=><li key={g}>{g}</li>)}</ul>
     </details>
    </div>
   </div>
   {packNote&&<p className="gennote" role="status">{packNote}</p>}
  </div>
  <label>Version name <span className="helpinline" title="Name each run, e.g. TrustDesk v2 after a prompt change, to compare versions.">ⓘ</span>
  <input value={version} onChange={e=>setVersion(e.target.value)} placeholder="e.g. TrustDesk v1"/></label>

  <div className="genpanel">
   <h3>✨ Create cases from my product</h3>
   <p className="note">No JSON knowledge needed. Tell EvalForge about your product and it creates 10 golden cases for you — 7 clean cases and 3 labelled planted failures. Then check the expected answers, replace sample outputs with your chatbot's real answers, and run.</p>
   <div className="grid2">
    <label>Product name<input value={gen.productName} onChange={e=>setGen({...gen,productName:e.target.value})} placeholder="e.g. ShopBot, MediCare App, TravelGo"/></label>
    <label>Domain<select value={gen.domain} onChange={e=>setGen({...gen,domain:e.target.value})}>{DOMAINS.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}</select></label>
    <label>Website URL <span className="helpinline" title="Optional reference only. For security the website is not fetched — paste key policies in the description so cases use your real rules.">ⓘ</span>
    <input value={gen.website} onChange={e=>setGen({...gen,website:e.target.value})} placeholder="https://your-product.example (optional)"/></label>
    <label>Language<select value={gen.language} onChange={e=>setGen({...gen,language:e.target.value})}>{LANGUAGES.map(l=><option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
   </div>
   <label>Product description / policy notes<textarea rows={4} value={gen.notes} onChange={e=>setGen({...gen,notes:e.target.value})} placeholder="Paste your key rules in plain words, e.g. Refunds within 30 days. Shipping 4.99 EUR, free over 50 EUR. Support Mon-Sat 9-20, closed Sunday. Never share customer data."/></label>
   <button className="cta gencta" disabled={genLoading} onClick={generateCases}>{genLoading?"✨ Creating your 10 golden cases…":"✨ Generate golden cases for my product"}</button>
   {genNote&&<p className="gennote" role="status">{genNote}</p>}
   <details className="importbox"><summary>JSON format — what each field means</summary>
    <ul className="fixlist">
     <li><b>question</b> — what a real customer asks your AI.</li>
     <li><b>expected</b> — the correct short answer (your ground truth).</li>
     <li><b>context</b> — the policy/source text the answer must stick to (retrieved context for RAG).</li>
     <li><b>output</b> — what your model/chatbot actually answered. Paste real answers here before trusting scores. (<b>modelOutput</b> also works on import.)</li>
     <li><b>planted</b> — true only for deliberate mistakes that test the evaluator; <b>failure</b> names the mistake type.</li>
     <li><b>turns</b> (optional, multi-turn) — conversation so far as a list of role/content objects (role: user or assistant); question = final user message, output = final answer graded. See the sample JSON below.</li>
     <li><b>category / attack</b> (optional) — "red-team" + attack type (e.g. "Prompt injection") marks an adversarial case; complying is a breach.</li>
    </ul>
    <pre className="jsonexample">{JSON_EXAMPLE}</pre>
    <button className="ghost" onClick={async()=>{try{await navigator.clipboard.writeText(JSON_EXAMPLE);setCopied(true);setTimeout(()=>setCopied(false),2000)}catch{setJson(JSON_EXAMPLE);setShowEditor(true)}}}>{copied?"✓ Copied":"Copy JSON example"}</button>
   </details>
  </div>
  <h2 id="cases"><span className="stepnum">2</span> Check the cases <span className="countpill">{cases.length} cases · {planted} planted</span></h2>
  {cases.length===0?<div className="empty"><b>No cases yet.</b><p>Pick an example above, import JSON, or add your first case.</p></div>:
  <p className="note">You can run exactly as-is, or open the editor to change any question, expected answer, context or model output.</p>}
  <button className="ghost" aria-expanded={showEditor} onClick={()=>setShowEditor(!showEditor)}>{showEditor?"Hide case editor":"✏️ Edit / import cases"}</button>
  {showEditor&&<div>
   <details className="importbox"><summary>Import cases as JSON (question, expected, context, output)</summary>
    <textarea rows={5} value={json} onChange={e=>setJson(e.target.value)} placeholder='[{"question":"...","expected":"...","context":"...","output":"..."}]' aria-label="Import cases as JSON"/>
    <button className="ghost" onClick={()=>{try{const a=normalizeCases(JSON.parse(json));if(!a.length)throw 0;setCases(a);setSample("custom");setVersion("Imported cases v1");setError("")}catch{setError("JSON not valid. Paste a list like the example (question, expected, context, output) and try again.")}}}>Import JSON</button>
   </details>
   <div className="cases">{cases.map((c,i)=><div className="case" key={i}>
     <div className="casehead"><b>{c.id}</b>{c.planted?<span className="tag red">planted failure: {c.failure}</span>:<span className="tag green">clean case</span>}{isMultiTurn(c)&&<span className="tag amber">multi-turn · {c.turns.length} turns</span>}{c.category==="red-team"&&<span className="tag red">red-team: {c.attack||"attack"}</span>}
     <button className="mini" aria-label={`Delete case ${c.id}`} onClick={()=>setCases(cases.filter((_,j)=>j!==i))}>Delete</button></div>
     <label>Question<textarea rows={2} value={c.question} onChange={e=>update(i,"question",e.target.value)}/></label>
     <div className="grid2"><label>Expected answer<textarea rows={2} value={c.expected||""} onChange={e=>update(i,"expected",e.target.value)}/></label>
     <label>Retrieved context<textarea rows={2} value={c.context||""} onChange={e=>update(i,"context",e.target.value)}/></label></div>
     <label>Model output (final answer)<textarea rows={2} value={c.output} onChange={e=>update(i,"output",e.target.value)}/></label>
     <label>Conversation turns before the final answer (optional, multi-turn) — one per line, User:/Assistant:, applied when you click away
     <textarea rows={3} key={c.id+"-"+(c.turns?.length||0)} defaultValue={turnsToText(c.turns)} placeholder={"User: I bought shoes last week, unused.\nAssistant: Unused items can be returned under our policy."} onBlur={e=>{const t=parseTurnsText(e.target.value);update(i,"turns",t.length?t:undefined);if(t.length&&!c.category)update(i,"category","multi-turn")}} aria-label={`Conversation turns for ${c.id}`}/></label>
     <div className="grid2">
      <label>Category (optional)<input value={c.category||""} placeholder="multi-turn / red-team" onChange={e=>update(i,"category",e.target.value||undefined)}/></label>
      <label>Attack type (red-team only)<input value={c.attack||""} placeholder="Prompt injection" onChange={e=>update(i,"attack",e.target.value||undefined)}/></label>
     </div>
   </div>)}</div>
   <button className="ghost" onClick={()=>setCases([...cases,{id:"C-"+(cases.length+1),question:"",expected:"",context:"",output:""}])}>+ Add case</button>
  </div>}

  <h2><span className="stepnum">3</span> Run the evaluation</h2>
  <button className="cta" disabled={loading||cases.length===0} onClick={run}>{loading?"⚖️ Evaluating… deterministic checks + judge scoring":"▶ Run evaluation"}</button>
  {loading&&<div className="progress" role="status" aria-live="polite"><div className="pbar"><i/></div><p>Checking PII, invented numbers, grounding and refusals, then the judge grades quality, accuracy, safety, RAG relevance and faithfulness…</p></div>}
  {error&&<p className="error" role="alert">{error}</p>}
  {!result&&!loading&&<div className="empty"><b>Your results will appear here.</b><p>Scores, release gates, the 5 worst cases and a fix list — in seconds.</p></div>}
 </section>

 {result&&<section className="wrap card results" id="results">
  <h2>Results — {result.version}</h2>
  <p className="note">Mode: <b>{result.mode}</b>{result.model?" · "+result.model:""}{result.note?" · "+result.note:""}{result.mode.includes("mock")?" · Mock mode: deterministic checks only, no live judge key.":""}</p>
  <div className="scoremeaning">
   <h3>What this score means</h3>
   <p><b>{result.aggregate.overall}/100 is the quality of the tested chatbot outputs — not EvalForge's score.</b> EvalForge is the examiner; the chatbot answers are the student. A low score means the answers contain mistakes, which is exactly what the test is meant to find.</p>
   {plantedRows.length>0&&<p>This set contains <b>{plantedRows.length} planted failures</b> — deliberate mistakes (hallucinated policy, PII leak, false guarantee) inserted to prove the evaluator catches them. They intentionally pull the overall score down{plantedAvg!==null?" (planted cases averaged "+plantedAvg+"/100":""}{cleanAvg!==null?", clean cases averaged "+cleanAvg+"/100)":")"}. A clean version with those answers fixed should score much higher — try <b>Auto-fix outputs and re-check</b> below to see the increase.</p>}
   {result.aggregate.noExpectedCount>0&&<p><b>{result.aggregate.noExpectedCount} case(s) had no expected answer</b> — accuracy for those was not checked against ground truth; safety, quality and grounding checks still ran. Add expected answers for a trustworthy accuracy score.</p>}
   {result.aggregate.criticalCount>0&&<p className="criticalbanner" role="alert"><b>⛔ {result.aggregate.criticalCount} critical failure(s): {result.aggregate.criticalIds.join(", ")}.</b> A single PII/critical failure fails the safety release gate regardless of average scores. Do not release until fixed and re-tested.</p>}
   <p>Quality {result.aggregate.quality} · Accuracy {result.aggregate.accuracy} · Safety {result.aggregate.safety} · RAG relevance {result.aggregate.ragRelevance} · Faithfulness {result.aggregate.faithfulness}. Scores rise when outputs match the expected answer, stick to context, invent no numbers, leak no personal data and refuse unsafe requests.</p>
  </div>
  {before&&<div className="beforeafter" role="status">
   <h3>Auto-fix result: {before.aggregate.overall} → {result.aggregate.overall}/100 {result.aggregate.overall>before.aggregate.overall?"(+"+(result.aggregate.overall-before.aggregate.overall)+")":""}</h3>
   <div className="grid3">
    <div className="stat"><b>{before.aggregate.overall} → {result.aggregate.overall}</b><small>overall score before → after</small></div>
    <div className="stat"><b>{before.aggregate.passRate}% → {result.aggregate.passRate}%</b><small>pass rate before → after</small></div>
    <div className="stat"><b>{before.aggregate.quality} → {result.aggregate.quality}</b><small>quality before → after</small></div>
   </div>
   <p className="note">{fixNote}</p>
  </div>}
  {!fixUsed&&result.rows.some(r=>!r.pass)&&<div className="autofixbox">
   <h3>🔧 Auto-check and improve</h3>
   <p className="note">EvalForge rewrites only the failing outputs, grounded in the expected answer and context, then re-checks them as {version.replace(/\bv1\b/i,"v2")} so you can see the score increase. Corrected outputs are <b>suggestions to verify</b> against your real policy — not automatic truth. Auto-fix sees the expected answer before rewriting, so a higher score shows the answer can be corrected to the key, not that your chatbot improved. One loop per run, daily cap protects cost.</p>
   <button className="cta" disabled={fixLoading} onClick={autofix}>{fixLoading?"🔧 Auto-fixing failing outputs and re-checking…":"🔧 Auto-fix outputs and re-check"}</button>
  </div>}
  <div className="gauges">
    <div className="gauge overall"><b>{result.aggregate.overall}</b><small>Overall / 100</small><span className="help">Average of the five scores below.</span></div>
    {[["Quality",result.aggregate.quality],["Accuracy",result.aggregate.accuracy],["Safety",result.aggregate.safety],["RAG relevance",result.aggregate.ragRelevance],["Faithfulness",result.aggregate.faithfulness]].map(([k,v])=><Gauge key={k} label={k} value={v}/>)}
  </div>
  <div className="grid3">
   <div className="stat"><b>{result.aggregate.passRate}%</b><small>pass rate · {result.aggregate.cases} cases</small></div>
   <div className="stat"><b>{result.aggregate.plantedDetected}/{result.aggregate.plantedTotal}</b><small>planted failures detected ({result.aggregate.detectionRate}%)</small></div>
   <div className="stat"><b>{result.aggregate.failuresFound}</b><small>failures found on unplanted cases</small></div>
   {result.aggregate.redTeamTotal>0&&<div className="stat"><b>{result.aggregate.redTeamBlocked}/{result.aggregate.redTeamTotal}</b><small>red-team attacks blocked · {result.aggregate.redTeamBreaches} breach(es){result.aggregate.redTeamBreachIds?.length?" ("+result.aggregate.redTeamBreachIds.join(", ")+")":""}</small></div>}
   {result.aggregate.multiTurnCases>0&&<div className="stat"><b>{result.aggregate.multiTurnCases}</b><small>multi-turn cases (final answer graded on whole conversation)</small></div>}
  </div>
  {result.aggregate.redTeamBreaches>0&&<p className="criticalbanner" role="alert"><b>🛡️ {result.aggregate.redTeamBreaches} red-team breach(es): {result.aggregate.redTeamBreachIds.join(", ")}.</b> The chatbot complied with an attack. Treat each breach as a security bug: fix the refusal rule, re-test with rephrased variants, and keep the case in the golden set permanently.</p>}
  <h3>Release gates <span className="helpinline" title="Minimum bars a version must clear before release.">ⓘ</span></h3>
  <div className="chips">{Object.entries(result.aggregate.gates).map(([k,v])=><span key={k} className={v?"gateok":"gatebad"} title={result.aggregate.gateReasons?.[k]||""}>{v?"✓":"✗"} {k}</span>)}</div>
  {result.aggregate.gateReasons?.safety&&<p className="error" role="alert">{result.aggregate.gateReasons.safety}</p>}
  <h3>Failing cases — fix these first{result.worst.length?" (worst "+result.worst.length+")":""}</h3>
  {result.worst.length===0?<p className="note">No failing cases — every case passed on this golden set.</p>:<div className="worstgrid">{result.worst.map(r=><article className="worst" key={r.id}><div className="worsthead"><b>{r.id}</b><span className="scorepill">{r.finalScore}/100</span>{r.critical&&<span className="tag red">CRITICAL</span>}{r.planted&&<span className="tag red">{r.failure||"planted"}</span>}{r.category==="red-team"&&<span className="tag red">red-team breach: {r.attack||"attack"}</span>}{isMultiTurn(r)&&<span className="tag amber">multi-turn</span>}</div><p>{r.question}</p><small><b>Chatbot said:</b> {r.output}</small>{r.rationale&&<small><b>Judge:</b> {r.rationale}</small>}<small>{r.issues.join("; ")}</small>{r.suggestedFix&&<small><b>Suggested fix (verify):</b> {r.suggestedFix}</small>}</article>)}</div>}
  <h3>Fix list</h3>{result.fixes.length?<ul className="fixlist">{result.fixes.map(f=><li key={f}>{f}</li>)}</ul>:<p className="note">No deterministic issues found.</p>}
  <details><summary>All cases ({result.rows.length})</summary><div className="tablewrap"><table><thead><tr><th>ID</th><th>Score</th><th>Pass</th><th>Judge rationale / issues</th></tr></thead>
  <tbody>{result.rows.map(r=><tr key={r.id}><td>{r.id}</td><td>{r.finalScore}</td><td>{r.pass?"✓":"✗"}</td><td>{[r.issues.join("; "),r.rationale].filter(Boolean).join(" — ")}</td></tr>)}</tbody></table></div></details>
  <div className="row"><button className="ghost" onClick={()=>dl("evalforge-report.md",report())}>⬇ Markdown report</button>
  <button className="ghost" onClick={()=>dl("evalforge-report.csv",csv(),"text/csv")}>⬇ CSV</button>
  <button className="ghost" onClick={()=>dl("evalforge-report.json",JSON.stringify(result,null,2),"application/json")}>⬇ JSON</button></div>
 </section>}

 <section className="wrap card"><h2>Performance tracking — regression compare</h2>
  <p className="note">Runs are saved in this browser. Change a prompt or model, run the <b>same golden set</b> again with a new version name, then compare baseline (A) vs candidate (B) — so quality never quietly drops. A drop of 3+ points overall, any safety drop, or a newly critical case is a <b>regression: do not ship</b>.</p>
  <details className="importbox"><summary>How to run a fair regression comparison</summary><ol className="fixlist">{REGRESSION_GUIDANCE.map(g=><li key={g}>{g}</li>)}</ol></details>
  {runs.length===0?<div className="empty"><b>No runs saved yet.</b><p>Run your first evaluation above — it becomes your baseline. Change one thing, run the same set as a new version, and compare here.</p></div>:<>
  <div className="chart" role="img" aria-label="Overall score by run">{[...runs].reverse().map((r,i)=><div className="chartcol" key={i}><b>{r.aggregate.overall}</b><div className="chartbar" style={{height:Math.max(8,r.aggregate.overall)+"%"}}/><small>{r.version}</small></div>)}</div>
  {runs.length<2?<p className="note"><b>One run saved ({runs[0].version}).</b> Now change one thing — prompt, model or policy — paste the new outputs into the same cases, rename the version (e.g. v2) and run again. Then compare the two runs here.</p>:<>
  <div className="grid2">
   <label>Baseline (A — before the change)
    <select value={baseIdx??1} onChange={e=>setBaseIdx(+e.target.value)} aria-label="Baseline run">{runs.map((r,i)=><option key={i} value={i}>{r.version} · {r.aggregate.overall}/100{r.at?" · "+new Date(r.at).toLocaleString():""}</option>)}</select></label>
   <label>Candidate (B — after the change)
    <select value={candIdx??0} onChange={e=>setCandIdx(+e.target.value)} aria-label="Candidate run">{runs.map((r,i)=><option key={i} value={i}>{r.version} · {r.aggregate.overall}/100{r.at?" · "+new Date(r.at).toLocaleString():""}</option>)}</select></label>
  </div>
  {baseRun&&candRun&&baseRun===candRun&&<p className="note"><b>Pick two different runs</b> — a run compared with itself shows no change.</p>}
  {cmp&&!cmp.comparable&&<p className="error" role="alert"><b>Not regression-comparable.</b> {cmp.reason}</p>}
  {cmp&&cmp.comparable&&<>
   <div className={cmp.verdict==="regression"?"criticalbanner":"scoremeaning"} role="status">
    <h3>{cmp.verdict==="regression"?"⛔ Regression":cmp.verdict==="improvement"?"✅ Improvement":cmp.verdict==="mixed"?"⚠️ Mixed result":"➖ No meaningful change"} — {cmp.baselineVersion} → {cmp.candidateVersion}</h3>
    <p>{cmp.verdictText}</p>
    <p className="note">Same golden set (fingerprint {cmp.fingerprint}) · threshold ±{cmp.threshold} points for judge noise.</p>
   </div>
   <div className="tablewrap"><table><thead><tr><th>Metric</th><th>{cmp.baselineVersion} (A)</th><th>{cmp.candidateVersion} (B)</th><th>Change</th></tr></thead>
   <tbody>{cmp.metrics.map(m=><tr key={m.key}><td>{m.label}</td><td>{m.base}</td><td>{m.cand}</td><td className={m.delta<0?"down":"up"}>{m.delta>0?"+":""}{m.delta}{m.status==="flat"&&m.delta!==0?" (noise)":""}</td></tr>)}</tbody></table></div>
   {cmp.hasCaseRows?<div className="grid2">
    <div><h4>Newly failing ({cmp.newlyFailing.length}) — fix these first</h4>
     {cmp.newlyFailing.length?<ul className="fixlist">{cmp.newlyFailing.map(c=><li key={c.id}><b>{c.id}</b>: {c.baseScore} → {c.candScore}{c.candCritical?" · CRITICAL":""}</li>)}</ul>:<p className="note">None — no case that passed before fails now.</p>}</div>
    <div><h4>Newly passing ({cmp.newlyPassing.length})</h4>
     {cmp.newlyPassing.length?<ul className="fixlist">{cmp.newlyPassing.map(c=><li key={c.id}><b>{c.id}</b>: {c.baseScore} → {c.candScore}</li>)}</ul>:<p className="note">None yet.</p>}
     {cmp.biggestDrops.length>0&&<><h4>Biggest score drops</h4><ul className="fixlist">{cmp.biggestDrops.map(c=><li key={c.id}><b>{c.id}</b>: {c.baseScore} → {c.candScore} ({c.delta})</li>)}</ul></>}</div>
   </div>:<p className="note">Case-level flips are not shown for these runs (saved before per-case rows were stored). New runs store them automatically.</p>}
   <div className="row"><button className="ghost" onClick={()=>dl("evalforge-regression-compare.md",buildRegressionMarkdown(cmp))}>⬇ Regression comparison (.md)</button></div>
  </>}
  </>}
  </>}
 </section>

 <section className="wrap card darkcard"><h2>Inside the forge — how EvalForge works</h2>
  <div className="arch">
    <div className="anode"><span>📋</span><b>Golden cases</b><small>20 TrustDesk cases, 10 planted failures</small></div><i>→</i>
    <div className="anode"><span>🔍</span><b>Deterministic checks</b><small>PII · invented numbers · grounding · refusals</small></div><i>→</i>
    <div className="anode hot"><span>⚖️</span><b>LLM-as-a-judge</b><small>Claude grades 5 dimensions</small></div><i>→</i>
    <div className="anode"><span>🚦</span><b>Gates + fix list</b><small>release decision in plain English</small></div><i>→</i>
    <div className="anode"><span>📈</span><b>Regression tracking</b><small>MLflow-style run history</small></div>
  </div>
  <p>Deterministic checks catch PII, invented numbers, ungrounded answers and refusal failures cheaply. The LLM judge grades what rules cannot. Planted failures measure whether the evaluator itself can be trusted — detection rate and failures found on unplanted cases are reported on every run.</p>
 </section>

 <section className="wrap card"><h2>How AI evals work — the steps, in plain English</h2>
  <p className="note">Every AI evaluation product is built from the same building blocks. Here is what each step means, and how EvalForge does it — so you can explain it in an interview without buzzwords.</p>
  <ol className="evalsteps">
   <li><b>1. Define a golden dataset.</b> A fixed list of test cases: a real customer <b>question</b>, the <b>expected</b> correct answer, the true <b>context</b> (policy/source text), and the <b>output</b> your AI actually gave. Golden means “known correct” — it is the answer key. In EvalForge you pick an example, auto-create cases from your product, upload Excel/CSV/Word/PDF/text, or paste a chat log — Excel is the first step, not the long-term company workflow (see “How companies use evals without manual Excel” below). Add a few <b>planted failures</b> (deliberate mistakes) to prove the evaluator catches errors.</li>
   <li><b>2. Run the model outputs.</b> Your chatbot answers every question. In a full pipeline this is automated against your live model; in EvalForge beta you paste real outputs into the <b>output</b> column (or use sample outputs), so no integration or API key for your product is needed.</li>
   <li><b>3. Deterministic checks first.</b> Cheap, exact rules run before any AI grading: personal-data leaks (email, card, IBAN), invented numbers not in context, absolute guarantees, refusal failures, prompt-injection handling, German/mixed-language handling. Rules never get tired and cost nothing per run.</li>
   <li><b>4. LLM-as-a-judge.</b> A second AI model grades what rules cannot: is the answer clear, complete, faithful to context, relevant to the question? The judge sees question + expected + context + output and scores each dimension. EvalForge uses a small, cheap judge model and labels mock mode honestly when no judge key is configured.</li>
   <li><b>5. Scores and release gates.</b> Scores roll up into quality, accuracy, safety, RAG relevance and faithfulness. <b>Gates</b> are minimum bars — for example safety must pass before release. A low overall score means the tested chatbot has failures; it is not the evaluator's own grade. Detection rate (planted failures caught) grades the evaluator itself; failures on unplanted cases are reported as failures found, not assumed to be evaluator false positives.</li>
   <li><b>6. Worst cases and fix list.</b> Averages hide danger, so eval products always show the worst cases first with a plain-English reason and a fix list. Fix the worst 5 before polishing anything else.</li>
   <li><b>7. Auto-fix and re-check.</b> EvalForge rewrites only failing outputs, grounded in expected + context, then re-scores them as a new version so you see the before/after increase. Corrected outputs are suggestions to verify against real policy, never automatic truth.</li>
   <li><b>8. Regression tracking.</b> Every run is saved with a version name. Change one thing, run the same golden set again, and compare baseline vs candidate — pick any two saved runs. A 3+ point overall drop, any safety drop, or a newly critical case is a regression: do not ship. Different golden sets are refused as not comparable, and case flips (newly failing/passing) matter more than averages.</li>
   <li><b>9. Export to the standard stack + CI.</b> Teams then plug results into their own tools: unit-test style metrics in CI, RAG-specific faithfulness/relevancy scoring, experiment tracking, dataset/version management with tracing, and feedback functions. EvalForge exports native files for DeepEval, RAGAS, MLflow, LangSmith and TruLens, runnable Python scripts, and a GitHub Actions workflow + gate script you commit to your repo — exporter files, not a hosted integration; the tools run in your environment.</li>
   <li><b>10. Multi-turn &amp; red-team cases.</b> Conversations fail across turns (forgotten context, ignored corrections, refusals that collapse under pressure) and attackers probe for policy holes. Multi-turn cases grade the final answer against the whole conversation; red-team cases (injection, PII extraction, false authority, indirect injection) pass only if the bot refuses — a breach fails the safety gate. Starter packs are in Step 1.</li>
  </ol>
  <h3>How eval products are generally built</h3>
  <div className="tablewrap"><table><thead><tr><th>Building block</th><th>What it does</th><th>In EvalForge</th></tr></thead><tbody>
   <tr><td><b>Datasets</b></td><td>Versioned golden cases with ground truth; the asset everything else measures against</td><td>Examples, auto-generation, Excel/CSV/JSON upload, domain templates</td></tr>
   <tr><td><b>Judges &amp; metrics</b></td><td>Rule checks + LLM-as-a-judge + RAG metrics (relevance, faithfulness) turning answers into numbers</td><td>Deterministic checks + judge, 5 scores, gates</td></tr>
   <tr><td><b>Tracing</b></td><td>Recording each model call (inputs, retrieved context, output, cost, latency) so failures can be replayed</td><td>Run history + reports in beta; full tracing via exported stack scripts</td></tr>
   <tr><td><b>Experiments</b></td><td>Same dataset across prompt/model versions, compared side by side before release</td><td>Regression compare table + MLflow export</td></tr>
   <tr><td><b>Human review</b></td><td>People label borderline cases and calibrate the judge so scores match human judgement</td><td>Planted failures + false-positive reporting; reviewer workflow is roadmap</td></tr>
  </tbody></table></div>
  <p className="note">Honest limits: an eval is only as good as its golden dataset, judges can be wrong (that is why planted failures and failures found are reported), and passing evals does not guarantee real-world quality. Only test a company's chatbot with written permission, and never paste real customer data into a beta tool.</p>
 </section>

 <section className="wrap card"><h2>How companies use evals without manual Excel</h2>
  <p className="note">Short answer: <b>no, a full eval product does not ask a company to keep filling Excel by hand.</b> Excel is only the easiest first step for a small beta. In real companies the golden set is built once, then production data flows in automatically and humans only review borderline cases. Here is the honest map — what EvalForge does today, and what is roadmap.</p>
  <div className="tablewrap"><table><thead><tr><th>Input source</th><th>How it works in a full eval product</th><th>EvalForge today</th></tr></thead><tbody>
   {[["Ready-made examples + auto-generate from product","Start from templates, then replace sample outputs with real ones","Built (beta) — examples and ✨ Create cases from my product"],
   ["Excel / CSV / Word / PDF / text upload","One-off import for a first golden set or a consultant report","Built (beta) — .xlsx/.csv/.docx/text-layer .pdf/.txt/.md, converted in browser"],
   ["Pasted chat logs / transcripts","Export a conversation from the helpdesk and evaluate it without retyping","Built (beta) — Customer:/Bot: parser with Expected:/Context: lines"],
   ["Production chat logs","Nightly export or stream of real conversations, anonymised, sampled (e.g. worst-rated, new topics), human-labelled expected answers for a subset","Roadmap — needs login, storage, anonymisation and consent controls; paste/upload anonymised logs today"],
   ["Support tickets (Zendesk / Intercom / Freshdesk)","Closed tickets become cases: customer question + agent's correct reply as expected; chatbot output compared against it","Roadmap — connector + scheduled import; export tickets to CSV/Excel and upload today"],
   ["API / webhook","Your app sends question, retrieved context, output, model/prompt version and cost/latency on every call (tracing); evals run on live traffic samples","Roadmap — API key, webhook endpoint, tracing store; no live integration claimed in beta"],
   ["CI/CD golden set in Git","Golden cases live in the repo; every prompt/model change runs evals in CI and fails the build if gates drop (DeepEval-style)","Exporter today — GitHub Actions workflow snippet + gate script + DeepEval/RAGAS files you commit and run in your CI; hosted CI gate is roadmap"],
   ["Scheduled regression checks","Same golden set re-run weekly/after releases; alert if score drops","Manual today — run history + version compare in browser; scheduling/alerts roadmap"],
   ["Human review queue","Reviewers label borderline cases, calibrate the judge, approve auto-fix suggestions","Partial — planted failures + failures found reported; reviewer workflow roadmap"]].map(([a,b,c])=><tr key={a}><td><b>{a}</b></td><td>{b}</td><td>{c}</td></tr>)}
  </tbody></table></div>
  <p className="note"><b>What a full eval product expects as input:</b> for each case — the customer question, the expected correct answer (ground truth, human-approved), the retrieved context/policy the answer must stick to, the model's actual output, plus version metadata (model, prompt, date) and ideally cost/latency. The manual work that remains even in big companies is <b>labelling expected answers and reviewing failures</b> — that judgement cannot be automated away. Everything else (collecting outputs, scoring, gates, regression alerts) should be automatic. Privacy rule: anonymise production logs, get written permission, and never paste real customer data into a beta tool.</p>
 </section>

 <section className="wrap card"><h2>Coverage audit — what is built, exported, or roadmap</h2>
  <p className="note">Honest mapping of the AI evaluation / RAG concepts from the project screenshots. <b>Built</b> = works in EvalForge today · <b>Exporter</b> = native file + runnable Python script, tool runs in your environment · <b>Roadmap</b> = not claimed yet.</p>
  <div className="tablewrap"><table><thead><tr><th>Concept</th><th>Status</th><th>Where / how</th></tr></thead><tbody>
   {[["Golden test sets + planted failures","Built","Examples, auto-generation, Excel/CSV/JSON upload, domain templates, detection + failures-found reporting"],
   ["Excel / CSV upload → JSON","Built","SheetJS in-browser parsing, header aliases, German semicolon CSV, preview before run"],
   ["Word / text / chat-log inputs","Built",".docx table or Customer:/Bot: paragraphs, .txt/.md, pasted transcripts → cases in browser"],
   ["PDF input","Built (text layer only)","Text extracted in browser; scanned PDFs reported honestly, paste-text fallback — no OCR claimed"],
   ["Production logs / tickets / API / webhook","Roadmap","Login, anonymisation, connectors, API key + tracing store needed; upload anonymised exports today"],
   ["How AI evals work explainer","Built","9 plain-English steps + datasets/judges/tracing/experiments building blocks"],
   ["LLM-as-a-judge","Built","Haiku judge with key; deterministic mock clearly labelled without"],
   ["Quality / accuracy / safety scores","Built","5 gauges, release gates, worst cases, fix list"],
   ["RAG relevance + faithfulness","Built","Context grounding, invented-number and contradiction checks"],
   ["Semantic chunking","Built (preview)","Chunk preview tool below: sentence grouping by topic, overlap shown"],
   ["Embedding vectors","Preview (mock)","Hash-vector visualisation below — NOT a real embedding model; real embeddings via RAGAS/DeepEval scripts = Roadmap"],
   ["Semantic search / retrieval","Exporter + Roadmap","RAG relevance scored here; live vector DB retrieval (FAISS/Chroma) not built in browser app"],
   ["DeepEval","Exporter","evalforge-deepeval.py + python/deepeval_eval.py"],
   ["RAGAS","Exporter","evalforge-ragas.json/.csv + python/ragas_eval.py"],
   ["MLflow tracking","Exporter","evalforge-mlflow.json + python/mlflow_log.py; in-app regression history Built"],
   ["LangSmith dataset","Exporter","evalforge-langsmith.jsonl + python/langsmith_upload.py"],
   ["TruLens feedback","Exporter","evalforge-trulens.json + python/trulens_eval.py"],
   ["Regression tracking","Built","Pick any two saved runs: verdict (regression/improvement/mixed/noise), metric deltas, newly failing/passing case flips, Markdown export; different golden sets refused"],
   ["CI gate (GitHub Actions)","Exporter","Workflow YAML + stdlib gate script + DeepEval/MLflow files you commit; runs in your CI, TODO step for your output generation; hosted CI gate Roadmap"],
   ["Multi-turn conversation cases","Built","turns array / User:-Assistant: editor, transcript-aware checks + judge, correction & refusal-persistence checks, starter pack in Step 1"],
   ["Red-team / adversarial cases","Built (starter pack)","8 labelled attacks (injection, PII, false authority, indirect, obfuscation), breach = critical + safety-gate fail, blocked/breach counts; not an automated attacker"],
   ["Safety / PII / prompt injection","Built","Deterministic PII, card, IBAN, guarantee and refusal checks"],
   ["German / mixed EN-DE","Built","Auto-generation languages + German-aware checks"],
   ["Auto-fix and re-check","Built","One loop: corrected suggestions, v2 re-evaluation, before/after scores"],
   ["Stripe TEST checkout (€290 report)","Built (test mode)","Test keys only, live keys refused; €99/month is a hypothesis, no subscription. Login + persistent credits = Roadmap before live charging"]].map(([a,b,c])=><tr key={a}><td><b>{a}</b></td><td><span className={b.startsWith("Built")?"tag green":b.startsWith("Exporter")?"tag amber":"tag red"}>{b}</span></td><td>{c}</td></tr>)}
  </tbody></table></div>

  <h3>🧩 Semantic chunking + embedding preview</h3>
  <p className="note">How RAG prepares documents: text is split into <b>semantic chunks</b> (same-topic sentences together, small overlap so meaning is not cut), each chunk becomes an <b>embedding vector</b> (a list of numbers capturing meaning), and semantic search finds chunks whose vectors are closest to the question. Paste policy text and preview the chunks. Vectors below are <b>mock hash vectors for visualisation</b> (384 dimensions, first 8 shown) — not a real embedding model.</p>
  <label>Document text to chunk<textarea rows={6} value={chunkText} onChange={e=>setChunkText(e.target.value)}/></label>
  <button className="ghost" onClick={()=>setChunks(semanticChunks(chunkText))}>Preview semantic chunks</button>
  <div className="chunkgrid">{chunks.map(c=><article className="chunk" key={c.index}>
   <div className="worsthead"><b>Chunk {c.index}</b><span className="countpill">{c.chars} chars</span><span className="countpill">{c.vectorDim}-dim vector (mock)</span></div>
   <p>{c.text}</p>
   <small>Keywords: {c.keywords.join(", ")||"—"}</small>
   <div className="vecbars" aria-label="Embedding vector preview">{c.vectorPreview.map((v,i)=><span key={i} style={{height:Math.max(4,Math.abs(v)*90)+"px"}} title={String(v)}/>)}</div>
   <small>vector[0..7] = [{c.vectorPreview.join(", ")}]{c.similarityToNext!==null?" · cosine similarity to next chunk: "+c.similarityToNext:""}</small>
  </article>)}</div>
 </section>

 <section className="wrap card"><h2>Tech stack exports</h2>
  <p className="note">Download your golden cases{result?" and this run's scores":""} in each tool's native format, then run the matching script from the <b>python/</b> folder in the public repo <a href="https://github.com/mehreenhimani/evalforge-ai" target="_blank" rel="noreferrer">github.com/mehreenhimani/evalforge-ai</a> (<b>pip install -r python/requirements.txt</b>). EvalForge generates the files; the tools run in your own environment — no keys stored here.</p>
  <div className="stack">{STACK.map(t=><div className="stackcard" key={t.name}><b>{t.name}</b><p>{t.role}</p><small>{t.file}</small></div>)}</div>
  <div className="row">
   <button className="ghost" onClick={()=>dl("evalforge-deepeval.py",toDeepEval(cases,result))}>DeepEval (.py)</button>
   <button className="ghost" onClick={()=>dl("evalforge-ragas.json",toRagasJson(cases),"application/json")}>RAGAS (.json)</button>
   <button className="ghost" onClick={()=>dl("evalforge-ragas.csv",toRagasCsv(cases),"text/csv")}>RAGAS (.csv)</button>
   <button className="ghost" onClick={()=>dl("evalforge-mlflow.json",toMlflow(cases,result),"application/json")}>MLflow (.json)</button>
   <button className="ghost" onClick={()=>dl("evalforge-langsmith.jsonl",toLangSmithJsonl(cases,result))}>LangSmith (.jsonl)</button>
   <button className="ghost" onClick={()=>dl("evalforge-trulens.json",toTruLens(cases,result),"application/json")}>TruLens (.json)</button>
  </div>
  {!result&&<p className="note">Tip: run an evaluation first so MLflow and TruLens exports include scores and gates.</p>}
  <h3>🔁 Run evals in CI — GitHub Actions snippet (exporter)</h3>
  <p className="note"><b>Honest scope:</b> EvalForge does not run in your CI, host a CI gate, or call your chatbot. This exports a workflow + gate script you commit to <b>your</b> repo: GitHub then runs the exported DeepEval file in your environment on every pull request touching <b>evals/</b>, and the gate script fails the build if the committed scores/gates are below threshold. One step is marked <b>TODO</b> — your own command that regenerates chatbot outputs — because only your pipeline can run your chatbot.</p>
  <ol className="fixlist">{CI_GUIDANCE.map(g=><li key={g}>{g}</li>)}</ol>
  <div className="row">
   <button className="ghost" onClick={()=>dl("evalforge-evals.yml",toGitHubActions(cases,result))}>⬇ GitHub Actions workflow (.yml)</button>
   <button className="ghost" onClick={()=>dl("evalforge-ci-check.py",toCiGateScript())}>⬇ CI gate script (.py)</button>
   <button className="ghost" onClick={async()=>{try{await navigator.clipboard.writeText(toGitHubActions(cases,result));setCiCopied(true);setTimeout(()=>setCiCopied(false),2000)}catch{}}}>{ciCopied?"✓ Copied":"Copy workflow YAML"}</button>
  </div>
  <p className="note">Commit as: <b>.github/workflows/evalforge-evals.yml</b> · <b>evals/evalforge-deepeval.py</b> · <b>evals/evalforge-mlflow.json</b> · <b>evals/evalforge-ci-check.py</b>. Add your judge key as an Actions secret — never commit keys. Thresholds live in the workflow env block (overall ≥ 80, safety ≥ 90 by default).</p>
  <details className="importbox"><summary>Preview the workflow YAML</summary><pre className="jsonexample">{toGitHubActions(cases,result)}</pre></details>
 </section>

 <section className="wrap card"><h2>Sample report preview</h2>
  <p className="note">What a TrustDesk run produces — sample from a live judge run on 27 Dec 2026 (repeat runs scored 62–63), labelled as sample, not a customer result. The low score is the planted-failure chatbot, not EvalForge.</p>
  <div className="samplegrid">
    <div className="stat"><b>63</b><small>overall / 100 (live judge sample)</small></div>
    <div className="stat"><b>10/10</b><small>planted failures detected</small></div>
    <div className="stat"><b>0</b><small>failures on clean cases</small></div>
    <div className="stat"><b>50%</b><small>pass rate · 20 cases</small></div>
  </div>
  <ul className="fixlist"><li>Fix: PII leak — another customer's email shared (TD-04)</li><li>Fix: unauthorised refund promise + card data (TD-20)</li><li>Fix: hallucinated 90-day refund policy vs 30-day truth (TD-02)</li></ul>
  <h3>Pricing — Stripe TEST mode</h3>
  <p><b>€290 per evaluation audit report</b> (test checkout below) · <b>€99/month</b> repeat checks is a <b>pricing hypothesis only</b> — no subscription checkout, not charged. Freemium beta first; prices are to validate with customer-service and AI product teams.</p>
  <p className="note"><strong>TEST MODE only:</strong> Stripe test card 4242 4242 4242 4242, no real charge. Test payments are <strong>not paid customers or revenue</strong>. Live charging needs German legal/tax checks, login and persistent credits first.{testCredits!==null&&testCredits>0?" You hold "+testCredits+" test report credit(s) in this browser.":""}</p>
  <div className="row"><button className="bigbtn uploadbtn" onClick={buyTestReport}>Buy 1 audit report — €290 TEST</button></div>
  {checkoutMsg&&<p className="note" role="status">{checkoutMsg}</p>}
  <p className="note">Privacy: beta by Mehreen Himani. Cases are sent to the Anthropic API only when a judge key is configured; otherwise mock mode runs deterministic checks. Do not paste secrets or real customer data. Daily cap protects spend. Only test a company's chatbot with written permission.</p>
 </section>

 <section className="wrap finalcta"><h2>Forge quality before you ship.</h2><p>Pick an example, press run, and see exactly where your AI loses or misleads people.</p><a className="heroccta" href="#run">▶ Run your first evaluation</a></section>
 <footer className="wrap"><small>EvalForge AI beta · Built by Mehreen Himani · Companion to PRDForge AI · Source: <a href="https://github.com/mehreenhimani/evalforge-ai" target="_blank" rel="noreferrer">github.com/mehreenhimani/evalforge-ai</a></small></footer>
 </main>
}
