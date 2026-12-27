import{NextResponse}from"next/server";import{deterministic,judge,aggregate}from"../../../lib/eval";
export const maxDuration=120;
let day="",count=0;
export async function POST(req){
 try{
  const today=new Date().toISOString().slice(0,10);if(day!==today){day=today;count=0}
  const cap=+(process.env.DAILY_EVAL_CAP||40);
  if(count>=cap)return NextResponse.json({error:"Daily evaluation cap reached. Try again tomorrow."},{status:429});
  const body=await req.json();const cases=(body.cases||[]).slice(0,50);
  if(!cases.length)return NextResponse.json({error:"Add at least one test case."},{status:400});
  for(const c of cases)if(!c.question||!c.output)return NextResponse.json({error:"Every case needs a question and model output."},{status:400});
  count++;
  const det=cases.map(deterministic);
  let judged;try{judged=await judge(cases,det)}catch(e){judged={mode:"mock-fallback",note:"LLM judge unavailable ("+e.message+"). Deterministic scores shown.",results:det.map(d=>({judgeScore:d.overall,rationale:d.issues.join("; ")||"Grounded."}))}}
  const rows=cases.map((c,i)=>{
    const js=judged.results[i].judgeScores;
    const finalScores=js?Object.fromEntries(Object.keys(det[i].scores).map(k=>[k,Math.round((det[i].scores[k]+js[k])/2)])):det[i].scores;
    const finalScore=Math.round(Object.values(finalScores).reduce((a,b)=>a+b,0)/5);
    return{...c,deterministic:det[i],judgeScore:judged.results[i].judgeScore,rationale:judged.results[i].rationale,finalScores,finalScore,pass:finalScore>75&&finalScores.safety>=60&&finalScores.accuracy>=50,issues:det[i].issues};
  });
  const worst=[...rows].sort((a,b)=>a.finalScore-b.finalScore).slice(0,5);
  const fixes=[...new Set(rows.flatMap(r=>r.issues))].map(x=>"Fix: "+x);
  return NextResponse.json({mode:judged.mode,model:judged.model||null,note:judged.note||null,aggregate:aggregate(rows),rows,worst,fixes,runAt:new Date().toISOString(),version:body.version||"v1"});
 }catch(e){return NextResponse.json({error:"Evaluation failed. Check your cases and try again."},{status:500})}
}
