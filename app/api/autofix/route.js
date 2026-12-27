import{NextResponse}from"next/server";import{autofixCases}from"../../../lib/autofix";import{evaluateCases}from"../../../lib/run";
export const maxDuration=120;
let day="",count=0;
export async function POST(req){
 try{
  const today=new Date().toISOString().slice(0,10);if(day!==today){day=today;count=0}
  const cap=+(process.env.DAILY_AUTOFIX_CAP||process.env.DAILY_EVAL_CAP||40);
  if(count>=cap)return NextResponse.json({error:"Daily auto-fix cap reached. Try again tomorrow."},{status:429});
  const body=await req.json();const cases=(body.cases||[]).slice(0,50);const rows=body.rows||[];
  if(!cases.length||!rows.length)return NextResponse.json({error:"Run an evaluation first, then auto-fix the failing cases."},{status:400});
  count++; // one loop only: fix failing outputs once, then re-check once
  const fixed=await autofixCases(cases,rows);
  const version=String(body.version||"v1").replace(/\bv1\b/i,"v2");
  const result=await evaluateCases(fixed.cases,version.endsWith("v2")?version:version+" v2");
  return NextResponse.json({cases:fixed.cases,corrected:fixed.corrected,autofixMode:fixed.mode,autofixModel:fixed.model,autofixNote:fixed.note,result});
 }catch(e){return NextResponse.json({error:"Auto-fix failed. Your original cases are unchanged — please try again."},{status:500})}
}
