import test from 'node:test';
import assert from 'node:assert/strict';
import {parseQuestion,evaluateStock} from '../src/evaluation/model.js';

const now=Date.parse('2026-12-06T16:00:00Z');
const fixture=(symbol,trend=.2)=>{
  const end=new Date('2026-12-04T05:00:00Z'),dates=[];
  for(let i=99;i>=0;i--){const t=end.getTime()-i*86400000,d=new Date(t); if(d.getUTCDay()>0&&d.getUTCDay()<6)dates.push(t);}
  const bars=dates.map((timestamp,i)=>{const c=40+i*trend+Math.sin(i/3);return {timestamp,open:c-.2,close:c,high:c+1,low:c-1,volume:1e6+i*10000};});
  return {symbol,source:'market-history',adjustment:'raw',recency:'historical-completed',asOf:'2026-12-04',bars};
};
test('Korean questions resolve to US symbols, intent and benchmark without LLM',()=>{
  assert.equal(parseQuestion('아이온큐 지금 매수해도 돼?').symbol,'IONQ');
  assert.equal(parseQuestion('큐엘디 추가매수할까?').intent,'holding');
  assert.equal(parseQuestion('아이노큐 단타 어때?').intent,'intraday');
  assert.equal(parseQuestion('애플 전망').symbol,'AAPL');
  assert.equal(parseQuestion('알파벳 C 평가').symbol,'GOOG');
  assert.equal(parseQuestion('XOM 지금 어때?').symbol,'XOM');
  assert.deepEqual(parseQuestion('NVDA랑 아이온큐 비교').choices,['IONQ','NVDA']);
  assert.ok(parseQuestion('삼성전자 전망').error);
  assert.equal(parseQuestion('그럼 추매해도 돼?',{previousSymbol:'IONQ'}).symbol,'IONQ');
  assert.ok(parseQuestion('삼양식품 전망',{previousSymbol:'IONQ'}).error);
  assert.ok(parseQuestion('그럼 삼양식품 전망',{previousSymbol:'IONQ'}).error);
  assert.ok(parseQuestion('내일 어떤 주식이 올라?').error);
  assert.ok(parseQuestion('<script>alert(1)</script>').error);
});
test('evaluation uses actual aligned bars, five weighted factors and no missing-data score',()=>{
  const q=parseQuestion('아이온큐 지금 매수해도 돼?'),a=fixture('IONQ'),b=fixture('QQQ',.1);
  const r=evaluateStock(q,a,b,{now});
  assert.ok(Number.isInteger(r.score)&&r.score>=0&&r.score<=100);
  assert.equal(r.score,Math.round(r.factors.reduce((s,f)=>s+f.score*f.weight,0)/100));
  assert.equal(r.factors.length,5);
  assert.equal(r.price,a.bars.at(-1).close);
  assert.equal(r.prices.length,30);assert.equal(r.bars,61);
  assert.match(r.warnings.join(' '),/SkyWater/);
  assert.ok(!('probability' in r));
  assert.equal(evaluateStock(parseQuestion('IONQ 단타'),a,b,{now}).headline,'단타 진입: 장중 데이터 필요');
});
test('fail closed for stale, invalid, mismatched, demo or incomplete data',()=>{
  const q=parseQuestion('IONQ'),a=fixture('IONQ'),b=fixture('QQQ');
  for(const change of [
    x=>x.source='demo',x=>x.asOf='2026-11-25',x=>x.bars=x.bars.slice(-30),
    x=>x.bars[5].volume=0,x=>x.bars.at(-1).timestamp=now,
    x=>x.bars[5].timestamp=x.bars[6].timestamp,x=>x.bars.at(-1).open=1000,
    x=>x.symbol='OTHER',x=>x.adjustment='split-adjusted'
  ]){
    const x=structuredClone(a);change(x);assert.throws(()=>evaluateStock(q,x,b,{now}));
  }
  assert.throws(()=>evaluateStock(q,a,b,{now:Date.parse('2026-12-20T16:00:00Z')}));
  assert.throws(()=>evaluateStock(q,a,{...b,bars:b.bars.filter((_,i)=>i!==b.bars.length-5)},{now}));
});
