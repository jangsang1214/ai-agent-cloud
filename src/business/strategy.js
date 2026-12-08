// Multi-year subscription economics and evidence-driven decision support.
// Inputs are hypothetical unless independently observed. All values KRW.
import {sanitize,baseline,validate,scenario,meanDiff,wilson} from './model.js';
export const growthDefaults=Object.freeze({market:3000000,reachGrowth:20,fixedGrowth:5,discount:10,benefitCost:0,spillPersistence:6,cashBudget:100000000,correlation:0.45});
const num=(v,d,lo=0,hi=1e12)=>v===''||v==null||!Number.isFinite(Number(v))?d:Math.min(hi,Math.max(lo,Number(v)));
export function cleanGrowth(v={}){
 return Object.fromEntries(Object.entries(growthDefaults).map(([k,d])=>[k,num(v[k],d,k==='reachGrowth'?-100:0,k==='correlation'?1:k==='spillPersistence'?36:k==='discount'?100:k==='reachGrowth'||k==='fixedGrowth'?300:1e12)]));
}
export function forecast(inputs={},growthInput={},months=36){
 const x=sanitize(inputs),g=cleanGrowth(growthInput),h=Math.max(1,Math.min(36,Math.trunc(Number(months)||36)));
 let free=0,paid=0,reachTotal=0,balance=-x.setup,minimum=balance,npv=balance,payback=null;
 const cohorts=[],rows=[];const monthlyDiscount=Math.pow(1+g.discount/100,1/12)-1;
 for(let m=1;m<=h;m++){
  const year=Math.floor((m-1)/12);
  const reach=Math.min(Math.max(0,g.market-reachTotal),x.reach*Math.pow(1+g.reachGrowth/100,year)/12);
  reachTotal+=reach;
  const eligiblePaid=reach*x.existing/100, newFree=(reach-eligiblePaid)*x.conversion/100,newPaid=eligiblePaid*x.paidConversion/100;
  // A cohort's non-active existing users may experience spillover for a bounded period only.
  for(const c of cohorts)c.active*=1-x.churn/100;
  cohorts.push({month:m,eligiblePaid,active:newPaid});
  free=free*(1-x.churn/100)+newFree;paid=paid*(1-x.churn/100)+newPaid;
  const spillEligible=cohorts.filter(c=>m-c.month<g.spillPersistence).reduce((s,c)=>s+Math.max(0,c.eligiblePaid-c.active),0);
  const active=free+paid,gross=active*x.price,retained=gross*(1-x.deduction/100);
  const displaced=paid*x.cookieLoss,spill=spillEligible*x.spillover,benefits=active*g.benefitCost;
  const variable=active*x.variable,cac=(newFree+newPaid)*x.cac,fixed=x.fixed*Math.pow(1+g.fixedGrowth/100,year);
  const contribution=retained-displaced-spill-benefits-variable;
  const operating=contribution-cac-fixed;
  balance+=operating;minimum=Math.min(minimum,balance);npv+=operating/Math.pow(1+monthlyDiscount,m);
  if(payback===null&&balance>=0)payback=m;
  rows.push({month:m,reach,reachTotal,newFree,newPaid,active,free,paid,gross,retained,displaced,spill,benefits,variable,cac,fixed,contribution,operating,balance,npv});
 }
 const sum=(arr,key)=>arr.reduce((s,r)=>s+r[key],0), yearRows=[];
 for(let i=0;i<h;i+=12){
  const y=rows.slice(i,i+12);
  yearRows.push({year:i/12+1,gross:sum(y,'gross'),operating:sum(y,'operating'),profit:sum(y,'operating')-(i===0?x.setup:0),loss:sum(y,'displaced')+sum(y,'spill'),active:y.at(-1).active,newSubscribers:sum(y,'newFree')+sum(y,'newPaid'),reach:sum(y,'reach'),balance:y.at(-1).balance});
 }
 const gross=sum(rows,'gross'),loss=sum(rows,'displaced')+sum(rows,'spill'),newSubscribers=sum(rows,'newFree')+sum(rows,'newPaid');
 const oldShare=newSubscribers?sum(rows,'newPaid')/newSubscribers:0;
 const activeUnit=x.price*(1-x.deduction/100)-x.variable-g.benefitCost-oldShare*x.cookieLoss;
 const simpleLtv=x.churn>0?activeUnit/(x.churn/100):null;
 return {x,g,rows,years:yearRows,total:{gross,loss,profits:balance,npv,peakFunding:Math.max(0,-minimum),fundingGap:Math.max(0,-minimum-g.cashBudget),payback,reach:reachTotal,newSubscribers,active:rows.at(-1).active,activeUnit,simpleLtv,ltvCac:simpleLtv!==null&&x.cac>0?simpleLtv/x.cac:null,operating:sum(rows,'operating'),benefits:sum(rows,'benefits')},h};
}
export function requiredConversion(inputs={},growth={},horizon=12){
 const x=sanitize(inputs);const f=v=>forecast({...x,conversion:v},growth,horizon).total.profits;
 if(f(0)>=0)return 0;if(f(100)<0)return null;
 let low=0,high=100;for(let i=0;i<35;i++){const mid=(low+high)/2;if(f(mid)>=0)high=mid;else low=mid;}return high;
}
export function maxDisplacement(inputs={},growth={},horizon=12){
 const x=sanitize(inputs);if(forecast({...x,cookieLoss:0},growth,horizon).total.profits<0)return null;
 const base=forecast({...x,cookieLoss:0},growth,horizon),paidMonths=base.rows.reduce((s,r)=>s+r.paid,0);
 return paidMonths>0?base.total.profits/paidMonths:null;
}
export function stress(inputs={},growth={}){
 const x=sanitize(inputs),g=cleanGrowth(growth);
 return [-1,0,1].map(d=>({label:['보수적','기준','낙관적'][d+1],...forecast(scenario(x,d),g).total}));
}
export function priceGrid(inputs={},growth={}){
 const x=sanitize(inputs);
 return [...new Set([4900,9900,14900,19900,29900,x.price].filter(p=>p>0))].sort((a,b)=>a-b).map(price=>{
  const factor=x.price>0?Math.pow(price/x.price,-x.elasticity):1;
  const r=forecast({...x,price,conversion:x.conversion*factor,paidConversion:x.paidConversion*factor},growth);
  return {price,...r.total,year1:r.years[0].profit};
 });
}
export function riskSimulation(inputs={},growth={},count=1000,seed=20261208){
 const x=sanitize(inputs),g=cleanGrowth(growth),f=x.uncertainty/100,n=Math.max(1,Math.min(3000,Math.trunc(count)||1000));
 let s=seed>>>0;const rand=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
 const tri=()=>rand()+rand()-1,values=[],funding=[];
 const positive=['reach','conversion','paidConversion'],negative=['churn','deduction','variable','cac','fixed','setup','cookieLoss','spillover'];
 for(let i=0;i<n;i++){
  const shock=tri(),d={...x};
  for(const k of [...positive,...negative]){
   const sign=positive.includes(k)?1:-1;
   d[k]*=1+f*(g.correlation*shock*sign+(1-g.correlation)*tri());
  }
  const r=forecast(d,g).total;values.push(r.profits);funding.push(r.peakFunding);
 }
 values.sort((a,b)=>a-b);funding.sort((a,b)=>a-b);const q=(a,p)=>a[Math.floor((a.length-1)*p)];
 return {n,p10:q(values,.1),median:q(values,.5),p90:q(values,.9),downside:values.filter(v=>v<0).length/n,funding90:q(funding,.9)};
}
export function sensitivity36(inputs={},growth={}){
 const x=sanitize(inputs),g=cleanGrowth(growth),base=forecast(x,g).total.profits;
 return [...Object.keys(x).filter(k=>!['uncertainty','elasticity'].includes(k)),...['market','reachGrowth','benefitCost','spillPersistence']].map(k=>{
  const isGrowth=Object.hasOwn(g,k),value=isGrowth?g[k]:x[k],step=Math.max(Math.abs(value)*.2,k==='benefitCost'?500:0);
  const run=v=>isGrowth?forecast(x,{...g,[k]:v}).total.profits:forecast({...x,[k]:v},g).total.profits;
  const a=run(value-step)-base,b=run(value+step)-base;return{key:k,low:a,high:b,impact:Math.abs(a-b)};
 }).sort((a,b)=>b.impact-a.impact);
}
// Two-arm planning, normal approximation, two-sided 5% and 80% power by default.
export function sampleSize(p0,p1,alphaZ=1.959964,powerZ=.841621){
 const a=Number(p0)/100,b=Number(p1)/100;
 if(!Number.isFinite(a)||!Number.isFinite(b)||a<=0||b<=0||a>=1||b>=1||a===b)return null;
 const p=(a+b)/2;return Math.ceil((alphaZ*Math.sqrt(2*p*(1-p))+powerZ*Math.sqrt(a*(1-a)+b*(1-b)))**2/(b-a)**2);
}
export function meanSampleSize(sd,effect,alphaZ=1.959964,powerZ=.841621){
 if(!Number.isFinite(Number(sd))||!Number.isFinite(Number(effect))||Number(sd)<=0||Number(effect)<=0)return null;
 return Math.ceil(2*(alphaZ+powerZ)**2*(Number(sd)/Number(effect))**2);
}
export const hypothesisMeta=[
 ['H1','실제 결제','수요','실제 결제율의 95% 하한이 사전 기준 이상인지'],
 ['H2','가격 선택','가격','가격 C가 B 대비 배정 고객당 순기여이익을 개선하는지'],
 ['H3','기존 결제 보호','잠식','기존 결제 기여이익 변화의 하한이 허용 손실 이상인지'],
 ['H4','갱신 지속','유지','갱신율의 하한이 사전 기준 이상인지'],
 ['H5','고객 성과','가치','동일 사전·사후 측정에서 비교군 대비 개선되는지'],
 ['H6','증분 기여이익','경제성','기존 상품 대비 배정 고객당 순기여이익 하한이 양수인지'],
 ['H7','해외 확장','성장','국가별 고객·권리·현지 비용을 별도로 검증했는지']
];
export const thresholdsDefault={demand:3,retention:60,cookieFloor:-200,minSample:200};
export function cleanThresholds(t={}){
 return {demand:num(t.demand,3,0,100),retention:num(t.retention,60,0,100),cookieFloor:num(t.cookieFloor,-200,-1e9,1e9),minSample:Math.max(2,Math.ceil(num(t.minSample,200,2,100000000)))};
}
// Preregistration snapshot is an integrity reminder, not a tamper-proof audit.
export function checkEvidence(e={},thresholds={},plan={}){
 const t=cleanThresholds(thresholds),raw=validate(e,t);
 const planned=!!plan.preregistered&&!!String(plan.outcome||'').trim()&&!!String(plan.window||'').trim()&&!!String(plan.date||'').trim();
 const same=planned&&JSON.stringify(cleanThresholds(plan.thresholds))===JSON.stringify(t);
 return raw.map(g=>({...g,status:!same&&g.status!=='미검증'?'탐색적 결과':g.status,preregistered:same}));
}
export function decide(p,derived={}){
 const r=derived.forecast||forecast(p.x,p.growth),gates=derived.gates||checkEvidence(p.evidence,p.thresholds,p.plan),risk=derived.risk||riskSimulation(p.x,p.growth,300);
 const critical=['H1','H3','H4','H6'],fails=gates.filter(g=>critical.includes(g.id)&&g.status==='기준 미달');
 const missing=gates.filter(g=>critical.includes(g.id)&&g.status!=='기준 충족');
 const rights=p.readiness?.rights==='confirmed',costs=p.readiness?.costs==='confirmed',safety=p.readiness?.safety==='confirmed';
 if(fails.length)return{level:'stop',title:'현재 형태로 확대 금지',reason:fails.map(g=>g.title).join(' · ')+' 기준 미달',next:'상품·가격·혜택을 수정하고 새로운 사전등록 실험을 진행하세요.'};
 if(r.total.activeUnit<=0||r.total.profits<0)return{level:'repair',title:'수익 구조부터 수정',reason:r.total.activeUnit<=0?'구독자 한 명을 확보해도 월 기여이익이 부족합니다.':'현재 가정에서 36개월 누적 증분 손익이 음수입니다.',next:'전환율, 혜택 원가, 기존 매출 감소를 조정하고 손익분기선을 확인하세요.'};
 if(r.total.fundingGap>0)return{level:'repair',title:'초기 자금 리스크 보완',reason:'최대 누적 현금 부족액이 설정 예산을 넘어섭니다.',next:'파일럿 규모를 축소하거나 단계별 투자·중단 기준을 설계하세요.'};
 if(missing.length||!rights||!costs||!safety)return{level:'pilot',title:'확대보다 검증형 파일럿',reason:'핵심 실측 '+(critical.length-missing.length)+'/'+critical.length+' 충족 · 운영·권리 확인 '+[rights,costs,safety].filter(Boolean).length+'/3',next:'실제 결제와 기존 결제 보호, 갱신, 순기여이익을 동시에 검증하세요.'};
 if(risk.downside>.25)return{level:'pilot',title:'하방 위험 보완 후 확대 검토',reason:'가정 분포에서 손실 비중이 25%를 넘습니다.',next:'가정 범위를 좁히고 다음 파일럿에서 재검증하세요.'};
 return{level:'review',title:'단계적 확대 심사 가능',reason:'설정된 핵심 검증·권리·비용·안전 기준을 충족했습니다.',next:'외부 재현·장기 성과·계약 검토 후 권한 있는 책임자가 최종 승인하세요.'};
}
export function redTeamReview(p,r=forecast(p.x,p.growth),gates=checkEvidence(p.evidence,p.thresholds,p.plan)){
 const has=id=>gates.find(g=>g.id===id)?.status==='기준 충족';
 const req=requiredConversion(p.x,p.growth),max=maxDisplacement(p.x,p.growth);
 return [
  {role:'CEO',question:'왜 지금 이 사업인가?',status:has('H1')?'실측 기준 충족':'수요 미검증',action:'고객 행동 실험과 경쟁 대안 대비 추가 가치를 확인.'},
  {role:'CFO',question:'기존 수익을 지키고 돈을 버는가?',status:r.total.profits>=0?'가정상 흑자':'가정상 적자',action:'첫해 무료 고객 전환율 손익분기 '+(req===null?'달성 불가':req.toFixed(2)+'%')+' · 기존 결제자 월 손실 한도 '+(max===null?'산정 불가':Math.round(max).toLocaleString()+'원')+'. 실제 기존 이익 감소 확인.'},
  {role:'소비자',question:'매달 결제할 가치가 있는가?',status:has('H4')&&has('H5')?'실측 기준 충족':'유지·효과 미검증',action:'첫 결제와 2회 이상 갱신, 실제 성과·불편·환불 사유 측정.'},
  {role:'투자자',question:'현금 소진과 시장 상한은?',status:r.total.fundingGap>0?'예산 부족':'설정 예산 내',action:'36개월 최대 필요 자금·NPV·시장 포화와 하방 시나리오 검토.'},
  {role:'경쟁사',question:'기능 복제가 어려운가?',status:(p.competitors||[]).length?'경쟁 정보 등록':'경쟁 정보 부족',action:'가격·유통·권리·전환비용·독점적 자산을 비교하고 사실과 추론 분리.'},
  {role:'운영·권리',question:'실제로 출시할 권리와 안전장치가 있는가?',status:p.readiness?.rights==='confirmed'&&p.readiness?.safety==='confirmed'?'사용자 확인':'별도 검토 필요',action:'콘텐츠 권리, 정산, 미성년자 동의·개인정보, 고객보호를 권한 있는 담당자에게 확인.'}
 ];
}
export function researchBrief(p){
 return `[ATLAS 사업 리서치 요청] 프로젝트: ${p.name}\n아이디어: ${p.idea||'미입력'}\n대상: ${p.customer||'미입력'} / 지역: ${p.region||'미입력'}\n1. 공식 보고서/공공통계에서 시장의 모수·기간·단위·범위 확인. MAU를 연간 순고객으로 환산하지 말 것.\n2. 직접/간접 경쟁사 공식 페이지를 비교하고 확인된 기능·가격과 추론을 분리.\n3. 수요·전환·잠식·유지·비용·권리의 미검증 가설별 반증 가능한 실험 제안.\n4. 출처별 JSON 객체 {name,url,note,metric,value,unit,period,scope,kind} 배열을 반환. kind는 context/estimate/candidate/measurement 중 하나. 검색하지 못한 값은 공란. 원문 링크·날짜·한계 필수.\n5. 실제 요금/가입/실험 데이터가 없으면 미검증으로 명시. 사업의 비공개 내용을 외부에 공개하지 말 것.`;
}
export function cleanSource(s={}){
 const str=(v,n=2000)=>String(v??'').slice(0,n);
 let url='';try{const u=new URL(s.url);if(['http:','https:'].includes(u.protocol))url=u.href;}catch{}
 return {name:str(s.name,200),url,note:str(s.note),metric:str(s.metric,100),value:str(s.value,100),unit:str(s.unit,60),period:str(s.period,100),scope:str(s.scope,500),kind:['context','estimate','candidate','measurement'].includes(s.kind)?s.kind:'candidate',checked:str(s.checked,40)};
}
// Sizing funnel: denominators are manually supplied, never derived from MAU.
export const marketDefaults={population:'',segment:30,fit:50,channel:40,firstYear:33.3};
export function cleanMarket(input={}){
 return {population:input.population===''||input.population==null?'':num(input.population,0),...Object.fromEntries(Object.entries(marketDefaults).filter(([k])=>k!=='population').map(([k,v])=>[k,num(input[k],v,0,100)]))};
}
export function marketFunnel(input={}){
 const m=cleanMarket(input);if(m.population==='')return null;
 const target=m.population*m.segment/100,sam=target*m.fit/100,accessible=sam*m.channel/100,year1=accessible*m.firstYear/100;
 return {population:m.population,target,sam,accessible,year1};
}
export const defaultTiers=[
 {name:'Basic',price:9900,share:60,churn:12,benefit:500,loss:1000},
 {name:'Plus',price:19900,share:30,churn:10,benefit:1500,loss:2500},
 {name:'Premium',price:29900,share:10,churn:8,benefit:4000,loss:5000}
];
export function cleanTiers(input=[]){
 return (Array.isArray(input)&&input.length===3?input:defaultTiers).map((t,i)=>{
  const d=defaultTiers[i];return {name:String(t?.name||d.name).slice(0,60),price:num(t?.price,d.price),share:num(t?.share,d.share,0,100),churn:num(t?.churn,d.churn,0,100),benefit:num(t?.benefit,d.benefit),loss:num(t?.loss,d.loss)};
 });
}
/** Mutually exclusive allocation of new converters to three plans; no double count.
 * Base conversion is fixed (not a demand response to the tier mix); shared costs once.
 */
export function tierForecast(inputs={},growth={},tierInput=[]){
 const x=sanitize(inputs),g=cleanGrowth(growth),tiers=cleanTiers(tierInput),share=tiers.reduce((s,t)=>s+t.share,0);
 if(Math.abs(share-100)>.00001)return{valid:false,share};
 const allocation=tiers.map(t=>({ ...t,free:0,paid:0,gross:0,lossTotal:0,benefitTotal:0,join:0,contribution:0 }));
 const reachRows=forecast(x,g).rows,paidCohorts=[];let running=-x.setup,peak=x.setup,net=0,payback=null;
 const rows=[];
 for(const m of reachRows){
  const year=Math.floor((m.month-1)/12);
  for(const cohort of paidCohorts)cohort.active=cohort.active.map((v,j)=>v*(1-tiers[j].churn/100));
  paidCohorts.push({month:m.month,eligible:m.reach*x.existing/100,active:tiers.map(t=>m.newPaid*t.share/100)});
  let gross=0,retained=0,loss=0,benefit=0,variable=0,active=0;
  for(const t of allocation){
   const newFree=m.newFree*t.share/100,newPaid=m.newPaid*t.share/100;
   t.free=t.free*(1-t.churn/100)+newFree;t.paid=t.paid*(1-t.churn/100)+newPaid;t.join+=newFree+newPaid;
   const a=t.free+t.paid,v=a*x.variable,b=a*t.benefit,l=t.paid*t.loss,gr=a*t.price,ret=gr*(1-x.deduction/100);
   t.gross+=gr;t.lossTotal+=l;t.benefitTotal+=b;t.contribution+=ret-v-b-l;
   gross+=gr;retained+=ret;loss+=l;benefit+=b;variable+=v;active+=a;
  }
  const spill=paidCohorts.filter(c=>m.month-c.month<g.spillPersistence).reduce((s,c)=>s+Math.max(0,c.eligible-c.active.reduce((a,b)=>a+b,0)),0)*x.spillover;
  const cac=(m.newFree+m.newPaid)*x.cac,fixed=x.fixed*Math.pow(1+g.fixedGrowth/100,year);
  const op=retained-loss-benefit-variable-spill-cac-fixed;net+=op;running+=op;peak=Math.max(peak,-running);if(payback===null&&running>=0)payback=m.month;
  rows.push({month:m.month,gross,active,loss,spill,benefit,operating:op,balance:running});
 }
 return {valid:true,share,tiers:allocation.map(t=>({...t,active:t.free+t.paid})),rows,total:{profit:running,year1:rows[11].balance,gross:rows.reduce((s,r)=>s+r.gross,0),loss:rows.reduce((s,r)=>s+r.loss+r.spill,0),newSubscribers:allocation.reduce((s,t)=>s+t.join,0),active:rows.at(-1).active,peakFunding:peak,payback}};
}
