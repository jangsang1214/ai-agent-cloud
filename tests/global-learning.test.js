import test from 'node:test';
import assert from 'node:assert/strict';
import {trainGlobalModel,validateDataset,buildExamples} from '../src/global/model.js';
import {readFileSync} from 'node:fs';
const asOf='2025-04-30',cutoff='2025-03-10';
const date=i=>new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10);
function series(market,symbol){
  const bars=Array.from({length:120},(_,i)=>{const p=100+Math.sin(i/3)*4+i*.12;return {date:date(i),open:p,high:p+2,low:p-2,close:p,volume:1000+i*3};});
  return {market,exchange:market+'-exchange',symbol,currency:market==='US'?'USD':'KRW',kind:'equity',priceBasis:'exchange-traded',adjustment:'raw',source:'test fixture',license:'test only',bars};
}
const sample=()=>({schema:'atlas-equity-daily-v1',series:[series('US','ABC'),series('KR','ABC')]});

test('global learning uses real market identity, chronological separation and train-only transforms',()=>{
  const data=sample(), r=trainGlobalModel(data,{cutoff,asOf});
  assert.equal(r.coverage.markets,2);assert.equal(r.coverage.trainedInstruments,2);
  assert.ok(r.coverage.testSamples>=40);
  assert.ok(Number.isFinite(r.overall.brier));
  const changed=sample();for(const s of changed.series)for(const b of s.bars)if(b.date>cutoff){b.open*=1.15;b.high*=1.15;b.low*=1.15;b.close*=1.15;b.volume*=5;}
  const next=trainGlobalModel(changed,{cutoff,asOf});
  assert.deepEqual(next.model,r.model);
  assert.equal(next.coverage.trainSamples,r.coverage.trainSamples);
  assert.deepEqual(Object.keys(r.model).sort(),['bias','mean','prior','scale','weights']);
  assert.ok(!JSON.stringify(r).includes('"bars":['));
});

test('global trainer rejects CFDs, ETFs, duplicate, invalid and future bars',()=>{
  for(const change of [s=>s.kind='ETF',s=>s.priceBasis='CFD',s=>s.bars[1].date=s.bars[0].date,s=>s.bars[3].high=1,s=>s.bars[0].date='2025-05-01',s=>s.license='']){
    const input=sample();change(input.series[0]);assert.throws(()=>validateDataset(input,{asOf}));
  }
  const input=sample();input.series.push(input.series[0]);assert.throws(()=>validateDataset(input,{asOf}),/중복 종목/);
});

test('large raw price discontinuity excludes its label and contaminated rolling window',()=>{
  const s=series('US','ABC');
  for (const b of s.bars.slice(45))for(const k of ['open','high','low','close'])b[k]/=2;
  const r=buildExamples(s);
  assert.equal(r.skipped,1);
  assert.ok(r.examples.every(x=>x.targetDate<date(45)||x.date>=date(65)));
});

test('sparse/too-short sample is not shown as trained',()=>{
  const input=sample();input.series[0].bars=input.series[0].bars.slice(80);
  assert.throws(()=>trainGlobalModel(input,{cutoff,asOf}),/표본 부족/);
});

test('bundled training report is a derived research-only result, not fabricated or raw data',()=>{
  const r=JSON.parse(readFileSync(new URL('../src/global/initial-report.json',import.meta.url),'utf8'));
  assert.equal(r.schema,'atlas-global-model-v1');assert.equal(r.coverage.markets,3);
  assert.equal(r.coverage.trainedInstruments,13);assert.equal(r.coverage.bars,1696);
  assert.equal(r.coverage.trainSamples,939);assert.equal(r.coverage.testSamples,451);
  assert.equal(r.markets.reduce((s,m)=>s+m.bars,0),r.coverage.bars);
  assert.equal(r.markets.reduce((s,m)=>s+m.metrics.samples,0),r.coverage.testSamples);
  assert.ok(r.overall.accuracy<r.overall.baselineAccuracy);
  assert.ok(r.overall.brier>r.overall.baselineBrier);
  assert.ok(!JSON.stringify(r).includes('"open"'));
});
