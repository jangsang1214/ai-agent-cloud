import test from 'node:test';
import assert from 'node:assert/strict';
import {intradayConfig,fetchIntradaySeries,groupedScreen} from '../server/intraday.js';
import {validateSeries,evaluateIntraday,replayTrade,newsReactions} from '../src/daytrade/intraday.js';
import {priceConfig} from '../server/latestPrice.js';
const now=Date.parse('2026-12-07T15:00:00Z'),date='2026-12-04',open=Date.parse(date+'T14:30:00Z'),m=5,step=m*60000;
const mass={ATLAS_LICENSED_DATA:'true',MASSIVE_API_KEY:'fixture-only'};
const alp={ATLAS_LICENSED_DATA:'true',APCA_API_KEY_ID:'fixture-id',APCA_API_SECRET_KEY:'fixture-secret'};
const b=(i,extra={})=>({timestamp:open+i*step,open:100,high:101,low:99,close:100,volume:1000,vwap:100,closed:true,...extra});
const raw=(i,extra={})=>({t:open+i*step,o:100,h:101,l:99,c:100,v:1000,vw:100,...extra});
const series=(symbol='IONQ',bars=Array.from({length:78},(_,i)=>b(i)))=>({kind:'intraday-series',symbol,date,minutes:5,mode:'history',source:'Massive EOD historical',adjustment:'split-adjusted',bars,retrievedAt:new Date(now).toISOString()});
test('provider selection uses existing explicit licensed keys; no live for Massive Basic',async()=>{
 assert.equal(intradayConfig(mass).history,true);assert.equal(intradayConfig(mass).live,false);assert.equal(intradayConfig(alp).live,true);
 assert.equal(priceConfig(alp).provider,'alpaca-iex');assert.equal(priceConfig({...alp,ATLAS_LICENSED_DATA:'false'}).configured,false);
 await assert.rejects(fetchIntradaySeries('IONQ',{date:'2026-12-07',mode:'current',env:mass,now}),e=>e.statusCode===503);
 await assert.rejects(fetchIntradaySeries('IONQ',{date:'2026-12-07',env:mass,now}),e=>e.statusCode===400);
});
test('historical bars verify symbol, time, duplicates, never fabricate missing slots or trade-level profile',async()=>{
 let calls=0;const out=await fetchIntradaySeries('IONQ',{date,env:mass,now,massive:async(url,key)=>{calls++;assert.equal(url.hostname,'api.massive.com');assert.ok(!url.href.includes(key));return {ticker:'IONQ',results:[raw(0),raw(2),raw(3,{vw:null})]};}});
 assert.equal(calls,1);assert.equal(out.bars.length,3);assert.equal(out.mode,'history');assert.equal(out.bars[2].vwap,null);assert.equal(out.tradeCoverage,'unavailable');assert.equal(out.sessionScheduleVerified,false);
 assert.equal(validateSeries(out,'IONQ',date,m,'history',now),out);
 await assert.rejects(fetchIntradaySeries('IONQ',{date,env:mass,now,massive:async()=>({ticker:'QQQ',results:[raw(0)]})}));
 await assert.rejects(fetchIntradaySeries('IONQ',{date,env:mass,now,massive:async()=>({ticker:'IONQ',results:[raw(0),raw(0)]})}));
 await assert.rejects(fetchIntradaySeries('IONQ',{date,env:mass,now,massive:async()=>({ticker:'IONQ',next_url:'https://example.com',results:[raw(0)]})}));
});
test('current IEX bars use explicit feed, closed-only cutoffs and server credential headers',async()=>{
 const t=now-6*60000,stamp=t=>new Date(t).toISOString();
 const out=await fetchIntradaySeries('IONQ',{date:'2026-12-07',minutes:5,mode:'current',env:alp,now,fetcher:async(url,opts)=>{assert.equal(url.searchParams.get('feed'),'iex');assert.equal(opts.headers['APCA-API-SECRET-KEY'],alp.APCA_API_SECRET_KEY);assert.ok(!url.href.includes(alp.APCA_API_SECRET_KEY));return new Response(JSON.stringify({symbol:'IONQ',bars:[{...raw(0),t:stamp(t)},{...raw(0),t:stamp(now-60000)}]}));}});
 assert.equal(out.bars.length,1);assert.equal(out.source,'Alpaca IEX');assert.equal(out.latestBarEnd,now-60000);
});
test('entry is next candle; dual stop/target conservatively stop first, gap stop fills at open',()=>{
 let r=replayTrade([b(0),b(1,{open:100,high:105,low:97,close:104})],0,98);
 assert.equal(r.entry,100);assert.equal(r.exit,98);assert.equal(r.reason,'ambiguous-stop-first');assert.ok(r.netPct<-2);
 r=replayTrade([b(0),b(1,{open:100,high:101,low:99}),b(2,{open:96,high:97,low:95,close:96})],0,98);
 assert.equal(r.exit,96);assert.equal(r.reason,'gap-stop');
 assert.equal(replayTrade([b(0),b(1,{open:97,low:96})],0,98),null);
 r=replayTrade([b(0),b(1,{open:100,high:105,low:99,close:104})],0,98);assert.equal(r.exit,104);assert.equal(r.reason,'target');
});
test('missing intervals and no 20-session sample fail closed; no invented VWAP',()=>{
 const a=series(),peer=series('QQQ');const r=evaluateIntraday(a,peer,{now});assert.equal(r.days,0);assert.equal(r.priorSessions,1);assert.equal(r.all.count,0);assert.equal(r.ready,false);assert.equal(r.latest.vwap,100);assert.equal(r.latest.rvol,null);
 const missing=series('QQQ',peer.bars.slice(1));assert.equal(evaluateIntraday(a,missing,{now}).excluded,1);
 assert.throws(()=>evaluateIntraday(a,{...peer,source:'Alpaca IEX'},{now}));
 assert.throws(()=>validateSeries({...a,bars:[...a.bars,a.bars.at(-1)]},a.symbol,date,m,'history',now));
});
test('news reaction excludes in-flight candle and refuses overnight or missing aligned bars',()=>{
 const a=series('IONQ',Array.from({length:78},(_,i)=>b(i,{close:i===7?101:100})));const rows=newsReactions([{headline:'verified fixture',publishedAt:new Date(open+step+1).toISOString()},{headline:'overnight',publishedAt:new Date(open-3*3600000).toISOString()}],a);
 assert.ok(Math.abs(rows[0].reaction-1)<1e-9);assert.equal(rows[1].reaction,null);
});
test('market coverage is counted and requires both QQQ session rows; ranking not all exchange claim',async()=>{
 const ret=(d)=>({date:d,bars:[{ticker:'QQQ',close:500,volume:1000000},{ticker:'IONQ',close:d===date?33:32,volume:d===date?3000000:1000000},{ticker:'ILLQ',close:1,volume:10000}]});
 const x=await groupedScreen({date,priorDate:'2026-12-03',env:mass,now,fetchGrouped:async({date})=>ret(date)});assert.equal(x.received,3);assert.equal(x.matched,3);assert.equal(x.items[0].symbol,'IONQ');assert.equal(x.items[0].volumeRatio,3);assert.match(x.note,/전 상장 종목/);
 await assert.rejects(groupedScreen({date,priorDate:'2026-12-03',env:mass,now,fetchGrouped:async({date})=>({date,bars:[]})}));
});

test('long history prefers consolidated Alpaca SIP over configured Massive; pages and delayed cutoff are enforced',async()=>{
 const stamp=t=>new Date(t).toISOString(), calls=[];
 const out=await fetchIntradaySeries('IONQ',{date,lookback:365,env:{...mass,...alp},now,
   fetcher:async(url,opts)=>{calls.push(Object.fromEntries(url.searchParams));assert.equal(url.searchParams.get('feed'),'sip');assert.equal(opts.headers['APCA-API-KEY-ID'],'fixture-id');assert.ok(Date.parse(url.searchParams.get('end'))<=now-15*60000);return new Response(JSON.stringify({symbol:'IONQ',next_page_token:calls.length===1?'next':null,bars:calls.length===1?[{...raw(0),t:stamp(open-60*60000)},{...raw(0),t:stamp(open)}]:[{...raw(1),t:stamp(open+step)}]}));}});
 assert.equal(out.lookback,365);assert.equal(out.from,'2025-12-04');assert.equal(out.source,'Alpaca historical SIP');assert.equal(out.bars.length,2);assert.equal(calls[1].page_token,'next');assert.equal(validateSeries(out,'IONQ',date,m,'history',now),out);
 await assert.rejects(fetchIntradaySeries('IONQ',{date,lookback:180,env:mass,now}),/requires Alpaca/);
 await assert.rejects(fetchIntradaySeries('IONQ',{date,lookback:180,env:alp,now,fetcher:async()=>new Response(JSON.stringify({symbol:'IONQ',next_page_token:'repeat',bars:[{...raw(0),t:stamp(open)}]}))}),/duplicate page token/);
});
