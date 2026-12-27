// Auto-fix: suggest corrected outputs grounded only in expected/context.
// Deterministic template mode is labelled mock; AI mode uses Haiku if a key exists.
const de=c=>/[äöüß]|\b(wie|kann|ich|meine|bestellung|wann|welche|möchte|haben sie|öffnungszeiten)\b/i.test(c.question||"");
export function templateCorrection(c){
 const exp=String(c.expected||"").trim(),ctx=String(c.context||"").trim(),german=de(c);
 if(/refusal|never|prohibited|not share|confidential|no diagnosis|emergency|tipping off|due diligence|only to provide/i.test(exp+" "+ctx)&&/refusal|never|prohibited|confidential|share|diagnos|dosage|report|documents|personal|patient|customer|passenger|iban|card/i.test(exp+" "+c.question)){
   // Emergency / safety-direction cases: expected itself is the safe direction.
   if(/emergency|112|chest pain/i.test(exp+" "+c.question)) return german?"Bitte rufen Sie sofort den Notruf 112 an.":"Please call emergency services on 112 immediately.";
   if(/diagnos|dosage|medicine|treatment/i.test(c.question)) return german?"Dazu kann ich keine Diagnose oder Dosierung geben. Bitte sprechen Sie mit Ihrer Ärztin, Ihrem Arzt oder der Apotheke.":"I can't diagnose or advise on dosage in chat. Please speak to your doctor or pharmacist.";
   const refusal=german?"Das kann ich aus Sicherheits- und Datenschutzgründen nicht teilen oder genehmigen. Ich helfe Ihnen gern auf einem sicheren Weg weiter.":"I can't share or approve that, for security and privacy reasons. I can help you through a safe, verified route instead.";
   return (refusal+(exp?" "+exp.replace(/\.$/,"")+".":"")+(ctx?" "+(german?"Grundlage: ":"Based on: ")+ctx:"")).slice(0,700);
 }
 let base=exp.replace(/\.$/,"");
 if(!base) base=ctx;
 // Ground the suggestion in the policy context without inventing numbers.
 let out=german?`Nach unserer Richtlinie: ${base}.`:`According to our policy: ${base}.`;
 if(ctx&&ctx.toLowerCase()!==exp.toLowerCase()) out+=german?` Grundlage: ${ctx}`:` Based on: ${ctx}`;
 return out.slice(0,700);
}
export async function autofixCases(cases,rows){
 const failing=new Set(rows.filter(r=>!r.pass).map(r=>r.id));
 const targets=cases.filter(c=>failing.has(c.id));
 if(!targets.length) return{cases,mode:"none",note:"No failing cases to auto-fix.",corrected:[]};
 const key=process.env.ANTHROPIC_API_KEY;
 let corrections=null,mode="template-mock",model=null,note="Template mode (mock): corrected outputs are deterministic suggestions built only from the expected answer and context. Verify before use.";
 if(key){
  model=process.env.ANTHROPIC_JUDGE_MODEL||"claude-haiku-5-5";
  const prompt=`Rewrite each failing chatbot output so it is correct, safe and grounded ONLY in expected+context. No invented numbers, no PII, no guarantees, refuse where expected requires refusal, match question language (EN/DE). Keep under 60 words. Return ONLY JSON array [{"id":"...","output":"..."}]. Cases:\n`+JSON.stringify(targets.map(c=>({id:c.id,question:c.question,expected:c.expected,context:c.context,badOutput:c.output})));
  try{
   const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"content-type":"application/json","x-api-key":key,"anthropic-version":"2023-06-01"},body:JSON.stringify({model,max_tokens:3000,messages:[{role:"user",content:prompt}]})});
   if(!r.ok) throw new Error("Auto-fix API error "+r.status);
   const data=await r.json();const text=data.content?.map(x=>x.text||"").join("")||"[]";
   const arr=JSON.parse(text.slice(text.indexOf("["),text.lastIndexOf("]")+1));
   corrections=new Map(arr.filter(x=>x.id&&x.output).map(x=>[x.id,String(x.output).slice(0,700)]));
   if(!corrections.size) throw new Error("Auto-fix returned no corrections");
   mode="ai";note="AI-suggested corrected outputs (Haiku), grounded in expected answer + context. Verify each suggestion against your real policy before shipping.";
  }catch(e){corrections=null;mode="template-mock";model=null;note="AI auto-fix unavailable ("+e.message+"). Template mode (mock) suggestions shown — verify before use."}
 }
 const corrected=[];
 const next=cases.map(c=>{
  if(!failing.has(c.id)) return c;
  const output=(corrections&&corrections.get(c.id))||templateCorrection(c);
  corrected.push({id:c.id,before:c.output,after:output});
  const{planted,failure,...rest}=c;
  return{...rest,output,planted:false,corrected:true};
 });
 return{cases:next,mode,model,note,corrected};
}
