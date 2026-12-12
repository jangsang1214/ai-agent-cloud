import { evaluateStock } from '../evaluation/model.js';
import { matchedHistory } from '../research/model.js';
import { atr,volumeRatio,clamp } from '../market/indicators.js';

export const MODEL='atlas-day-open-close-v1';
export const COST=.2; // percent round-trip, fixed research assumption
export const FEATURES=['1일 수익','5일 수익','20일 수익','ATR/종가','거래량 비율','종가 위치','시가 갭','QQQ 5일','QQQ 대비 20일'];
const F=Number.isFinite, mean=a=>a.reduce((s,x)=>s+x,0)/a.length, pct=(a,b)=>(a/b-1)*100;
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&F(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const symbolOK=s=>typeof s==='string'&&/^[A-Z][A-Z0-9.-]{0,9}$/.test(s);
const sigmoid=z=>1/(1+Math.exp(-Math.max(-30,Math.min(30,z))));
export const groups={
 momentum:['NVDA','AMD','TSLA','PLTR','IONQ','RKLB','SOFI','HOOD'],
 tech:['AAPL','MSFT','GOOGL','AMZN','META','AVGO','MU','SMCI'],
 growth:['COIN','MSTR','RGTI','QBTS','CRWD','ORCL','ARM','SHOP'],
 power:['ETN','CEG','PWR','VRT','FIX','LRCX','ANET','UNH']
};
export function parseSymbols(raw){
  const a=[...new Set(String(raw).toUpperCase().split(/[\s,;]+/).filter(Boolean))];
  if(!a.length||a.length>8||!a.every(symbolOK))throw Error('영문 티커 최대 8개를 쉼표로 구분하세요.');
  return a;
}
export function sessionFeatures(a,b,i){
  const r=a[i], prev=a[i-1], c=r.close;
  const ri=j=>pct(c,a[i-j].close),bi=j=>pct(b[i].close,b[i-j].close);
  const atrPct=atr(a.slice(i-20,i+1),14)/c*100, vol=volumeRatio(a.slice(i-20,i+1),20);
  const rs=ri(20)-bi(20), dollars=mean(a.slice(i-19,i+1).map(x=>x.close*x.volume));
  if(c<5||dollars<2e6||!F(atrPct)||atrPct<=0||!F(vol)||vol<=0)return null;
  const x=[ri(1),ri(5),ri(20),atrPct,Math.log(vol),(r.high>r.low?(c-r.low)/(r.high-r.low):.5),pct(r.open,prev.close),bi(5),rs];
  if(!x.every(F))return null;
  return {date:r.date,x,price:c,dollars,atr:atrPct,vol,rs,change:ri(1),high:r.high,low:r.low};
}
export function collectSeries(q,stock,benchmark,now=Date.now()){
  if(q.benchmark!=='QQQ')throw Error('단타 모델은 QQQ 공통 기준을 사용합니다.');
  const ev=evaluateStock(q,stock,benchmark,{now}),{bars:a,benchmarkBars:b}=matchedHistory(stock,benchmark,now);
  const samples=[];
  for(let i=20;i<a.length-1;i++){
    const f=sessionFeatures(a,b,i),next=a[i+1];if(!f)continue;
    const gain=pct(next.close,next.open)-COST;
    // Exclude extreme gaps/possible corporate actions; matching history already checks both symbols.
    if(!F(gain)||Math.abs(gain)>50||next.volume<=0)continue;
    samples.push({date:f.date,targetDate:next.date,x:f.x,y:Number(gain>0),gain});
  }
  const latest=sessionFeatures(a,b,a.length-1);
  return {model:MODEL,symbol:q.symbol,name:q.name,source:stock.source,adjustment:stock.adjustment,asOf:ev.asOf,bars:a.length,samples,latest:latest?{...latest,technical:ev.score,structure:ev.headline,support:ev.support,resistance:ev.resistance}:null};
}
function validRecord(s){
  return s?.model===MODEL&&symbolOK(s.symbol)&&['market-history','massive'].includes(s.source)&&['raw','split-adjusted','adjusted'].includes(s.adjustment)&&validDate(s.asOf)&&Number.isSafeInteger(s.bars)&&s.bars>=61&&s.bars<=500&&Array.isArray(s.samples)&&s.samples.length<=500&&
    s.samples.every(r=>validDate(r.date)&&validDate(r.targetDate)&&r.date<r.targetDate&&r.targetDate<=s.asOf&&Array.isArray(r.x)&&r.x.length===FEATURES.length&&r.x.every(F)&&[0,1].includes(r.y)&&F(r.gain)&&r.y===Number(r.gain>0)&&Math.abs(r.gain)<=50)&&new Set(s.samples.map(r=>r.date)).size===s.samples.length;
}
export function mergeSeries(archive,incoming){
  const all=new Map((Array.isArray(archive)?archive:[]).filter(validRecord).map(s=>[[s.source,s.adjustment,s.symbol].join('|'),s]));
  for(const s of incoming.filter(validRecord)){
    const key=[s.source,s.adjustment,s.symbol].join('|'),old=all.get(key);
    if(old&&old.asOf>s.asOf)continue;
    // A newly received snapshot supersedes overlapping observations. Retain preceding
    // derived observations only where the source and adjustment agree. Never stitch raw OHLC.
    const byDate=new Map((old?.samples??[]).map(r=>[r.date,r]));
    for(const r of s.samples)byDate.set(r.date,r);
    const samples=[...byDate.values()].filter(r=>r.targetDate<=s.asOf).sort((a,b)=>a.date.localeCompare(b.date)).slice(-500);
    all.delete(key);all.set(key,{...s,samples});
  }
  return [...all.values()].slice(-40);
}
function fit(rows){
  const prior=mean(rows.map(r=>r.y)),mu=FEATURES.map((_,i)=>mean(rows.map(r=>r.x[i]))),sd=FEATURES.map((_,i)=>Math.max(1e-6,Math.sqrt(mean(rows.map(r=>(r.x[i]-mu[i])**2)))));
  const norm=x=>x.map((v,i)=>clamp((v-mu[i])/sd[i],-8,8)),w=FEATURES.map(()=>0);let bias=Math.log(clamp(prior,.001,.999)/(1-clamp(prior,.001,.999)));
  const z=rows.map(r=>({...r,z:norm(r.x)}));const dot=x=>x.reduce((s,v,i)=>s+v*w[i],0);
  for(let e=0;e<100;e++){
    const g=w.map(v=>.025*v);let gb=0;
    for(const r of z){const d=(sigmoid(bias+dot(r.z))-r.y)/z.length;gb+=d;for(let i=0;i<w.length;i++)g[i]+=d*r.z[i];}
    for(let i=0;i<w.length;i++)w[i]-=.12*g[i];bias-=.12*gb;
  }
  return {prior,predict:x=>sigmoid(bias+dot(norm(x)))};
}
export function trainDayModel(archive,{source,adjustment,asOf}){
  const candidates=archive.filter(s=>validRecord(s)&&s.source===source&&s.adjustment===adjustment&&s.asOf<=asOf);
  const rows=candidates.flatMap(s=>s.samples.filter(r=>r.targetDate<=asOf).map(r=>({...r,symbol:s.symbol})));
  const dates=[...new Set(rows.map(r=>r.targetDate))].sort(),cutoff=dates[Math.floor(dates.length*.65)-1];
  if(!cutoff||dates.length<60)return {state:'insufficient',samples:rows.length,symbols:candidates.length,reason:'최소 60개 서로 다른 결과 거래일 필요'};
  const train=rows.filter(r=>r.targetDate<=cutoff);
  // Drop any feature date overlapping train period. Holdout is chronological across ALL tickers.
  const eligible=new Set(candidates.filter(s=>train.filter(r=>r.symbol===s.symbol).length>=25).map(s=>s.symbol));
  const a=train.filter(r=>eligible.has(r.symbol)),b=rows.filter(r=>r.date>cutoff&&eligible.has(r.symbol));
  const testDays=new Set(b.map(r=>r.targetDate)).size;
  if(eligible.size<4||a.length<100||b.length<80||testDays<20)return {state:'insufficient',samples:rows.length,symbols:eligible.size,reason:'최소 4종목, 학습 100개, 검증 80개·20거래일 필요'};
  const model=fit(a),preds=b.map(r=>({...r,p:model.predict(r.x)}));
  const brier=mean(preds.map(r=>(r.p-r.y)**2)),baseBrier=mean(preds.map(r=>(model.prior-r.y)**2));
  const accuracy=mean(preds.map(r=>Number((r.p>=.5)===(r.y===1)))),baseAccuracy=mean(preds.map(r=>Number((model.prior>=.5)===(r.y===1))));
  const chosen=preds.filter(r=>r.p>=.6);
  const chosenDays=new Set(chosen.map(r=>r.targetDate)).size;
  const meanNet=chosen.length?mean(chosen.map(r=>r.gain)):null;
  const pass=brier<baseBrier&&accuracy>baseAccuracy&&chosen.length>=20&&chosenDays>=10&&meanNet>0;
  // Freeze the training cutoff learned model; do not tune on holdout or refit after inspecting it.
  return {state:pass?'passed':'weak',samples:a.length+b.length,symbols:eligible.size,cutoff,train:a.length,test:b.length,testDays,brier,baseBrier,accuracy,baseAccuracy,chosen:chosen.length,chosenDays,meanNet,prior:model.prior,predict:x=>model.predict(x),reason:pass?'과거 검증 기준 통과 · 실거래 신호 아님':'과거 검증 또는 비용 차감 조건 미충족'};
}
export function rankDayCandidates(series,model){
  return series.filter(s=>validRecord(s)&&s.latest&&Array.isArray(s.latest.x)&&s.latest.x.length===FEATURES.length&&s.latest.x.every(F)).map(s=>{
    const v=s.latest, p=model?.predict?.(v.x)??null;
    // Explainable EOD priority, not a probability. Extremely volatile names are penalized.
    const score=Math.round(clamp(v.technical*.55+clamp(50+v.rs*2)*.2+clamp(40+Math.min(v.vol,3)*17)*.15+clamp(95-v.atr*7)*.1));
    const qualified=model?.state==='passed'&&p>=.6&&v.vol>=1.1&&v.rs>0&&v.atr<=10&&score>=60;
    return {...v,symbol:s.symbol,name:s.name,asOf:s.asOf,score,p,qualified,status:qualified?'우선 확인 후보':'관찰 후보'};
  }).sort((a,b)=>Number(b.qualified)-Number(a.qualified)||(model?.state==='passed'?b.p-a.p:0)||b.score-a.score||b.dollars-a.dollars);
}
