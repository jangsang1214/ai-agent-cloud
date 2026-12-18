import test from 'node:test';import assert from 'node:assert/strict';import {loadLiveUniverse} from '../src/market/liveUniverse.js';
test('partial daily scan keeps verified candidates and explains exclusions',async()=>{
 const bars=Array.from({length:100},(_,i)=>({timestamp:Date.UTC(2024,0,i+1,5),sessionDate:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),open:100+i,high:102+i,low:99+i,close:101+i,volume:1000000}));
 const result=await loadLiveUniverse({fetcher:async s=>{if(s==='FIX')throw Error('possible split');return {symbol:s,source:'market-history',adjustment:'raw',asOf:bars.at(-1).sessionDate,bars}}});
 assert.equal(result.stocks.length,5);assert.ok(result.stocks.some(x=>x.ticker==='IONQ'));assert.ok(!result.stocks.some(x=>x.ticker==='FIX'));assert.match(result.caveat,/제외: FIX \(possible split\)/);
});
