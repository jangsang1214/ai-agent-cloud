import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareReplay,simulateDaySelection,replayRank,REPLAY_RULE} from '../src/daytrade/simulation.js';
const NOW=Date.parse('2026-12-07T11:00:00Z'),asOf='2026-12-04';
const dates=[];for(let i=0;dates.length<100;i++){const t=Date.parse(asOf+'T00:00:00Z')-i*86400000,d=new Date(t);if(![0,6].includes(d.getUTCDay()))dates.push(d.toISOString().slice(0,10));}dates.reverse();
function payload(symbol,trend,phase=0){
 const bars=dates.map((date,i)=>{
  // Realistic test fixtures only, deliberately not presented as market data.
  const close=60+i*trend+Math.sin(i*.3+phase),open=close-(i%4===0?-.4:.4),volume=1e6+(i%3===0?1e6:0);
  return {timestamp:Date.parse(date+'T12:00:00Z'),sessionDate:date,open,close,high:Math.max(open,close)+.3,low:Math.min(open,close)-.3,volume};
 });
 return {symbol,source:'market-history',adjustment:'raw',recency:'historical-completed',asOf,bars};
}
const q=s=>({symbol:s,name:s,benchmark:'QQQ',intent:'intraday'});
test('replay uses verified daily history; target session and prior signal stay separate',()=>{
 const stock=payload('IONQ',.4),bench=payload('QQQ',.08),series=prepareReplay(q('IONQ'),stock,bench,NOW);
 assert.equal(series.frames.length,80);
 assert.equal(series.frames.at(-1).next,null);
 const oldest=series.frames.find(f=>f.rank&&f.next);
 assert.ok(oldest.next.date>oldest.date);
 const idx=stock.bars.findIndex(b=>b.sessionDate===oldest.next.date);
 const change=structuredClone(stock);change.bars[idx].close+=.1;
 const newSeries=prepareReplay(q('IONQ'),change,bench,NOW);
 assert.deepEqual(oldest.rank,newSeries.frames.find(f=>f.date===oldest.date).rank);
 assert.notEqual(oldest.next.close,newSeries.frames.find(f=>f.date===oldest.date).next.close);
 assert.throws(()=>prepareReplay(q('IONQ'),{...stock,source:'demo'},bench,NOW));
});
test('only one eligible stock per date, costs and same-date benchmark correctly accounted for',()=>{
 const bench=payload('QQQ',.08),symbols=['IONQ','NVDA','PLTR','AMD'];
 const input=symbols.map((s,i)=>prepareReplay(q(s),payload(s,.4+i*.1,i),bench,NOW));
 const r=simulateDaySelection(input);
 assert.ok(r.group.trades>0);
 assert.equal(new Set(r.group.transactions.map(t=>t.date)).size,r.group.trades);
 assert.equal(r.received,4);assert.equal(r.flags[0].pass,true);
 assert.ok(r.group.transactions.every(t=>t.signalDate<t.date&&t.date<=asOf));
 assert.ok(Math.abs(r.group.pnlUsd-r.group.transactions.reduce((n,t)=>n+t.exit-t.entry-t.entry*.002,0))<1e-9);
 assert.ok(Math.abs(r.group.stress[0].meanPct-r.group.meanPct+.3)<1e-9);
 assert.ok(Math.abs(r.group.stress[1].meanPct-r.group.meanPct+.8)<1e-9);
 assert.equal(r.flags.at(-1).pass,false);
 assert.equal(simulateDaySelection(input.slice(0,3),{requested:4}).flags[0].pass,false);
 assert.throws(()=>simulateDaySelection([{...input[0],source:'demo'},input[1]]));
});
test('latest observation fallback must not be treated as a trade; absent signals are cash',()=>{
 const rank=replayRank({x:[0,-1,0,2,0,.5,0,0,0],price:20,rs:-5,vol:.9,atr:2,high:21,low:19});
 assert.equal(rank.eligible,false);assert.ok(rank.reasons.length>=3);
 const r=simulateDaySelection([{symbol:'S',name:'S',source:'market-history',adjustment:'raw',asOf,frames:[{date:'2026-12-03',rank,next:{date:asOf,open:20,close:22,benchmarkOpen:500,benchmarkClose:501}},{date:asOf,rank,next:null}]}]);
 assert.equal(r.candidate.symbol,'S');assert.equal(r.candidate.rank.eligible,false);
 assert.equal(r.group.trades,0);assert.equal(r.group.meanPct,null);assert.equal(r.basicPass,false);
});
