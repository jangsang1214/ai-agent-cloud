// ATLAS Business Intelligence — deterministic, KRW, no external dependencies.
export const baseline = Object.freeze({
 reach:1000000, existing:15, conversion:2, paidConversion:4, churn:12, price:9900,
 deduction:35, variable:1500, cac:3000, fixed:10000000, setup:50000000,
 cookieLoss:2500, spillover:100, elasticity:1.1, uncertainty:30
});
const rates = new Set(['existing','conversion','paidConversion','churn','deduction']);
export function sanitize(input={}) {
 return Object.fromEntries(Object.entries(baseline).map(([k,v])=>{
   const n = input[k] === '' || input[k] == null ? v : Number(input[k]);
   return [k,Number.isFinite(n)?Math.max(0,Math.min(rates.has(k)?100:k==='uncertainty'?90:k==='elasticity'?5:1e12,n)):v];
 }));
}
export function simulate(input={}) {
 const x=sanitize(input), monthlyReach=x.reach/12, oldReach=monthlyReach*x.existing/100;
 const newFree=(monthlyReach-oldReach)*x.conversion/100, newPaid=oldReach*x.paidConversion/100;
 let free=0,paid=0,exposedOld=0,cumulative=-x.setup;
 const monthly=[];
 const unit=x.price*(1-x.deduction/100)-x.variable;
 for(let m=1;m<=12;m++){
   free=free*(1-x.churn/100)+newFree;
   paid=paid*(1-x.churn/100)+newPaid;
   exposedOld+=oldReach;
   const active=free+paid, gross=active*x.price, retained=gross*(1-x.deduction/100);
   const loss=paid*x.cookieLoss+Math.max(0,exposedOld-paid)*x.spillover;
   const costs=active*x.variable+(newFree+newPaid)*x.cac+x.fixed;
   const net=retained-loss-costs;
   cumulative+=net;
   monthly.push({month:m,free,paid,active,gross,retained,loss,costs,net,cumulative});
 }
 const sum=k=>monthly.reduce((s,m)=>s+m[k],0);
 const total={gross:sum('gross'),retained:sum('retained'),loss:sum('loss'),costs:sum('costs'),profit:cumulative,
 newSubscribers:(newFree+newPaid)*12,active:monthly[11].active,freeNew:newFree*12,paidNew:newPaid*12};
 const paidWeight=newFree+newPaid?newPaid/(newFree+newPaid):0;
 const marginal=unit-paidWeight*x.cookieLoss-x.churn/100*x.cac;
 // Month 12 exposed-payer spillover held fixed; steady state with replacement acquisition.
 const steadyUnit=marginal+paidWeight*x.spillover;
 const breakeven=steadyUnit>0?(x.fixed+x.reach*x.existing/100*x.spillover)/steadyUnit:null;
 return {x,monthly,total,unit,marginal,breakeven,payback:monthly.find(m=>m.cumulative>=0)?.month??null};
}
const improve = ['reach','conversion','paidConversion'];
const worsen = ['churn','deduction','variable','cac','fixed','setup','cookieLoss','spillover'];
export function scenario(input={},direction=0){
 const x=sanitize(input), f=x.uncertainty/100;
 return sanitize({...x,...Object.fromEntries([...improve,...worsen].map(k=>[k,x[k]*(1+direction*f*(improve.includes(k)?1:-1))]))});
}
export function sensitivity(input={}){
 const x=sanitize(input), base=simulate(x).total.profit;
 return [...improve,...worsen,'price','existing'].map(k=>{
   const step=x[k]*.2;
   const low=simulate({...x,[k]:x[k]-step}).total.profit;
   const high=simulate({...x,[k]:x[k]+step}).total.profit;
   return {key:k,low:low-base,high:high-base,impact:Math.abs(high-low)};
 }).sort((a,b)=>b.impact-a.impact);
}
export function priceTest(input={}){
 const x=sanitize(input), candidates=[4900,9900,14900,19900,29900,x.price];
 return [...new Set(candidates)].sort((a,b)=>a-b).map(price=>{
   const factor=price>0 && x.price>0 ? (price/x.price)**(-x.elasticity):1;
   return {price,...simulate({...x,price,conversion:x.conversion*factor,paidConversion:x.paidConversion*factor}).total};
 });
}
export function uncertainty(input={},count=600,seed=42){
 const x=sanitize(input), f=x.uncertainty/100;
 let state=seed>>>0;
 const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const samples=[];
 for(let i=0;i<count;i++){
   const draw={...x};
   for(const k of [...improve,...worsen,'existing'])draw[k]*=1+(random()+random()-1)*f;
   samples.push(simulate(draw).total.profit);
 }
 samples.sort((a,b)=>a-b);
 const q=p=>samples[Math.floor((samples.length-1)*p)];
 return {p10:q(.1),median:q(.5),p90:q(.9),positive:samples.filter(n=>n>0).length/count,samples:count};
}
export const emptyArm=()=>({n:'',paid:'',renewEligible:'',renewed:'',cookieMean:'',cookieSd:'',netMean:'',netSd:'',learningMean:'',learningSd:''});
const numeric=v=>v!==''&&v!==null&&v!==undefined&&Number.isFinite(Number(v));
function count(v){return numeric(v)&&Number.isInteger(Number(v))&&Number(v)>=0;}
export function wilson(success,n){
 if(!count(success)||!count(n)||Number(n)===0||Number(success)>Number(n))return null;
 const p=Number(success)/Number(n),z=1.959964,d=1+z*z/n,center=(p+z*z/(2*n))/d;
 const half=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;
 return {p,low:Math.max(0,center-half),high:Math.min(1,center+half)};
}
export function meanDiff(a,b,key){
 if(![a.n,b.n,a[key+'Mean'],b[key+'Mean'],a[key+'Sd'],b[key+'Sd']].every(numeric)||!count(a.n)||!count(b.n)||a.n<2||b.n<2||a[key+'Sd']<0||b[key+'Sd']<0)return null;
 const delta=Number(b[key+'Mean'])-Number(a[key+'Mean']);
 const half=1.959964*Math.sqrt(a[key+'Sd']**2/a.n+b[key+'Sd']**2/b.n);
 return {delta,low:delta-half,high:delta+half};
}
export function validate(evidence={}, thresholds={}){
 const {a=emptyArm(),b=emptyArm(),c=emptyArm()}=evidence;
 const t={demand:3,retention:60,cookieFloor:-200,minSample:200,...thresholds};
 const min=Number(t.minSample);
 const eligible=evidence.randomized===true&&String(evidence.source||'').trim().length>0&&count(a.n)&&count(b.n)&&Number(a.n)>=min&&Number(b.n)>=min;
 const rate=wilson(b.paid,b.n), renewal=Number(b.renewEligible)<=Number(b.paid)?wilson(b.renewed,b.renewEligible):null;
 const cookie=meanDiff(a,b,'cookie'),net=meanDiff(a,b,'net'),learning=meanDiff(a,b,'learning');
 function gate(id,title,metric,ready,pass,fail){
   return {id,title,metric,status:!eligible||!ready?'미검증':pass?'기준 충족':fail?'기준 미달':'판단 보류'};
 }
 const ca=meanDiff(b,c,'net');
 const priceReady=eligible&&count(c.n)&&Number(c.n)>=min&&Number(evidence.priceB)>0&&Number(evidence.priceC)>0&&Number(evidence.priceB)!==Number(evidence.priceC);
 return [
   gate('H1','실제 결제 수요',rate,!!rate,rate?.low>=t.demand/100,rate?.high<t.demand/100),
   gate('H2','가격 비교 · C vs B',ca,priceReady&&!!ca,ca?.low>0,ca?.high<0),
   gate('H3','쿠키 잠식 방어 · B vs A',cookie,!!cookie,cookie?.low>=t.cookieFloor,cookie?.high<t.cookieFloor),
   gate('H4','다음 달 유지율',renewal,!!renewal&&Number(b.renewEligible)>=30,renewal?.low>=t.retention/100,renewal?.high<t.retention/100),
   gate('H5','학습 성과 · B vs A',learning,!!learning,learning?.low>0,learning?.high<=0),
   gate('H6','순기여이익 · B vs A',net,!!net,net?.low>0,net?.high<=0),
   {id:'H7',title:'해외 한국어 학습 수요',status:'미검증',metric:null}
 ];
}
