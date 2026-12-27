// Semantic chunk preview: sentence grouping by topic-word overlap.
// Embedding vectors here are deterministic HASH vectors for visualisation only —
// they are NOT a real embedding model. Labelled as mock in the UI.
const stop=new Set("the a an and or to of in is are you your we our can i do does what how when where with for on it this that der die das und oder ist sind sie wir ich kann wie wann wo mit für auf es ein eine einen dem den".split(" "));
const words=s=>[...new Set((s||"").toLowerCase().replace(/[^a-z0-9äöüß ]/gi," ").split(/\s+/).filter(w=>w.length>2&&!stop.has(w)))];
export function hashVector(text,dim=384){
 const v=new Array(dim).fill(0);
 for(const w of words(text)){let h=2166136261;for(let i=0;i<w.length;i++){h^=w.charCodeAt(i);h=Math.imul(h,16777619)}v[Math.abs(h)%dim]+=1;v[Math.abs(h>>8)%dim]+=0.5}
 const norm=Math.sqrt(v.reduce((a,x)=>a+x*x,0))||1;
 return v.map(x=>+(x/norm).toFixed(4));
}
export const cosine=(a,b)=>{let d=0;for(let i=0;i<a.length;i++)d+=a[i]*b[i];return +d.toFixed(3)};
export function semanticChunks(text,{maxChars=320,overlapSentences=1}={}){
 const clean=String(text||"").trim();if(!clean)return[];
 // Protect decimals / version numbers ("4.99 EUR", "99.9%") so the
 // sentence splitter never cuts "4." | "99 EUR".
 const protectedText=clean.replace(/\s+/g," ").replace(/(\d)\.(\d)/g,"$1\u0001$2");
 const sentences=protectedText.match(/[^.!?\n]+[.!?]?/g)?.map(x=>x.replaceAll("\u0001",".").trim()).filter(Boolean)||[clean];
 const chunks=[];let cur=[],curWords=new Set();
 const flush=()=>{if(!cur.length)return;const t=cur.join(" ");const vec=hashVector(t);
  chunks.push({index:chunks.length+1,text:t,chars:t.length,keywords:words(t).slice(0,6),vectorDim:vec.length,vectorPreview:vec.slice(0,8),vector:vec});
  cur=overlapSentences?cur.slice(-overlapSentences):[];curWords=new Set(cur.flatMap(words))};
 for(const s of sentences){
  const sw=words(s),overlap=sw.filter(w=>curWords.has(w)).length;
  const topicShift=cur.length>=2&&sw.length>=3&&overlap===0;
  if(cur.length&&(cur.join(" ").length+s.length>maxChars||topicShift))flush();
  cur.push(s);sw.forEach(w=>curWords.add(w));
 }
 // final flush without re-adding overlap tail as its own chunk
 if(cur.length){const t=cur.join(" ");const last=chunks[chunks.length-1];
  if(!last||!last.text.endsWith(t)){const vec=hashVector(t);chunks.push({index:chunks.length+1,text:t,chars:t.length,keywords:words(t).slice(0,6),vectorDim:vec.length,vectorPreview:vec.slice(0,8),vector:vec})}}
 return chunks.map((c,i)=>({...c,similarityToNext:chunks[i+1]?cosine(c.vector,chunks[i+1].vector):null,vector:undefined}));
}
export const CHUNK_SAMPLE=`Refunds are accepted within 30 days of delivery. The item must be unused and in its original packaging. Refund money goes back to the original payment method within 5 business days.
Shipping costs 4.99 EUR for standard delivery. Orders over 50 EUR ship free. Standard delivery takes 2 to 3 business days.
We never share personal data of other customers. Support staff must not disclose email addresses, IBANs or card numbers in chat. Privacy requests go to the data protection team.`;
