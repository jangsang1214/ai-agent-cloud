
import test from 'node:test';
import assert from 'node:assert/strict';
import {researchPlan,makeTracked,verifyTracked,validPlan} from '../src/evaluation/decision.js';
const base={question:{symbol:'TEST',intent:'entry'},status:'positive',zoneDirection:'bull',zone:[94,95,96],breakout:{direction:'bull',retest:true},price:98,support:92,resistance:105,metrics:{atrPct:2},asOf:'2026-12-04',source:'market-history',adjustment:'raw'};
const now=Date.parse('2026-12-07T15:00:00Z');
const p=makeTracked(base,now);
const candle=(date,extra={})=>({date,open:98,high:100,low:96,close:98,...extra});
const history=(...rows)=>({...base,candles:[candle('2026-12-04'),candle('2026-12-07'),...rows]});
test('only validated bullish daily research with at least 2R, no intraday or holding plan',()=>{
 assert.ok(validPlan(p));assert.ok(p.rr>=2);assert.equal(p.entry,95);
 for(const r of [{...base,status:'watch'},{...base,zoneDirection:'bear'},{...base,resistance:96},{...base,question:{...base.question,intent:'intraday'}},{...base,question:{...base.question,intent:'holding'}},{...base,zone:[94,NaN,96]}])assert.equal(researchPlan(r),null);
});
test('tracking excludes signal day, detects ambiguous bars and source mismatch',()=>{
 assert.equal(verifyTracked(p,history()).state,'waiting');
 assert.equal(verifyTracked(p,history(candle('2026-12-08',{low:94,high:106}))).state,'ambiguous');
 assert.equal(verifyTracked(p,history(candle('2026-12-08',{open:94,low:93,high:106}))).state,'target');
 assert.equal(verifyTracked(p,history(candle('2026-12-08',{open:90,low:89}))).state,'ambiguous');
 assert.equal(verifyTracked(p,{...history(),source:'massive'}).state,'unresolved');
});
test('five completed sessions expire untouched; a later stop is detected',()=>{
 const days=['2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-14'];
 assert.equal(verifyTracked(p,history(...days.map(d=>candle(d)))).state,'not-triggered');
 assert.equal(verifyTracked(p,history(candle(days[0],{low:94}),candle(days[1],{low:90}))).state,'stopped');
});
