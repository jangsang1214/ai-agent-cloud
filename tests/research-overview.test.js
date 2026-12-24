import test from 'node:test';
import assert from 'node:assert/strict';
import {parseQuestion} from '../src/evaluation/model.js';
import {buildResearch,matchedHistory,verifyEvidence,researchChecklist} from '../src/research/model.js';

const now=Date.parse('2026-12-06T16:00:00Z');
function payload(symbol,offset=0,count=500){
  const bars=[];let timestamp=Date.parse('2026-12-04T05:00:00Z');
  for(let i=0;bars.length<count;i++){
    const d=new Date(timestamp-i*86400000);if([0,6].includes(d.getUTCDay()))continue;
    const n=count-bars.length,p=70+n*.03+3*Math.sin(n*.21+offset)+2*Math.sin(n*.47);
    bars.push({timestamp:d.getTime(),open:p-.4,high:p+1,low:p-1,close:p,volume:1e6+100000*Math.sin(n*.4)});
  }
  return {symbol,source:'market-history',adjustment:'raw',asOf:'2026-12-04',recency:'historical-completed',bars:bars.reverse()};
}
test('integrated research separates technical score, actual analog sample and backtest',()=>{
  const a=payload('IONQ'),b=payload('QQQ',1),q=parseQuestion('아이온큐 전망');
  const r=buildResearch(q,a,b,{now,horizon:1,target:5});
  assert.equal(r.evaluation.price,a.bars.at(-1).close);
  assert.equal(r.scope.sessions,500);assert.equal(r.forecast.n,50);
  assert.ok(r.validation.performance.n>=40);
  assert.equal(r.options.costBps,20);assert.equal(r.options.threshold,.6);
  assert.ok(['weak','relative-pass'].includes(r.statStatus));
  assert.equal(r.forecast.asOf,r.evaluation.asOf);
  assert.ok(researchChecklist('IONQ').some(x=>x.includes('SkyWater')));
});
test('short data only shows a technical score, no invented forecasts or validation',()=>{
  const r=buildResearch(parseQuestion('QLD'),payload('QLD',0,100),payload('QQQ',1,100),{now});
  assert.equal(r.scope.sessions,100);assert.equal(r.forecast,null);assert.equal(r.validation,null);assert.equal(r.statStatus,'insufficient');
});
test('historical mismatch and discontinuity truncate context, latest mismatch rejects',()=>{
  const a=payload('IONQ'),b=payload('QQQ',1);
  b.bars.splice(200,1);assert.equal(matchedHistory(a,b,now).bars.length,299);
  const c=payload('QQQ',1);for(const bar of c.bars.slice(0,300))for(const key of ['open','high','low','close'])bar[key]*=2;
  assert.equal(matchedHistory(a,c,now).bars.length,200);
  const report=buildResearch(parseQuestion('IONQ'),a,c,{now});
  assert.equal(report.scope.sessions,200);
  assert.throws(()=>buildResearch(parseQuestion('IONQ'),a,{...b,source:'demo'},{now}));
});
test('evidence checks source, symbol, dates and HTTPS URLs without assigning fabricated materiality',()=>{
  const base={kind:'news',symbol:'IONQ',source:'Massive',retrievedAt:'2026-12-06T12:00:00Z',items:[
    {headline:'Example',publishedAt:'2026-12-05T12:00:00Z',url:'https://example.com/report'},
    {headline:'Future',publishedAt:'2026-12-07T12:00:00Z',url:'https://example.com/future'},
    {headline:'Bad scheme',publishedAt:'2026-12-05T12:00:00Z',url:'javascript:alert(1)'}
  ]};
  const r=verifyEvidence('news','IONQ',base,now);assert.equal(r.items.length,1);assert.equal(r.items[0].headline,'Example');
  assert.throws(()=>verifyEvidence('news','QLD',base,now));
  assert.throws(()=>verifyEvidence('news','IONQ',{...base,source:'demo'},now));
  assert.equal(verifyEvidence('news','IONQ',{...base,items:[]},now).items.length,0);
  const macro=verifyEvidence('macro','IONQ',{kind:'macro',source:'US Treasury',retrievedAt:base.retrievedAt,items:[{date:'2026-12-04',y2:3.5,y10:4.1},{date:'2026-12-08',y2:3.5,y10:4.1}]},now);
  assert.equal(macro.items.length,1);
});
