import test from 'node:test';
import assert from 'node:assert/strict';
import { dailySeries,dataset,forecast,walkForward,recordForecast,settleJournal,marketRegime,rankCandidates,portfolioRisk,catalystScan,optionsIntelligence,orderFlow,sentimentReview,calibrationReference,MODEL } from '../src/quant/engine.js';

const date0=Date.UTC(2021,0,1,15);
function fixture(count=420){
  const bars=[];let current=100,i=0;
  for(let day=0;bars.length<count;day++){
    const timestamp=date0+day*86400000;
    if([0,6].includes(new Date(timestamp).getUTCDay()))continue;
    const open=current*(1+Math.sin(i*.59)*.002);
    current=open*(1+Math.sin(i*.7)*.025+Math.cos(i*.17)*.009+.001);
    bars.push({timestamp,open,high:Math.max(open,current)*1.005,low:Math.min(open,current)*.995,close:current,volume:1000000+i*100});
    i++;
  }return bars;
}
const raw=fixture(),rows=dailySeries(raw);
const demo=(symbol='IONQ',bars=raw)=>dataset({symbol,source:'unit test fixture (synthetic)',kind:'demo',currency:'USD',adjustment:'split-adjusted',authorizedForAnalysis:true,benchmarkSymbol:'QQQ',bars,benchmarkBars:raw});
test('daily data excludes unfinished/future bars and rejects duplicate dates and invalid OHLC',()=>{
  const t=Date.parse('2026-12-07T15:00:00-05:00'), b={...raw[0],timestamp:t};
  assert.equal(dailySeries([b],t).length,0);
  assert.equal(dailySeries([b],t+90*60000).length,1);
  assert.throws(()=>dailySeries([raw[0],raw[0]]),/중복/);
  assert.throws(()=>dailySeries([{...raw[0],high:1}]),/OHLCV/);
  assert.throws(()=>dataset({symbol:'IONQ',bars:raw}),/확인/);
});
test('forecast returns bounded empirical probability and ordered quantiles; insufficient data stays null',()=>{
  const f=forecast(rows,rows,{horizon:5,target:5});
  assert.ok(f&&f.n>=25&&f.n<=50);
  assert.ok(f.pUp>0&&f.pUp<1&&f.pTouch>0&&f.pTouch<1);
  assert.ok(f.p10<=f.median&&f.median<=f.p90);
  assert.equal(f.relative,0);
  assert.equal(forecast(rows.slice(0,80)),null);
  assert.equal(forecast(rows.slice(0,110),[],{horizon:10}),null);
});
test('walk-forward predictions are identical to prefix-only forecasts (no future data leakage)',()=>{
  const b=walkForward(rows,rows,{horizon:5,target:4,threshold:.55,costBps:20});
  assert.ok(b.performance.n>10);
  // Compare each sampled evaluated prediction via re-run on date cutoff.
  const first=Math.floor(rows.length*.6);
  const f=forecast(rows.slice(0,first+1),rows.slice(0,first+1),{horizon:5,target:4});
  const a=walkForward(rows.slice(0,first+6),rows.slice(0,first+6),{horizon:5,target:4});
  assert.ok(a.performance.n>0);assert.ok(f);
  // Exact per-date predictions are available in the diagnostic record.
  for(const record of b.records.slice(0,5)){
    const prefix=forecast(rows.slice(0,record.i+1),rows.slice(0,record.i+1),{horizon:5,target:4});
    assert.equal(record.pUp,prefix.pUp);assert.equal(record.expected,prefix.mean);
  }
});
test('backtest enters next session, prevents overlapping positions, and subtracts costs',()=>{
  const low=walkForward(rows,[],{horizon:1,target:5,threshold:.5,costBps:0});
  const high=walkForward(rows,[],{horizon:1,target:5,threshold:.5,costBps:50});
  assert.ok(low.trades.length>0);
  const by=new Map(rows.map((b,i)=>[b.date,i]));
  for(let i=0;i<low.trades.length;i++){
    const t=low.trades[i];assert.equal(by.get(t.entry),by.get(t.signal)+1);
    if(i)assert.ok(t.entry>low.trades[i-1].exit);
  }
  assert.ok(high.trades.every(t=>t.entry===t.exit));
  const shares=low.trades.find(t=>high.trades.some(q=>q.signal===t.signal));
  assert.ok(shares);assert.ok(high.trades.find(t=>t.signal===shares.signal).net<shares.net);
  assert.ok(low.maxDrawdown<=0&&low.performance.brier>=0&&low.performance.brier<=1);
});
test('regime is based on completed trend, scanner gates liquidity, portfolio uses aligned dates',()=>{
  const steady=rows.map((b,i)=>({...b,close:50+i*.1}));
  assert.equal(marketRegime(steady).trend,'bull');
  const d=demo(), rank=rankCandidates([d,demo('LOW',raw.map(b=>({...b,volume:1})))]);
  assert.equal(rank.length,1);assert.equal(rank[0].symbol,'IONQ');
  const risk=portfolioRisk([{symbol:'IONQ',shares:70,bars:rows},{symbol:'QLD',shares:50,bars:rows}],1000);
  assert.ok(risk&&risk.sessions===60&&risk.maxDrawdown<=0);
  assert.ok(Math.abs(risk.cashWeight+risk.concentration.reduce((s,x)=>s+x.weight,0)-1)<1e-9);
  assert.equal(portfolioRisk([{symbol:'IONQ',shares:70,bars:rows},{symbol:'QLD',shares:50,bars:rows.slice(0,-1)}],0),null);
});
test('journal deduplicates, excludes demo logs, and never counts historical replay as prospective',()=>{
  const f=forecast(rows.slice(0,-1)); const e={...f,symbol:'IONQ',source:'fixture',kind:'historical',adjustment:'split-adjusted',expected:f.mean};
  assert.throws(()=>recordForecast([],{...e,kind:'demo'}),/실제/);
  const j=recordForecast([],e);assert.equal(recordForecast(j,e).length,1);
  const out=settleJournal(j,{symbol:'IONQ',source:e.source,adjustment:e.adjustment,kind:'historical',bars:rows});
  assert.ok(Number.isFinite(out[0].actual));assert.equal(out[0].prospective,false);
  assert.equal(settleJournal(j,{symbol:'IONQ',source:'other',adjustment:e.adjustment,kind:'historical',bars:rows})[0].actual,undefined);
});
test('options, order flow, and sentiment require source and real inputs; no invented dealer gamma or trade side',()=>{
  const now=Date.parse('2026-12-05T00:00:00Z'),common={symbol:'IONQ',asOf:'2026-12-04T20:00:00Z',url:'https://example.com/data',authorizedForAnalysis:true};
  const o=optionsIntelligence({...common,underlyingPrice:30,chain:[{type:'call',expiry:'2026-12-11',strike:30,volume:10,openInterest:20,iv:.5,gamma:.02,multiplier:100},{type:'put',expiry:'2026-12-11',strike:30,volume:5,openInterest:10,iv:.7,gamma:.03,multiplier:100}]},now);
  assert.equal(o.putCallVolume,.5);assert.ok(Math.abs(o.weightedIV-56.6666666667)<1e-6);assert.equal(o.gamma,null);assert.ok(o.grossGammaPer1pct>0);
  assert.equal(optionsIntelligence({...common,chain:[]},now),null);
  const data={...common,start:'2026-12-04T19:00:00Z',venue:'test',sideMethod:'feed-aggressor',trades:[{timestamp:Date.parse('2026-12-04T19:30:00Z'),price:30,size:100,side:'buy'},{timestamp:Date.parse('2026-12-04T19:35:00Z'),price:31,size:50,side:'sell'}]};
  assert.equal(orderFlow(data,now).imbalance,1/3);
  assert.equal(orderFlow({...data,sideMethod:'unknown'},now).imbalance,null);
  assert.equal(sentimentReview({...common,shortInterestPct:12},now).newsSentiment,null);
  assert.equal(sentimentReview({...common,authorizedForAnalysis:false},now),null);
});
test('catalyst scan deduplicates validated recent material events and rejects future or unsafe URLs',()=>{
  const now=Date.parse('2026-12-05T00:00:00Z'),e={symbol:'IONQ',kind:'major-contract-ma',id:'1',url:'https://example.com',headline:'test',material:true,publishedAt:'2026-12-04T19:00:00Z'};
  assert.deepEqual(catalystScan([e,e,{...e,id:2,material:false},{...e,id:3,publishedAt:'2027-01-01'},{...e,id:4,url:'javascript:alert(1)'}],now),[e]);
});

test('calibration refuses sparse bins and uses past resolved outcomes only',()=>{const records=Array.from({length:20},(_,i)=>({pUp:.72,actual:i<12?2:-1}));assert.equal(calibrationReference(.7,records.slice(0,19)),null);const ref=calibrationReference(.7,records);assert.equal(ref.n,20);assert.equal(ref.estimate,19/30);assert.equal(calibrationReference(.2,records),null);});
