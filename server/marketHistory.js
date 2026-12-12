// Documented keyless daily-bar API; private internal analysis only.
import { assertPublicBarSymbol } from './policy.js';
const ORIGIN='https://getmarkethistory.com';
const fail=(message,statusCode=502)=>Object.assign(new Error(message),{statusCode});
const et=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
const number=v=>typeof v==='number'&&Number.isFinite(v);
const midnight=/^\d{4}-\d{2}-\d{2}T(?:04|05):00:00(?:\.0+)?Z$/;
export function parseMarketHistoryRows(raw,symbol,now=Date.now()){
  const seen=new Set(),bars=[];
  for(const line of String(raw).trim().split(/\r?\n/)){
    if(!line.trim())continue;
    let r;try{r=JSON.parse(line);}catch{throw fail('Invalid Market History JSONL');}
    if(!r||r.symbol!==symbol||!midnight.test(r.timestamp)||!Number.isFinite(Date.parse(r.timestamp))||r.is_gap!==false||r.gap_fill_method!==0||
      ![r.open,r.high,r.low,r.close].every(v=>number(v)&&v>0)||!number(r.volume)||r.volume<0||r.high<Math.max(r.open,r.close)||r.low>Math.min(r.open,r.close)||r.high<r.low)throw fail('Invalid Market History daily OHLCV');
    const timestamp=Date.parse(r.timestamp),sessionDate=et.format(timestamp);
    if(sessionDate!==r.timestamp.slice(0,10)||seen.has(sessionDate))throw fail('Invalid or duplicate Market History session');
    seen.add(sessionDate);if(sessionDate>=et.format(now))continue;
    bars.push({timestamp,sessionDate,open:r.open,high:r.high,low:r.low,close:r.close,volume:r.volume,vwap:number(r.vwap)?r.vwap:null,transactions:number(r.trade_count)?r.trade_count:null});
  }
  bars.sort((a,b)=>a.timestamp-b.timestamp);
  // A large overnight discontinuity can be a split or genuine event. Never silently
  // adjust or let raw pre-event prices produce misleading historical signals.
  let breakAt=0;
  for(let i=1;i<bars.length;i++){const ratio=bars[i].open/bars[i-1].close;if(ratio<.65||ratio>1.5)breakAt=i;}
  return {bars:bars.slice(breakAt),discontinuity:breakAt?bars[breakAt].sessionDate:null};
}
export async function fetchMarketHistoryDailyBars({symbol,tradingDays=100,extended=false,now=Date.now(),timeoutMs=8000}){
  const ticker=assertPublicBarSymbol(symbol),days=Math.max(30,Math.min(500,Math.round(Number(tradingDays)||100)));
  const url=new URL('/api/v1/bars/stocks/us/'+encodeURIComponent(ticker)+'/1d',ORIGIN);
  url.searchParams.set('format','jsonl');
  if(extended){const end=new Date(now-86400000),start=new Date(now-729*86400000);url.searchParams.set('start',start.toISOString().slice(0,10));url.searchParams.set('end',end.toISOString().slice(0,10));}
  let response;try{response=await fetch(url,{signal:AbortSignal.timeout(timeoutMs),redirect:'error'});}catch(e){throw fail('Market History request failed or timed out',e?.name==='TimeoutError'?504:502);}
  if(!response.ok)throw fail('Market History HTTP '+response.status,response.status===429?429:response.status===404?404:502);
  if(response.headers.get('x-feed')!=='consolidated'||response.headers.get('x-hours')!=='regular'||response.headers.get('x-format')!=='jsonl')throw fail('Market History feed/session metadata mismatch');
  if(response.headers.get('x-next-cursor'))throw fail('Unexpected partial Market History response');
  const parsed=parseMarketHistoryRows(await response.text(),ticker,now),bars=parsed.bars.slice(-days);
  if(bars.length<30)throw fail('Insufficient completed raw daily bars; possible split or major gap');
  return {symbol:ticker,source:'market-history',adjustment:'raw',bars,url:'https://getmarkethistory.com/docs/guides/historical-stock-market-data/',scope:extended?'free dated history, up to 2 years':'free recent sample, up to 100 sessions',note:'정규장 통합 거래 일봉 · 분할·배당 미조정'+(parsed.discontinuity?' · 큰 가격 단절 이후만 사용 ('+parsed.discontinuity+')':' · 분할 여부 독립 확인 필요'),providerDataThrough:response.headers.get('x-data-through')};
}
