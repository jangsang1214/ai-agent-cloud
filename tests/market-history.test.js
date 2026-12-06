import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMarketHistoryRows,fetchMarketHistoryDailyBars} from '../server/marketHistory.js';
import {dailyData,dataStatus} from '../server/data.js';
const row=(date,symbol='TEST',price=100)=>({timestamp:date+'T05:00:00Z',symbol,open:price,high:price+2,low:price-2,close:price+1,volume:100000,vwap:price,trade_count:1000,is_gap:false,gap_fill_method:0});
const jsonl=a=>a.map(x=>JSON.stringify(x)).join('\n');
const mockRows=Array.from({length:100},(_,i)=>row(new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10)));
const headers={'x-feed':'consolidated','x-hours':'regular','x-format':'jsonl'};
test('market history validates raw bars and excludes current ET session',()=>{
 const r=parseMarketHistoryRows(jsonl([row('2026-12-03'),row('2026-12-04')]),'TEST',Date.parse('2026-12-04T23:00:00Z'));assert.equal(r.bars.length,1);assert.equal(r.bars[0].sessionDate,'2026-12-03');
 assert.throws(()=>parseMarketHistoryRows(jsonl([row('2026-12-03'),row('2026-12-03')]),'TEST'),/duplicate/);
 assert.throws(()=>parseMarketHistoryRows(jsonl([{...row('2026-12-03'),high:1}]),'TEST'),/OHLCV/);
 assert.throws(()=>parseMarketHistoryRows(jsonl([row('2026-12-03','OTHER')]),'TEST'),/OHLCV/);
});
test('raw split-like gap excludes earlier prices without fabricating adjustment',()=>{
 const r=parseMarketHistoryRows(jsonl([row('2026-12-01'),row('2026-12-02','TEST',50),row('2026-12-03','TEST',51)]),'TEST');assert.equal(r.discontinuity,'2026-12-02');assert.equal(r.bars.length,2);assert.equal(r.bars[0].open,50);
});
test('keyless adapter requires consolidated regular metadata and keeps raw provenance',async()=>{
 const f=globalThis.fetch;try{globalThis.fetch=async(url,opts)=>{assert.equal(url.origin,'https://getmarkethistory.com');assert.equal(url.pathname,'/api/v1/bars/stocks/us/TEST/1d');assert.equal(url.searchParams.get('format'),'jsonl');assert.equal(opts.headers,undefined);return new Response(jsonl(mockRows),{headers});};
 const x=await fetchMarketHistoryDailyBars({symbol:'TEST'});assert.equal(x.source,'market-history');assert.equal(x.bars.length,100);assert.equal(x.adjustment,'raw');
 globalThis.fetch=async()=>new Response(jsonl(mockRows),{headers:{...headers,'x-feed':'iex'}});
 await assert.rejects(fetchMarketHistoryDailyBars({symbol:'TEST'}),/metadata/);
 }finally{globalThis.fetch=f;}
});
test('private replacement requires no key; long history rate limit labels recent fallback',async()=>{
 const f=globalThis.fetch;const saved=process.env.ATLAS_LICENSED_DATA;const provider=process.env.ATLAS_DAILY_PROVIDER;delete process.env.ATLAS_DAILY_PROVIDER;process.env.ATLAS_LICENSED_DATA='true';let n=0;
 try{globalThis.fetch=async(url)=>{n++;if(url.searchParams.has('start'))return new Response('',{status:429});return new Response(jsonl(mockRows),{headers});};
 assert.equal(dataStatus().feeds.find(x=>x.kind==='daily').configured,true);const x=await dailyData('TEST',500);assert.equal(x.bars.length,100);assert.match(x.note,/장기 조회 제한/);assert.equal(n,2);
 }finally{globalThis.fetch=f;if(saved===undefined)delete process.env.ATLAS_LICENSED_DATA;else process.env.ATLAS_LICENSED_DATA=saved;if(provider===undefined)delete process.env.ATLAS_DAILY_PROVIDER;else process.env.ATLAS_DAILY_PROVIDER=provider;}
});
