import{NextResponse}from"next/server";import{evaluateCases}from"../../../lib/run";
export const maxDuration=120;
let day="",count=0;
export async function POST(req){
 try{
  const today=new Date().toISOString().slice(0,10);if(day!==today){day=today;count=0}
  const cap=+(process.env.DAILY_EVAL_CAP||40);
  if(count>=cap)return NextResponse.json({error:"Daily evaluation cap reached. Try again tomorrow."},{status:429});
  const body=await req.json();const cases=(body.cases||[]).slice(0,50);
  if(!cases.length)return NextResponse.json({error:"Add at least one test case."},{status:400});
  for(const c of cases)if((!c.question&&!(Array.isArray(c.turns)&&c.turns.length))||!c.output)return NextResponse.json({error:"Every case needs a question and model output."},{status:400});
  count++;
  return NextResponse.json(await evaluateCases(cases,body.version||"v1"));
 }catch(e){return NextResponse.json({error:"Evaluation failed. Check your cases and try again."},{status:500})}
}
