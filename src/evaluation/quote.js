// Do not call a quote "live" from retrieval time alone.
export function verifiedQuote(payload,symbol,now=Date.now()){
 const q=payload;
 if(q?.kind!=='latest-price'||q?.symbol!==symbol||q?.recency!=='provider-latest'||!['Finnhub US quote','Alpaca IEX'].includes(q.source)||
   !Number.isFinite(q.price)||q.price<=0||!Number.isFinite(q.timestampMs)||q.timestampMs<=0||q.timestampMs>now+5000)
   throw Error('검증 가능한 시세·시각을 받지 못했어요.');
 const ageSeconds=Math.max(0,Math.floor((now-q.timestampMs)/1000));
 const quoteDate=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(q.timestampMs);
 return {...q,quoteDate,ageSeconds,freshness:ageSeconds<=120?'recent':ageSeconds<=900?'delayed':'stale'};
}
export function ageLabel(seconds){
 if(seconds<60)return seconds+'초 전';
 if(seconds<3600)return Math.floor(seconds/60)+'분 전';
 if(seconds<86400)return Math.floor(seconds/3600)+'시간 전';
 return Math.floor(seconds/86400)+'일 전';
}
