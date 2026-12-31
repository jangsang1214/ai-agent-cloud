import test from 'node:test';
import assert from 'node:assert/strict';
import { analystTeam,journalRecord,journalSettle,journalSummary,parseComparison,portfolioSnapshot,exportReport } from '../src/research/studio.js';
import { MODEL } from '../src/quant/engine.js';

const asOf='2026-12-04',base=100;
const r={evaluation:{question:{symbol:'IONQ',benchmark:'QQQ'},source:'market-history',adjustment:'raw',asOf,score:64,status:'watch',headline:'혼조',price:base,change:-6,support:90,resistance:110,metrics:{relativeStrength20:2,volumeRatio20:1.4,atrPct:5}},forecast:{model:MODEL,asOf,base,horizon:1,target:5,n:50,pUp:.55,pTouch:.25,p10:-8,p90:10,mean:.7,median:.5,independentBaseline:.52},scope:{sessions:500},validation:{performance:{brier:.26,baselineBrier:.25}},statStatus:'weak'};
const row=(date,price)=>({timestamp:Date.parse(date+'T05:00:00Z'),sessionDate:date,open:price,close:price,low:price-1,high:price+2,volume:1e6});
const payload={symbol:'IONQ',source:'market-history',adjustment:'raw',recency:'historical-completed',asOf:'2026-12-07',bars:[row(asOf,100),row('2026-12-07',104)]};
const now=Date.parse('2026-12-08T12:00:00Z');
test('six analyst modules expose missing facts and failed statistical gate without generating a score',()=>{
  const t=analystTeam(r,[]);assert.equal(t.roles.length,6);assert.equal(t.gaps.length,4);
  assert.equal(t.roles[3].tone,'warn');assert.match(t.roles[5].next,/SkyWater/);assert.match(t.roles[4].body,/5% 이상/);
  const e=[{kind:'fundamentals',label:'재무',state:'received',data:{items:[{metric:'revenue',value:150,priorYearValue:100,end:'2026-09-30',priorYearEnd:'2025-09-30',start:'2026-07-01'}]}}];
  assert.match(analystTeam(r,e).roles[1].body,/50\.0%.*인수 기여 미분리/);
  assert.match(exportReport(r,e),/인수 기여 미분리/);
});
test('journal stores once and settles actual next-session results, including weekend pre-open',()=>{
  const before=Date.parse('2026-12-06T12:00:00Z'),j=journalRecord([],r,before);
  assert.equal(j.length,1);assert.equal(journalRecord(j,r,before+200).length,1);
  assert.equal(journalRecord([], {...r,forecast:null}).length,0);
  const v=journalSettle(j,payload,now)[0];assert.ok(Math.abs(v.actual-4)<1e-8);assert.equal(v.actualTouch,true);assert.equal(v.prospective,true);
  const late=journalRecord([],r,Date.parse('2026-12-07T15:00:00Z'));
  assert.equal(journalSettle(late,payload,now)[0].prospective,false);
  assert.equal(journalSettle(j,{...payload,source:'massive'},now)[0].actual,undefined);
  const changed={...payload,bars:[row(asOf,200),row('2026-12-07',104)]};
  assert.equal(journalSettle(j,changed,now)[0].actual,undefined);
  const jump={...payload,bars:[row(asOf,100),row('2026-12-07',50)]};
  assert.equal(journalSettle(j,jump,now)[0].actual,undefined);
  const duplicate={...v,target:10,key:'different'};
  assert.equal(journalSummary([v,duplicate],1).n,1);
  assert.equal(journalSummary([ {...v,prospective:false}],1),null);
});
test('shared benchmark and portfolio snapshot reject ambiguous/partial coverage',()=>{
  const q=parseComparison('아이온큐, QLD, IONQ','SPY');assert.deepEqual(q.map(x=>[x.symbol,x.benchmark]),[['IONQ','SPY'],['QLD','SPY']]);
  assert.throws(()=>parseComparison('IONQ, QLD','IWM'));
  const p=[{symbol:'IONQ',shares:70,avg:29.91}],quotes=[{symbol:'IONQ',price:30,source:'market-history',adjustment:'raw',asOf}];
  const s=portfolioSnapshot(p,quotes,900);assert.equal(s.total,3000);assert.ok(Math.abs(s.pl-6.3)<1e-8);assert.equal(s.stress10,-210);
  assert.equal(portfolioSnapshot([...p,{symbol:'QLD',shares:1,avg:90}],quotes,0),null);
  assert.equal(portfolioSnapshot(p,quotes,-1),null);
});
