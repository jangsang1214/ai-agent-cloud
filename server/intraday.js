// Read-only intraday adapters. Never silently substitute a different data source.
import {assertPublicBarSymbol} from './policy.js';
import {massiveRequest,fetchGroupedDailyBars} from './massive.js';
const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
const day=t=>fmt.format(t),iso=t=>new Date(t).toISOString();
const etClock=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const regular=(t,m)=>{const [h,n]=etClock.format(t).split(':').map(Number);const k=h*60+n;return k>=570&&k+m<=960;};
const shift=(d,n)=>iso(Date.parse(d+'T00:00:00Z')+n*86400000).slice(0,10);
const valid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&iso(Date.parse(d)).slice(0,10)===d;
const fail=(s,n=503)=>Object.assign(Error(s),{statusCode:n});
export function intradayConfig(env=process.env){
 const allowed=env.ATLAS_LICENSED_DATA==='true', massive=allowed&&!!env.MASSIVE_API_KEY, iex=allowed&&!!env.APCA_API_KEY_ID&&!!env.APCA_API_SECRET_KEY;
 return {history:massive||iex,live:iex&&(!env.ATLAS_INTRADAY_PROVIDER||env.ATLAS_INTRADAY_PROVIDER==='alpaca-iex'),massive,iex};
}
export async function fetchIntradaySeries(symbol,{date,minutes=5,mode='history',lookback=38,env=process.env,now=Date.now(),fetcher=fetch,massive=massiveRequest}={}){
 symbol=assertPublicBarSymbol(symbol);minutes=Number(minutes);lookback=Number(lookback);const today=day(now),c=intradayConfig(env);
 if(![38,180,365].includes(lookback)||mode==='current'&&lookback!==38||![5,15].includes(minutes)||!['history','current'].includes(mode)||!valid(date)||date<shift(today,-730)||date>today||mode==='history'&&date>=today||mode==='current'&&date!==today)throw fail('Invalid ET session date / interval',400);
 // Historical SIP (older than 15 minutes) is available on Basic; real-time IEX
 // and consolidated historical data are deliberately never combined in a replay.
 const useAlpaca=mode==='current'?c.live:c.iex;
 if(mode==='current'&&!useAlpaca)throw fail('Current IEX bars not configured; historical data is not live');
 if(!useAlpaca&&!c.massive)throw fail('Historical minute data provider not configured');
 if(!useAlpaca&&lookback!==38)throw fail('Long-history replay requires Alpaca credentials; Massive Basic single-request window is 38 calendar days');
 const from=shift(date,-lookback),step=minutes*60000,cutoff=mode==='current'?now-60000:Math.min(now-16*60000,Date.parse(shift(date,1)+'T05:00:00Z'));
 if(from<shift(today,-730))throw fail('Requested history exceeds the supported two-year window',400);
 let raw,source,coverage;
 if(useAlpaca){
  const url=new URL('https://data.alpaca.markets/v2/stocks/'+encodeURIComponent(symbol)+'/bars');
  const feed=mode==='current'?'iex':'sip';
  for(const [k,v] of Object.entries({timeframe:minutes+'Min',start:from+'T00:00:00Z',end:iso(cutoff),limit:10000,feed,adjustment:'split',sort:'asc'}))url.searchParams.set(k,String(v));
  const deadline=Date.now()+16000,seenTokens=new Set();raw=[];
  let token=null;
  for(let page=0;page<12;page++){
   if(token)url.searchParams.set('page_token',token);
   if(Date.now()>=deadline)throw fail('Alpaca history request exceeded time budget; retry with a shorter range',504);
   let q;try{q=await fetcher(url,{headers:{'APCA-API-KEY-ID':env.APCA_API_KEY_ID,'APCA-API-SECRET-KEY':env.APCA_API_SECRET_KEY},redirect:'error',signal:AbortSignal.timeout(Math.min(9000,Math.max(1,deadline-Date.now())))});}catch{throw fail('Alpaca bar request unavailable',502);}
   if(!q.ok)throw fail('Alpaca '+feed+' bar request HTTP '+q.status,q.status===429?429:q.status===401||q.status===403?503:502);
   const x=await q.json();if(x.symbol!==symbol||!Array.isArray(x.bars))throw fail('Alpaca bar response mismatch',502);
   raw.push(...x.bars.map(b=>({...b,t:Date.parse(b.t)})));
   token=x.next_page_token;
   if(!token)break;
   if(typeof token!=='string'||seenTokens.has(token)||page===11)throw fail('Alpaca bar response truncated or duplicate page token',502);
   seenTokens.add(token);
  }
  source=mode==='current'?'Alpaca IEX':'Alpaca historical SIP';
  coverage=mode==='current'?'IEX 단일 거래소 · 전체 시장 VP 아님':'15분 이상 지난 통합 SIP 집계 · 장기 조회 정규장만 · 실제 체결 VP 아님';
 }else{
  const url=new URL('https://api.massive.com/v2/aggs/ticker/'+symbol+'/range/'+minutes+'/minute/'+from+'/'+date);
  for(const [k,v] of Object.entries({adjusted:'true',sort:'asc',limit:50000}))url.searchParams.set(k,String(v));
  const x=await massive(url,env.MASSIVE_API_KEY,9000);
  if(x.ticker!==symbol||x.next_url||!Array.isArray(x.results))throw fail('Massive bar response mismatch or truncated',502);
  raw=x.results;source='Massive EOD historical';coverage='완료 세션 제공사 집계 · 실제 체결 VP 아님';
 }
 const seen=new Set(),bars=[];
 for(const b of raw){const t=b.t;if(!Number.isSafeInteger(t)||t<=0||t+step>(useAlpaca?cutoff:now)||day(t)<from||day(t)>date)continue;
  if(lookback>38&&!regular(t,minutes))continue;
  if(seen.has(t)||![b.o,b.h,b.l,b.c].every(v=>Number.isFinite(v)&&v>0)||b.h<Math.max(b.o,b.c)||b.l>Math.min(b.o,b.c)||!Number.isFinite(b.v)||b.v<=0)throw fail('Invalid or duplicate intraday bar',502);
  seen.add(t);bars.push({timestamp:t,open:b.o,high:b.h,low:b.l,close:b.c,volume:b.v,vwap:Number.isFinite(b.vw)&&b.vw>=b.l-1e-6&&b.vw<=b.h+1e-6?b.vw:null,closed:true});
 }
 bars.sort((a,b)=>a.timestamp-b.timestamp);
 if(!bars.length||!bars.some(b=>day(b.timestamp)===date))throw fail('No bars on requested ET date',404);
 return {kind:'intraday-series',symbol,source,coverage,adjustment:'split-adjusted',mode,minutes,date,from,lookback,sessionScheduleVerified:false,tradeCoverage:'unavailable',bars,retrievedAt:iso(now),latestBarEnd:bars.at(-1).timestamp+step,note:mode==='history'?'과거 분봉 · 당일 매수 신호 아님':'마감 봉만 · IEX 부분 시장 · 지연/정규장 일정 별도 확인'};
}
export async function groupedScreen({date,priorDate,env=process.env,now=Date.now(),fetchGrouped=fetchGroupedDailyBars}={}){
 if(!intradayConfig(env).massive)throw fail('Massive grouped data not configured');
 if(!valid(date)||!valid(priorDate)||priorDate>=date||date>=day(now)||date<shift(day(now),-60)||Date.parse(date)-Date.parse(priorDate)>7*86400000)throw fail('Two recent completed ET trading dates required',400);
 const a=await fetchGrouped({date,apiKey:env.MASSIVE_API_KEY}),b=await fetchGrouped({date:priorDate,apiKey:env.MASSIVE_API_KEY});
 if(a.date!==date||b.date!==priorDate||!a.bars.some(x=>x.ticker==='QQQ')||!b.bars.some(x=>x.ticker==='QQQ'))throw fail('Grouped session data unavailable',404);
 const by=new Map(b.bars.map(x=>[x.ticker,x])),rows=[];
 for(const x of a.bars){const y=by.get(x.ticker);if(!y||!/^([A-Z][A-Z0-9.-]{0,9})$/.test(x.ticker)||x.close<5||y.close<=0||y.volume<=0||x.volume<=0||x.close*x.volume<2e6)continue;
  const change=(x.close/y.close-1)*100,volumeRatio=x.volume/y.volume;
  if(!Number.isFinite(change)||!Number.isFinite(volumeRatio)||change<=0||change>12||volumeRatio<1.1)continue;
  rows.push({symbol:x.ticker,price:x.close,changePct:change,volumeRatio,turnover:x.close*x.volume,score:Math.round(Math.min(50,volumeRatio*16)+Math.max(0,35-Math.abs(change-3)*5)+Math.min(15,Math.log10(x.close*x.volume)*1.5))});
 }
 rows.sort((a,b)=>b.score-a.score||b.turnover-a.turnover||a.symbol.localeCompare(b.symbol));
 return {kind:'market-screen',source:'Massive grouped EOD',date,priorDate,received:a.bars.length,priorReceived:b.bars.length,matched:a.bars.filter(x=>by.has(x.ticker)).length,eligible:rows.length,items:rows.slice(0,50),retrievedAt:iso(now),note:'공급사 두 일봉 스냅샷 · 전 상장 종목/정규장·종류 검증 미완료 · 전일 대비 거래량(20일 RVOL 아님) · 관찰순위, 예측 아님'};
}
