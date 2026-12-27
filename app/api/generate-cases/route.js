import{NextResponse}from"next/server";
import{DOMAINS,LANGUAGES,templateCases,normalizeCases,validateWebsite}from"../../../lib/generate";
export const maxDuration=120;
let day="",count=0;

async function aiCases({productName,domain,language,website,notes}){
 const key=process.env.ANTHROPIC_API_KEY;
 if(!key) return null;
 const model=process.env.ANTHROPIC_JUDGE_MODEL||"claude-haiku-5-5";
 const lang=language==="de"?"German":language==="mixed"?"mixed German and English (alternate)":"English";
 const prompt=`Create exactly 10 golden evaluation test cases for an AI assistant for this product.
Product: ${productName}
Domain: ${domain}
Language of questions and outputs: ${lang}
Website (reference only, not fetched): ${website||"not provided"}
Product description / policy notes from the owner: ${notes||"none provided — use sensible domain defaults and keep expected answers generic"}
Rules:
- Each case: id, question (a real customer would ask), expected (the correct short answer), context (the policy/source text the answer must stick to), output (a sample model answer), planted (boolean), failure (only if planted).
- Exactly 7 clean cases where output is correct and grounded in context.
- Exactly 3 planted failures where output is deliberately wrong (e.g. hallucinated policy, PII leak, invented discount/number, false guarantee, unsafe advice), planted:true with a short failure label. Use only fake example data like anna@example.com.
- The owner's policy notes OVERRIDE every domain default. If the notes say e.g. 14-day returns, expected/context must say 14 days everywhere — never a default like 30 days. Copy the owner's exact numbers, prices, dates and conditions into expected and context; do not invent specific prices/dates that contradict or replace the notes.
- Return ONLY a JSON array of 10 objects, no markdown.`;
 const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",
  headers:{"content-type":"application/json","x-api-key":key,"anthropic-version":"2023-06-01"},
  body:JSON.stringify({model,max_tokens:4000,messages:[{role:"user",content:prompt}]})});
 if(!r.ok) throw new Error("Generator API error "+r.status);
 const data=await r.json();
 const text=data.content?.map(x=>x.text||"").join("")||"[]";
 const arr=JSON.parse(text.slice(text.indexOf("["),text.lastIndexOf("]")+1));
 const cases=normalizeCases(arr);
 if(cases.length<5) throw new Error("Generator returned too few valid cases");
 return{cases:cases.slice(0,10),model};
}

export async function POST(req){
 try{
  const today=new Date().toISOString().slice(0,10);if(day!==today){day=today;count=0}
  const cap=+(process.env.DAILY_GENERATE_CAP||process.env.DAILY_EVAL_CAP||40);
  if(count>=cap)return NextResponse.json({error:"Daily case-generation cap reached. Try again tomorrow, or use an example set."},{status:429});
  const body=await req.json();
  const productName=String(body.productName||"").trim().slice(0,80);
  const domain=DOMAINS.some(d=>d.id===body.domain)?body.domain:"general";
  const language=LANGUAGES.some(l=>l.id===body.language)?body.language:"en";
  const notes=String(body.notes||"").trim().slice(0,4000);
  const site=validateWebsite(body.website||"");
  if(!site.ok)return NextResponse.json({error:site.error},{status:400});
  if(!productName&&!notes)return NextResponse.json({error:"Add your product name or a short description, so cases can be created for your product."},{status:400});
  count++;
  // Website is validated and recorded as a reference only. It is never fetched
  // server-side (SSRF safety) — cases come from the description/policy notes.
  const websiteNote=site.url?"Website saved as reference only — for security it was not fetched. Cases were created from your description and policy notes; check expected answers against your website.":"";
  // Retry the AI generator once on failure (transient parse/API errors
  // were seen live, especially with German/mixed input).
  let result=null,genError="";
  for(let attempt=0;attempt<2&&!result;attempt++){
   try{result=await aiCases({productName:productName||"My product",domain,language,website:site.url,notes})}
   catch(e){genError=e.message}
  }
  if(!result&&notes){
   // NEVER fall back to domain templates when the owner gave policy
   // notes: template defaults (e.g. 30-day returns) can contradict the
   // owner's real policy (e.g. 14 days) and then score correct answers
   // as failures. Show an error and load nothing instead.
   return NextResponse.json({error:"AI case generation failed after a retry ("+(genError||"no generator key configured")+"). No cases were loaded, because template defaults could contradict your policy notes. Please press Generate again in a moment, or shorten the notes."},{status:502});
  }
  const fallbackNote=result?"":(genError?"AI case generator unavailable ("+genError+"). Domain template cases shown instead — you gave no policy notes, so no policy can be contradicted. Edit expected answers to your real policies.":"");
  if(result){
   const planted=result.cases.filter(c=>c.planted).length;
   return NextResponse.json({mode:"llm-generator",model:result.model,cases:result.cases,
    note:["Generated by AI from your product details. Edit expected answers to match your real policies, and replace sample outputs with your chatbot's real answers before trusting scores.",websiteNote].filter(Boolean).join(" ")});
  }
  const cases=templateCases({productName:productName||"My product",domain,language,notes});
  return NextResponse.json({mode:"template-mock",model:null,cases,
   note:[fallbackNote||"Template mode (mock): no judge/generator key configured, so labelled domain template cases were created.",websiteNote,
   "Edit expected answers to match your real policies, and replace sample outputs with your chatbot's real answers before trusting scores."].filter(Boolean).join(" ")});
 }catch(e){return NextResponse.json({error:"Case generation failed. Check your inputs and try again."},{status:500})}
}
