// Optional, read-only latest price adapters. No credentials in URLs or browser code.
import {assertPublicBarSymbol} from './policy.js';
const error=(message,statusCode=503)=>Object.assign(new Error(message),{statusCode});
const positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
export function priceConfig(env=process.env){
  const provider=env.ATLAS_LATEST_PRICE_PROVIDER||((env.APCA_API_KEY_ID&&env.APCA_API_SECRET_KEY)?'alpaca-iex':env.FINNHUB_API_KEY?'finnhub':null);
  const allowed=env.ATLAS_LICENSED_DATA==='true';
  if(provider==='finnhub')return {provider,source:'Finnhub US quote',configured:allowed&&!!env.FINNHUB_API_KEY,coverage:'미국 주식 시세 · 장전·장후 포함 여부 보장 없음'};
  if(provider==='alpaca-iex')return {provider,source:'Alpaca IEX',configured:allowed&&!!env.APCA_API_KEY_ID&&!!env.APCA_API_SECRET_KEY,coverage:'IEX 단일 거래소 체결 · 통합 시세/전 장전·장후 거래 아님'};
  return {provider:null,source:'Finnhub / Alpaca IEX',configured:false,coverage:'현재가 공급사 미설정'};
}
export async function fetchLatestPrice(symbol,{env=process.env,fetcher=fetch,now=()=>Date.now()}={}){
  const ticker=assertPublicBarSymbol(symbol),config=priceConfig(env);
  if(!config.configured)throw error('Latest price provider not configured',503);
  let url,headers;
  if(config.provider==='finnhub'){
    url=new URL('https://finnhub.io/api/v1/quote');url.searchParams.set('symbol',ticker);
    headers={'X-Finnhub-Token':env.FINNHUB_API_KEY,Accept:'application/json'};
  }else{
    url=new URL('https://data.alpaca.markets/v2/stocks/'+encodeURIComponent(ticker)+'/trades/latest');url.searchParams.set('feed','iex');
    headers={'APCA-API-KEY-ID':env.APCA_API_KEY_ID,'APCA-API-SECRET-KEY':env.APCA_API_SECRET_KEY,Accept:'application/json'};
  }
  let response;
  try{response=await fetcher(url,{headers,signal:AbortSignal.timeout(6500),redirect:'error'});}
  catch(e){throw error('Latest price request unavailable',e?.name==='TimeoutError'?504:502);}
  if(!response.ok)throw error('Latest price provider HTTP '+response.status,response.status===429?429:response.status===401||response.status===403?503:502);
  let payload;try{payload=await response.json();}catch{throw error('Invalid latest price response',502);}
  let price,timestampMs,previousClose=null;
  if(config.provider==='finnhub'){
    price=payload?.c;timestampMs=positive(payload?.t)?payload.t*1000:NaN;previousClose=positive(payload?.pc)?payload.pc:null;
  }else{
    if(payload?.symbol!==ticker)throw error('Latest price symbol mismatch',502);
    price=payload?.trade?.p;timestampMs=Date.parse(payload?.trade?.t||'');
  }
  const retrieved=now();
  if(!positive(price)||!Number.isFinite(timestampMs)||timestampMs<=0||timestampMs>retrieved+5000)throw error('No verified timestamped latest price',502);
  // The exchange timestamp, not retrieval time, determines the age shown to the user.
  return {kind:'latest-price',symbol:ticker,source:config.source,coverage:config.coverage,price,timestampMs,previousClose,
    changePct:previousClose===null?null:(price/previousClose-1)*100,
    retrievedAt:new Date(retrieved).toISOString(),recency:'provider-latest',note:'제공사 최신 응답입니다. 실시간 통합 시세 또는 실제 주문 체결가가 보장되지 않습니다.'};
}
