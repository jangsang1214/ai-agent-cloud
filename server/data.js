// Read-only data adapters. Never return credentials or upstream error bodies.
import { fetchMassiveDailyBars, massiveRequest } from './massive.js';
import { fetchYahooDailyBars } from './yahoo.js';
import { fetchMarketHistoryDailyBars } from './marketHistory.js';
import { assertPublicBarSymbol } from './policy.js';
import {priceConfig,fetchLatestPrice} from './latestPrice.js';
import {intradayConfig,fetchIntradaySeries,groupedScreen} from './intraday.js';
const M='https://api.massive.com', SEC='https://data.sec.gov';
const day=(t=Date.now())=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(t);
const iso=t=>new Date(t).toISOString();
const dateOffset=(d,n)=>iso(Date.parse(d+'T00:00:00Z')+n*86400000).slice(0,10);
const num=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&iso(Date.parse(d)).slice(0,10)===d;
const fail=(message,statusCode=503)=>Object.assign(new Error(message),{statusCode});
const safeLink=v=>{try{const u=new URL(v);return u.protocol==='https:'?u.href:null;}catch{return null;}};
const enabled=()=>process.env.ATLAS_LICENSED_DATA==='true'&&Boolean(process.env.MASSIVE_API_KEY);
const entitlement=key=>enabled()&&process.env[key]==='true';
const contact=()=>String(process.env.SEC_USER_AGENT||'').trim();
const secReady=()=>/[^\s@]+@[^\s@]+\.[^\s@]+/.test(contact());
const legacy=()=>process.env.ATLAS_YAHOO_ALLOWED==='true';
// New documented free provider is the default only on an explicitly private licensed deployment.
const dailyProvider=()=>{const p=process.env.ATLAS_DAILY_PROVIDER;return p==='massive'?(enabled()?'massive':null):p==='yahoo'?(legacy()?'yahoo':null):p&&p!=='market-history'?null:process.env.ATLAS_LICENSED_DATA==='true'?'market-history':!p&&legacy()?'yahoo':null;};
const cache=new Map(), pending=new Map(), checks=new Map();
async function cached(key,ttl,fn){
  const old=cache.get(key);if(old&&old.until>Date.now())return {...old.value,cached:true};
  if(pending.has(key))return pending.get(key);
  const p=(async()=>{try{const value=await fn();cache.set(key,{value,until:Date.now()+ttl});if(cache.size>160)cache.delete(cache.keys().next().value);return value;}finally{pending.delete(key);}})();
  pending.set(key,p);return p;
}
async function publicFetch(url,{headers={},xml=false}={}){
  let response;try{response=await fetch(url,{headers,signal:AbortSignal.timeout(6500),redirect:'error'});}catch{throw fail('Upstream unavailable or timed out',504);}
  if(!response.ok)throw fail('Upstream HTTP '+response.status,response.status===429?429:502);
  return xml?response.text():response.json();
}
async function mp(path,params={}){
  if(!enabled())throw fail('Licensed Massive data is not enabled/configured');
  const url=new URL(path,M);for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
  return massiveRequest(url,process.env.MASSIVE_API_KEY);
}
const rows=x=>Array.isArray(x?.results)?x.results:[];
const envelope=(source,kind,content)=>({source,kind,retrievedAt:iso(Date.now()),...content});
const meta=()=>[
 ['daily','완료 일봉',dailyProvider()==='market-history'?'Market History (무료 정규장)':dailyProvider()==='massive'?'Massive split-adjusted EOD':dailyProvider()==='yahoo'?'Yahoo unofficial EOD':'Market History / Massive / authorized Yahoo',!!dailyProvider(),'무료 100개 기본; 퀀트 장기 조회는 30초 제한 · 분할 미조정'],
 ['latest-price','최신 제공사 시세',priceConfig().source,priceConfig().configured,priceConfig().coverage+' · 30초 캐시, 시세 시각 기준 경과 표시'],
 ['intraday','과거 1·5·15분봉','Massive EOD historical',enabled(),'무료 플랜 당일 실시간 아님'],
 ['intraday-series','분봉 검증 · 38/180/365일','Massive EOD / Alpaca SIP·IEX',intradayConfig().history,'5·15분봉 · Alpaca 통합 과거 최대 365일 / IEX 당일'],
 ['market-screen','전시장 일봉 관찰 후보','Massive grouped EOD',intradayConfig().massive,'두 완료 거래일 · 전체 커버리지 미확인'],
 ['news','뉴스 · 제공사 심리','Massive',enabled(),'뉴스 원문 검토 필요; 자동 중대성 판단 없음'],
 ['filings','공시 · 실적 · 내부자 신고','SEC EDGAR',secReady(),'10-K/10-Q/8-K/4/13D/13G 등'],
 ['fundamentals','매출 · 현금 · 현금흐름 · 주식수','SEC XBRL',secReady(),'보고기간·공시일 기준'],
 ['macro','미국 국채금리','US Treasury',true,'공식 일별 금리'],
 ['inflation','미국 CPI · 인플레이션','BLS',true,'월간 CPI-U, 계절조정 전'],
 ['employment','미국 실업률','BLS',true,'월간 실업률, 계절조정'],
 ['short-interest','공매도 잔고','Massive / FINRA',enabled(),'격주 보고'],
 ['short-volume','공매도 거래량','Massive / FINRA',enabled(),'장외 집계; 잔고와 다름'],
 ['calendar','거래소 휴장 일정','Massive',enabled(),'미래 일정'],
 ['options','옵션 체인 · IV · OI','Massive',entitlement('ATLAS_ENABLE_OPTIONS'),'기존 구독 권한 필요'],
 ['trades','개별 체결 표본','Massive',entitlement('ATLAS_ENABLE_TRADES'),'기존 구독 권한 필요; 전량 VP 아님'],
 ['quotes','호가 표본','Massive',entitlement('ATLAS_ENABLE_QUOTES'),'기존 구독 권한 필요'],
 ['consensus','애널리스트 컨센서스','Licensed provider required',false,'미연결: 가짜 추정 금지'],
 ['institutional','기관 실시간 순매수','Licensed provider required',false,'SEC 지분 신고와 실시간 수급은 다름'],
 ['live','실시간 전시장 피드','Licensed provider required',false,'무료 EOD로 대체 금지']
];
export function dataStatus(){
  return {retrievedAt:iso(Date.now()),feeds:meta().map(([kind,label,source,configured,note])=>({kind,label,source,configured,note,lastCheck:checks.get(kind)??null}))};
}
export async function dailyData(symbol,days=220){
  const ticker=assertPublicBarSymbol(symbol),n=Math.max(60,Math.min(500,Math.round(Number(days)||220)));
  const source=dailyProvider();
  if(!source)throw fail('No authorized daily data provider configured');
  const finalize=x=>{
    const bars=x.bars.filter(b=>day(b.timestamp)<day());
    if(bars.length<30)throw fail('Insufficient completed daily history',502);
    return {...x,bars,recency:'historical-completed',asOf:day(bars.at(-1).timestamp),retrievedAt:iso(Date.now())};
  };
  if(source==='market-history'){
    // Latest-100 and dated routes have distinct documented quotas. Never retry a
    // rate-limited dated request; the bounded recent result is explicitly labelled.
    const recent=()=>cached('daily:market-history:recent:'+day()+':'+ticker+':'+Math.min(n,100),900000,async()=>finalize(await fetchMarketHistoryDailyBars({symbol:ticker,tradingDays:Math.min(n,100)})));
    if(n<=220)return recent();
    try{return await cached('daily:market-history:extended:'+day()+':'+ticker+':'+n,900000,async()=>finalize(await fetchMarketHistoryDailyBars({symbol:ticker,tradingDays:n,extended:true,timeoutMs:6500})));}
    catch(e){if(e.statusCode!==429)throw e;const x=await recent();return {...x,note:x.note+' · 장기 조회 제한: 최근 일봉만 수신; 장기 예측 표본 부족 가능'};}
  }
  return cached('daily:'+source+':'+day()+':'+ticker+':'+n,900000,async()=>finalize(source==='massive'?await fetchMassiveDailyBars({symbol:ticker,tradingDays:n}):await fetchYahooDailyBars({symbol:ticker,tradingDays:n,timeoutMs:3500})));
}
async function cikFor(symbol){
  if(!secReady())throw fail('SEC_USER_AGENT contact not configured');
  const map=await cached('sec-symbols',86400000,async()=>({data:await publicFetch('https://www.sec.gov/files/company_tickers.json',{headers:{'User-Agent':contact(),Accept:'application/json'}})}));
  const item=Object.values(map.data).find(x=>x.ticker===symbol);
  if(!item)throw fail('No SEC reporting-company ticker mapping',404);
  return String(item.cik_str).padStart(10,'0');
}
const secFetch=path=>publicFetch(SEC+path,{headers:{'User-Agent':contact(),Accept:'application/json'}});
export function filingRows(x,cik){
  const r=x?.filings?.recent??{}, forms=['10-K','10-Q','8-K','20-F','6-K','4','3','5','SC 13D','SC 13G','SCHEDULE 13D','SCHEDULE 13G','13F-HR','S-1','S-3','424B5','DEF 14A'];
  return (r.form??[]).map((form,i)=>{
    const acc=r.accessionNumber?.[i],doc=r.primaryDocument?.[i];
    if(!forms.includes(String(form).replace(/\/A$/,''))||!/^\d{10}-\d{2}-\d{6}$/.test(acc)||!doc||!/^[\w.%-]+$/.test(doc))return null;
    return {form,filingDate:r.filingDate?.[i],reportDate:r.reportDate?.[i],acceptedAt:r.acceptanceDateTime?.[i],items:r.items?.[i],url:'https://www.sec.gov/Archives/edgar/data/'+Number(cik)+'/'+acc.replaceAll('-','')+'/'+doc};
  }).filter(Boolean).slice(0,25);
}
const concepts={
 revenue:['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet'],
 cash:['CashAndCashEquivalentsAtCarryingValue','CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents'],
 operatingCashFlow:['NetCashProvidedByUsedInOperatingActivities'],
 capex:['PaymentsToAcquirePropertyPlantAndEquipment'],
 netIncome:['NetIncomeLoss','ProfitLoss'],
 shares:['EntityCommonStockSharesOutstanding','CommonStockSharesOutstanding'],weightedDilutedShares:['WeightedAverageNumberOfDilutedSharesOutstanding'],
 debtCurrent:['LongTermDebtCurrent'],debtNoncurrent:['LongTermDebtNoncurrent'],
 equity:['StockholdersEquity']
};
export function financialRows(x){
  return Object.entries(concepts).flatMap(([metric,tags])=>{
    const basis=metric==='shares'||metric==='weightedDilutedShares'?'shares':'USD';
    const candidate=tags.map(tag=>({tag,values:x?.facts?.['us-gaap']?.[tag]?.units?.[basis]??x?.facts?.dei?.[tag]?.units?.[basis]??[]})).find(x=>x.values.some(v=>num(v.val)!==null&&validDay(v.end)&&validDay(v.filed)));
    if(!candidate)return [];
    const accepted=candidate.values.filter(v=>num(v.val)!==null&&validDay(v.end)&&validDay(v.filed)&&['10-K','10-Q','20-F','10-K/A','10-Q/A','20-F/A'].includes(v.form));
    const latest=accepted.sort((a,b)=>b.end.localeCompare(a.end)||b.filed.localeCompare(a.filed))[0];if(!latest)return [];
    const duration=v=>v.start?Date.parse(v.end)-Date.parse(v.start):null;
    const prev=accepted.find(v=>v.end<latest.end&&Math.abs((Date.parse(latest.end)-Date.parse(v.end))/86400000-365)<12&&((!latest.start&&!v.start)||(latest.start&&v.start&&Math.abs(duration(latest)-duration(v))<10*86400000)));
    return [{metric,tag:candidate.tag,value:latest.val,unit:basis,start:latest.start??null,end:latest.end,filed:latest.filed,form:latest.form,accession:latest.accn??null,priorYearValue:prev?.val??null,priorYearEnd:prev?.end??null}];

  });
}
export function treasuryRows(xml){
  const tag=(s,k)=>s.match(new RegExp('<(?:[\\w]+:)?'+k+'(?:\\s[^>]*)?>([^<]+)</(?:[\\w]+:)?'+k+'>'))?.[1];
  return [...xml.matchAll(/<(?:\w+:)?properties(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?properties>/g)].map(m=>{
    const date=tag(m[1],'NEW_DATE')?.slice(0,10);const read=k=>{const v=tag(m[1],k);return v&&Number.isFinite(Number(v))?Number(v):null;};
    return {date,y2:read('BC_2YEAR'),y10:read('BC_10YEAR'),y30:read('BC_30YEAR'),y3m:read('BC_3MONTH')};
  }).filter(x=>validDay(x.date)&&x.y2!==null&&x.y10!==null).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,10);
}
const sourceDocs={
 intraday:'https://massive.com/docs/rest/stocks/aggregates/custom-bars',
 news:'https://massive.com/knowledge-base/article/where-does-massive-source-ticker-news-from',
 'short-interest':'https://massive.com/docs/rest/stocks/overview',
 'short-volume':'https://massive.com/docs/rest/stocks/overview',
 calendar:'https://massive.com/knowledge-base/article/does-massive-have-a-market-holiday-or-status-page',
 options:'https://massive.com/docs/rest/options/overview',
 trades:'https://massive.com/docs/rest/stocks/trades-quotes',
 quotes:'https://massive.com/docs/rest/stocks/trades-quotes'
};
async function marketFeed(kind,symbol,query){
  const source='Massive',url=sourceDocs[kind];
  if(kind==='intraday'){
    const date=query.date||dateOffset(day(),-1),minutes=Number(query.minutes||15);
    if(!validDay(date)||date>=day()||date<dateOffset(day(),-730)||![1,5,15,60].includes(minutes))throw fail('Historical ET date and supported interval required',400);
    const x=await mp('/v2/aggs/ticker/'+symbol+'/range/'+minutes+'/minute/'+date+'/'+date,{adjusted:true,sort:'asc',limit:50000});
    const bars=rows(x).map(b=>({timestamp:num(b.t),open:num(b.o),high:num(b.h),low:num(b.l),close:num(b.c),volume:num(b.v),vwap:num(b.vw)})).filter(b=>Object.values(b).slice(0,6).every(Number.isFinite));
    return envelope(source,kind,{symbol,date,minutes,adjustment:'split-adjusted',recency:'historical EOD only',sessionScheduleVerified:false,tradeCoverage:'unavailable',bars,url,note:'Mixed sessions; no execution or trade-level VP. Missing intervals are not filled.'});
  }
  if(kind==='news'){
    const x=await mp('/v2/reference/news',{ticker:symbol,limit:15,sort:'published_utc',order:'desc'});
    return envelope(source,kind,{symbol,url,items:rows(x).map(r=>({id:r.id,headline:r.title,publishedAt:r.published_utc,publisher:r.publisher?.name,url:safeLink(r.article_url),sentiment:r.insights?.find(i=>i.ticker===symbol)?.sentiment??null})).filter(r=>r.url&&r.headline&&Number.isFinite(Date.parse(r.publishedAt)))});
  }
  if(kind==='short-interest'||kind==='short-volume'){
    const x=await mp('/stocks/v1/'+kind,{ticker:symbol,limit:5,sort:kind==='short-interest'?'settlement_date.desc':'date.desc'});
    return envelope(source+' / FINRA',kind,{symbol,url,items:rows(x).filter(r=>r.ticker===symbol).map(r=>kind==='short-interest'?{date:r.settlement_date,shortShares:num(r.short_interest),daysToCover:num(r.days_to_cover),averageDailyVolume:num(r.avg_daily_volume)}:{date:r.date,shortVolume:num(r.short_volume),totalVolume:num(r.total_volume),providerRatio:num(r.short_volume_ratio)})});
  }
  if(kind==='calendar'){
    const x=await mp('/v1/marketstatus/upcoming');return envelope(source,kind,{url,items:(Array.isArray(x)?x:[]).slice(0,30).map(r=>({date:r.date,exchange:r.exchange,name:r.name,status:r.status,open:r.open,close:r.close}))});
  }
  if(kind==='options'){
    if(!entitlement('ATLAS_ENABLE_OPTIONS'))throw fail('Options entitlement not enabled');
    const x=await mp('/v3/snapshot/options/'+symbol,{limit:250});
    return envelope(source,kind,{symbol,url,scope:'single page, not full chain',truncated:!!x.next_url,items:rows(x).map(r=>({contract:r.details?.ticker,type:r.details?.contract_type,expiry:r.details?.expiration_date,strike:num(r.details?.strike_price),multiplier:num(r.details?.shares_per_contract),volume:num(r.day?.volume),openInterest:num(r.open_interest),iv:num(r.implied_volatility),gamma:num(r.greeks?.gamma),underlyingPrice:num(r.underlying_asset?.price),updatedAtNs:num(r.day?.last_updated)}))});
  }
  if(kind==='trades'||kind==='quotes'){
    if(!entitlement(kind==='trades'?'ATLAS_ENABLE_TRADES':'ATLAS_ENABLE_QUOTES'))throw fail('Tick feed entitlement not enabled');
    const date=query.date||dateOffset(day(),-1);
    if(!validDay(date)||date>=day()||date<dateOffset(day(),-730))throw fail('Historical ET date required',400);
    const x=await mp('/v3/'+kind+'/'+symbol,{timestamp:date,sort:'timestamp',order:'desc',limit:100});
    return envelope(source,kind,{symbol,date,url,scope:'latest 100 records of requested date; no complete coverage/aggressor classification',truncated:!!x.next_url,items:rows(x).map(r=>({timestampMs:num(r.sip_timestamp)===null?null:Math.floor(r.sip_timestamp/1e6),exchange:r.exchange,conditions:r.conditions??null,correction:r.correction??null,...(kind==='trades'?{price:num(r.price),size:num(r.size)}:{bid:num(r.bid_price),ask:num(r.ask_price),bidSize:num(r.bid_size),askSize:num(r.ask_size)})}))});
  }
  throw fail('Unsupported feed',400);
}
export async function getData(query={}){
  const kind=String(query.kind||'status');
  if(kind==='status')return dataStatus();
  const config=meta().find(x=>x[0]===kind);if(!config)throw fail('Unknown feed',400);
  if(!config[3])throw fail(config[2]+' not configured / entitlement not enabled');
  const symbol=['macro','calendar','inflation','employment','market-screen'].includes(kind)?'':assertPublicBarSymbol(query.symbol);
  if(kind==='intraday-series'||kind==='market-screen'){
    try{
      const date=String(query.date||''),mode=String(query.mode||'history'),minutes=Number(query.minutes||5),lookback=Number(query.lookback||38),priorDate=String(query.priorDate||'');
      const out=await cached([kind,symbol,date,priorDate,mode,minutes,lookback].join(':'),mode==='current'?30000:900000,()=>kind==='intraday-series'?fetchIntradaySeries(symbol,{date,minutes,mode,lookback}):groupedScreen({date,priorDate}));
      checks.set(kind,{state:'received',at:out.retrievedAt});return out;
    }catch(e){checks.set(kind,{state:'failed',at:iso(Date.now()),code:e.statusCode??502});throw e;}
  }
  if(kind==='latest-price'){
    try{
      const out=await cached('latest-price:'+priceConfig().provider+':'+symbol,30000,()=>fetchLatestPrice(symbol));
      checks.set(kind,{state:'received',at:out.retrievedAt});return out;
    }catch(e){checks.set(kind,{state:'failed',at:iso(Date.now()),code:e.statusCode??502});throw e;}
  }
  if(kind==='daily'){
    try{const out=await dailyData(symbol,query.days);checks.set(kind,{state:'received',at:out.retrievedAt});return out;}
    catch(e){checks.set(kind,{state:'failed',at:iso(Date.now()),code:e.statusCode??502});throw e;}
  }
  const key=[kind,symbol,kind==='intraday'||kind==='trades'||kind==='quotes'?query.date||'':'',kind==='intraday'?query.minutes||'15':''].join(':');
  try{
    const out=await cached(key,['macro','inflation','employment'].includes(kind)?3600000:kind==='fundamentals'||kind==='filings'?900000:kind==='news'?600000:300000,async()=>{
      if(kind==='macro'){
        const year=day().slice(0,4);
        const url='https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value='+year;
        const items=treasuryRows(await publicFetch(url,{xml:true}));if(!items.length)throw fail('No recognized Treasury yield observations',502);
        return envelope('US Treasury',kind,{url,items,asOf:items[0].date,unit:'percent'});
      }
      if(kind==='inflation'||kind==='employment'){
        const series=kind==='inflation'?'CUUR0000SA0':'LNS14000000';
        const url='https://api.bls.gov/publicAPI/v2/timeseries/data/'+series;
        const payload=await publicFetch(url);
        if(payload?.status!=='REQUEST_SUCCEEDED')throw fail('BLS series request unsuccessful',502);
        const items=(payload.Results?.series?.[0]?.data??[]).filter(r=>/^M(0[1-9]|1[0-2])$/.test(r.period)&&Number.isFinite(Number(r.value))).map(r=>({date:r.year+'-'+r.period.slice(1),value:Number(r.value),unit:kind==='inflation'?'CPI-U index (1982–84=100)':'percent'})).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,24);
        if(!items.length)throw fail('No BLS observations',502);
        return envelope('US Bureau of Labor Statistics',kind,{url,items,asOf:items[0].date});
      }
      if(kind==='filings'||kind==='fundamentals'){
        const cik=await cikFor(symbol),path=kind==='filings'?'/submissions/CIK'+cik+'.json':'/api/xbrl/companyfacts/CIK'+cik+'.json';
        const x=await secFetch(path);
        const items=kind==='filings'?filingRows(x,cik):financialRows(x);
        return envelope('SEC EDGAR',kind,{symbol,cik,url:SEC+path,items,note:'Reported facts only; guidance, organic growth, consensus and institutional net flow are not inferred.'});
      }
      return marketFeed(kind,symbol,query);
    });
    checks.set(kind,{state:(out.items??out.bars)?.length?'received':'empty',at:out.retrievedAt});return out;
  }catch(e){checks.set(kind,{state:'failed',at:iso(Date.now()),code:e.statusCode??502});throw e;}
}
