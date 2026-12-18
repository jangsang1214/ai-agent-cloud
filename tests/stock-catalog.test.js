import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,categories,searchCatalog,SCAN_GROUPS} from '../src/evaluation/catalog.js';
import {parseQuestion} from '../src/evaluation/model.js';
import {loadLiveUniverse,scanSymbols} from '../src/market/liveUniverse.js';

test('directory has unique valid tickers, and every listed ticker resolves exactly',()=>{
 assert.ok(catalog.length>=300);
 assert.equal(new Set(catalog.map(x=>x.symbol)).size,catalog.length);
 for(const e of catalog){
  assert.match(e.symbol,/^[A-Z][A-Z0-9.-]{0,9}$/);
  assert.ok(categories.includes(e.category));
  assert.equal(parseQuestion(e.symbol).symbol,e.symbol,e.symbol);
 }
});
test('search Korean names, English names, symbols and sector; unlisted ticker remains evaluable',()=>{
 assert.equal(searchCatalog('센티넬원')[0].symbol,'S');
 assert.equal(searchCatalog('sentinelone')[0].symbol,'S');
 assert.equal(parseQuestion('SentinelOne 전망').symbol,'S');
 assert.equal(parseQuestion('오클로 전망').symbol,'OKLO');
 assert.equal(parseQuestion('온세미 전망').symbol,'ON');
 assert.equal(parseQuestion('알파벳 C 평가').symbol,'GOOG');
 assert.equal(parseQuestion('ABCD 단타').symbol,'ABCD');
 assert.equal(searchCatalog('ABCD').length,0);
 assert.ok(searchCatalog('','헬스케어·바이오').every(x=>x.category==='헬스케어·바이오'));
 assert.ok(searchCatalog('NVDA')[0].symbol==='NVDA');
});
test('comparison groups are valid, deduplicate explicit tickers and enforce request bound',()=>{
 for(const g of SCAN_GROUPS){
  assert.ok(g.symbols.length<=8);
  assert.equal(scanSymbols(g.symbols).length,g.symbols.length);
  assert.ok(g.symbols.every(s=>catalog.some(x=>x.symbol===s)));
 }
 assert.deepEqual(scanSymbols('ceg, unh PWR CEG'),['CEG','UNH','PWR']);
 for(const q of ['', 'a b c d e f g h i', '<script>'])assert.throws(()=>scanSymbols(q));
});
test('custom live scan evaluates selected tickers only; missing/nonmatching data excluded',async()=>{
 const bars=Array.from({length:100},(_,i)=>({timestamp:Date.UTC(2024,0,i+1,5),sessionDate:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),open:100+i,high:102+i,low:99+i,close:101+i,volume:1000000}));
 const called=[],progress=[];
 const result=await loadLiveUniverse({symbols:['CEG','UNH','S','ABCD'],onProgress:p=>progress.push(p),fetcher:async s=>{
   called.push(s);
   if(s==='ABCD')throw Error('not found');
   if(s==='UNH')return {symbol:s,source:'market-history',adjustment:'split-adjusted',asOf:bars.at(-1).sessionDate,bars};
   return {symbol:s,source:'market-history',adjustment:'raw',asOf:bars.at(-1).sessionDate,bars};
 }});
 assert.deepEqual(result.stocks.map(x=>x.ticker).sort(),['CEG','S']);
 assert.deepEqual(called.sort(),['ABCD','CEG','QQQ','S','SPY','UNH']);
 assert.match(result.caveat,/요청 4개 \/ 평가 2개/);
 assert.match(result.caveat,/ABCD/);
 assert.equal(progress.at(-1).completed,progress.at(-1).total);
});
