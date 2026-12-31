import test from 'node:test';
import assert from 'node:assert/strict';
import { MODEL,FEATURES,parseSymbols,collectSeries,mergeSeries,trainDayModel,rankDayCandidates } from '../src/daytrade/model.js';
const now=Date.parse('2026-12-06T16:00Z');
const asOf='2026-12-04';
function payload(symbol,k=0){
 const bars=[];for(let i=0;bars.length<100;i++){
  const d=new Date(Date.parse(asOf+'T05:00:00Z')-i*86400000);if([0,6].includes(d.getUTCDay()))continue;
  const price=80+Math.sin(i*.31+k)*4-i*.08;
  const timestamp=Date.parse(d.toISOString().slice(0,10)+(d.getUTCMonth()>=2&&d.getUTCMonth()<=9?'T04:00:00Z':'T05:00:00Z'));
  bars.push({timestamp,sessionDate:d.toISOString().slice(0,10),open:price-.5,high:price+1,low:price-1,close:price,volume:1e6});
 }
 return {symbol,source:'market-history',adjustment:'raw',recency:'historical-completed',asOf,bars:bars.reverse()};
}
test('collection learns only past completed aligned sessions and next open-close less cost',()=>{
 const q={symbol:'IONQ',benchmark:'QQQ',name:'IONQ',intent:'entry'},a=payload('IONQ'),b=payload('QQQ',1);
 const s=collectSeries(q,a,b,now);assert.equal(s.bars,100);assert.equal(s.samples.length,79);assert.equal(s.samples[0].x.length,FEATURES.length);
 const last=s.samples.at(-1),future=a.bars.at(-1);assert.equal(last.targetDate,asOf);assert.ok(Math.abs(last.gain-((future.close/future.open-1)*100-.2))<1e-9);
 assert.throws(()=>collectSeries(q,a,{...b,source:'demo'},now));
 assert.throws(()=>collectSeries(q,{...a,recency:'intraday'},b,now));
 const bad={...s,samples:[...s.samples,{...last,date:'2026-12-07',targetDate:'2026-12-08'}]};
 assert.equal(mergeSeries([], [bad]).length,0);
});
test('bounded chosen list and archive merges same observations, segregates price provenance',()=>{
 assert.deepEqual(parseSymbols('ionq, IONQ QLD'),['IONQ','QLD']);assert.throws(()=>parseSymbols('A,B,C,D,E,F,G,H,I'));assert.throws(()=>parseSymbols('<script>'));
 const a=payload('IONQ'),b=payload('QQQ',1),s=collectSeries({symbol:'IONQ',benchmark:'QQQ',name:'IONQ',intent:'entry'},a,b,now);
 assert.equal(mergeSeries([s],[s])[0].samples.length,79);
 assert.equal(mergeSeries([s],[{...s,source:'massive'}]).length,2);
});
function fixture(symbol,k=0){
 const days=Array.from({length:90},(_,i)=>new Date(Date.parse('2026-08-01')+i*86400000).toISOString().slice(0,10));
 const samples=days.slice(0,-1).map((date,i)=>{const y=Number((i+k)%2===0);return {date,targetDate:days[i+1],x:[y?3:-3,0,0,2,0,.5,0,0,0],y,gain:y?1:-1};});
 return {model:MODEL,symbol,name:symbol,source:'market-history',adjustment:'raw',asOf:days.at(-1),bars:100,samples,latest:{date:days.at(-1),x:[3,0,0,2,0,.5,0,0,0],technical:85,atr:3,vol:2,rs:5,dollars:1e8,price:70}};
}
test('pooled learning uses chronological holdout, validates baseline, costs and gate',()=>{
 const data=['AAPL','MSFT','NVDA','AMD'].map(fixture),context={source:'market-history',adjustment:'raw',asOf:data[0].asOf};
 const m=trainDayModel(data,context);assert.equal(m.state,'passed');assert.ok(m.testDays>=20);assert.ok(m.brier<m.baseBrier);assert.ok(m.meanNet>0);assert.ok(m.accuracy>m.baseAccuracy);assert.ok(m.predict(data[0].latest.x)>.6);
 assert.ok(rankDayCandidates(data,m).every(x=>x.qualified));
 const weak=rankDayCandidates(data,{...m,state:'weak'});assert.ok(weak.every(x=>!x.qualified));
 assert.equal(trainDayModel(data.slice(0,2),context).state,'insufficient');
 assert.equal(trainDayModel(data,{...context,source:'massive'}).state,'insufficient');
 const noisy=data.map(s=>({...s,samples:s.samples.map(r=>({...r,x:Array(FEATURES.length).fill(0)}))}));
 assert.equal(trainDayModel(noisy,context).state,'weak');
});
