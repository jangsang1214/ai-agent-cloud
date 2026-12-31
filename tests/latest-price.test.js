import test from 'node:test';
import assert from 'node:assert/strict';
import {priceConfig,fetchLatestPrice} from '../server/latestPrice.js';
import {verifiedQuote,ageLabel} from '../src/evaluation/quote.js';
const now=Date.parse('2026-12-07T12:00:00Z');
const fin={ATLAS_LICENSED_DATA:'true',ATLAS_LATEST_PRICE_PROVIDER:'finnhub',FINNHUB_API_KEY:'fixture-finnhub-secret'};
const iex={ATLAS_LICENSED_DATA:'true',ATLAS_LATEST_PRICE_PROVIDER:'alpaca-iex',APCA_API_KEY_ID:'fixture-id',APCA_API_SECRET_KEY:'fixture-secret'};
const json=x=>new Response(JSON.stringify(x));
test('latest quote configuration is explicit and fail-closed',async()=>{
 assert.equal(priceConfig({}).configured,false);
 assert.equal(priceConfig({...fin,ATLAS_LICENSED_DATA:'false'}).configured,false);
 assert.equal(priceConfig(fin).configured,true);
 assert.equal(priceConfig(iex).configured,true);
 await assert.rejects(fetchLatestPrice('IONQ',{env:{},fetcher:()=>{throw Error('should not fetch');}}),e=>e.statusCode===503);
});
test('Finnhub uses token header, validated timestamp, never puts key in payload or URL',async()=>{
 const q=await fetchLatestPrice('IONQ',{env:fin,now:()=>now,fetcher:async(url,opts)=>{
  assert.equal(url.origin,'https://finnhub.io');
  assert.equal(url.searchParams.get('symbol'),'IONQ');
  assert.ok(!String(url).includes(fin.FINNHUB_API_KEY));
  assert.equal(opts.headers['X-Finnhub-Token'],fin.FINNHUB_API_KEY);
  assert.equal(opts.redirect,'error');
  return json({c:35,pc:34,t:(now-30000)/1000});
 }});
 assert.equal(q.price,35);assert.equal(q.timestampMs,now-30000);
 assert.equal(verifiedQuote(q,'IONQ',now).freshness,'recent');
 assert.ok(!JSON.stringify(q).includes(fin.FINNHUB_API_KEY));
 assert.match(q.coverage,/장전·장후 포함 여부 보장 없음/);
});
test('Alpaca uses IEX only and preserves time; old quote is not fresh',async()=>{
 const q=await fetchLatestPrice('QLD',{env:iex,now:()=>now,fetcher:async(url,opts)=>{
  assert.equal(url.searchParams.get('feed'),'iex');
  assert.equal(opts.headers['APCA-API-SECRET-KEY'],iex.APCA_API_SECRET_KEY);
  return json({symbol:'QLD',trade:{p:86,t:'2026-12-04T21:00:00Z'}});
 }});
 assert.equal(q.price,86);assert.equal(q.changePct,null);
 assert.equal(verifiedQuote(q,'QLD',now).freshness,'stale');
 assert.match(q.coverage,/IEX 단일 거래소/);
});
test('invalid prices, timestamp, or mismatched symbol fail closed; retrieval time is not data time',async()=>{
 for(const body of [{c:0,t:now/1000},{c:35,t:null},{c:35,t:now/1000+3600}]){
  await assert.rejects(fetchLatestPrice('IONQ',{env:fin,now:()=>now,fetcher:async()=>json(body)}),e=>e.statusCode===502);
 }
 await assert.rejects(fetchLatestPrice('IONQ',{env:iex,now:()=>now,fetcher:async()=>json({symbol:'QQQ',trade:{p:50,t:new Date(now).toISOString()}})}),e=>e.statusCode===502);
 const q={kind:'latest-price',symbol:'IONQ',source:'Finnhub US quote',recency:'provider-latest',price:35,timestampMs:now-1000000,retrievedAt:new Date(now).toISOString()};
 assert.equal(verifiedQuote(q,'IONQ',now).freshness,'stale');
 assert.equal(verifiedQuote({...q,timestampMs:now-300000},'IONQ',now).freshness,'delayed');
 assert.throws(()=>verifiedQuote(q,'QLD',now));
 assert.equal(ageLabel(120),'2분 전');
});
