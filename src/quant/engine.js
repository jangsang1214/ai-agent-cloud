import { rsi, realizedVolatility, volumeRatio } from '../market/indicators.js';

export const MODEL = 'atlas-analog-v1';
export const HORIZONS = [1,5,10];
const finite=Number.isFinite;
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const pct=(a,b)=>(a/b-1)*100;
const et=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export const sessionDate=t=>et.format(t);
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const validSymbol=s=>typeof s==='string'&&/^[A-Z][A-Z0-9.-]{0,9}$/.test(s);
const positive=x=>finite(x)&&x>0;
const urlOK=s=>{try{return new URL(s).protocol==='https:';}catch{return false;}};

// No silent substitution or duplicate dates. Explicit dates handle UTC-midnight daily files.
export function dailySeries(raw,now=Date.now()){
  if(!Array.isArray(raw)||raw.length>10000) throw Error('일봉 배열은 최대 10,000개입니다.');
  const today=sessionDate(now), done=clock.format(now)>='16:15', days=new Map();
  for(const b of raw){
    if(!b||!Number.isSafeInteger(b.timestamp)||b.timestamp<946684800000||
       ![b.open,b.high,b.low,b.close].every(positive)||!finite(b.volume)||b.volume<0||
       b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close)||b.low>b.high) throw Error('잘못된 OHLCV');
    const date=b.sessionDate??sessionDate(b.timestamp);
    if(!validDate(date)||Math.abs(Date.parse(date)-b.timestamp)>48*3600000)throw Error('잘못된 거래일');
    if(b.timestamp>now||date>today||date===today&&!done||b.closed===false)continue;
    if(days.has(date))throw Error('중복 거래일: '+date);
    days.set(date,{timestamp:b.timestamp,date,open:b.open,high:b.high,low:b.low,close:b.close,volume:b.volume});
  }
  return [...days.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
export function dataset(input,now=Date.now()){
  if(!input||!validSymbol(input.symbol)||typeof input.source!=='string'||!input.source.trim()||
     !['split-adjusted','total-return-adjusted','raw'].includes(input.adjustment)||input.currency!=='USD'||
     input.authorizedForAnalysis!==true||!['historical','demo'].includes(input.kind))
    throw Error('종목·출처·USD·수정방식·데이터 종류·분석권한 확인이 필요합니다.');
  if(input.benchmarkBars?.length&&!validSymbol(input.benchmarkSymbol))throw Error('벤치마크 기호 확인');
  return {...input,bars:dailySeries(input.bars,now),benchmarkBars:dailySeries(input.benchmarkBars??[],now)};
}
function ret(rows,i,n){return i>=n?pct(rows[i].close,rows[i-n].close):null;}
function avgClose(rows,i,n){return i>=n-1?mean(rows.slice(i-n+1,i+1).map(x=>x.close)):null;}
export function marketRegime(rows,i=rows.length-1){
  if(i<49)return null;
  const p=rows[i].close,a=avgClose(rows,i,20),b=avgClose(rows,i,50);
  const trend=p>a&&a>b?'bull':p<a&&a<b?'bear':'range';
  const vol=realizedVolatility(rows.slice(i-20,i+1).map(x=>x.close));
  const hist=[];
  for(let j=Math.max(20,i-120);j<i;j++)hist.push(realizedVolatility(rows.slice(j-20,j+1).map(x=>x.close)));
  const rank=hist.length>=30?hist.filter(x=>x<=vol).length/hist.length:null;
  return {trend,vol,volPercentile:rank,stress:rank!==null&&rank>=.8};
}
function features(rows,bench){
  const ix=new Map(bench.map((x,i)=>[x.date,i]));
  return rows.map((b,i)=>{
    if(i<49)return null;
    const j=ix.get(b.date), aligned=j>=49&&bench[j-20].date===rows[i-20].date;
    const mr=aligned?marketRegime(bench,j):null;
    const v=volumeRatio(rows.slice(i-20,i+1));
    const own=marketRegime(rows,i);
    const f=[ret(rows,i,1)/5,ret(rows,i,5)/10,ret(rows,i,20)/20,
      pct(b.close,avgClose(rows,i,20))/10,(rsi(rows.slice(i-14,i+1).map(x=>x.close))-50)/25,
      own.vol/50,Math.log(Math.max(.05,v??1)), ...(aligned?[ret(bench,j,5)/5,(ret(rows,i,20)-ret(bench,j,20))/15]:[])];
    return {f,regime:mr,relative:aligned?ret(rows,i,20)-ret(bench,j,20):null,own};
  });
}
const quantile=(a,p)=>{const s=[...a].sort((x,y)=>x-y), k=(s.length-1)*p,j=Math.floor(k);return s[j]+(s[Math.min(j+1,s.length-1)]-s[j])*(k-j);};
function outcome(rows,i,h,target){
  const future=rows.slice(i+1,i+h+1);
  if(future.length!==h)return null;
  const base=rows[i].close;
  return {r:pct(future.at(-1).close,base),touch:future.some(x=>x.high>=base*(1+target/100))};
}
// Fixed features and fixed model parameters; only resolved outcomes available at the prediction date.
function prediction(rows,fs,i,h,target){
  if(!fs[i]||i<100)return null;
  const cur=fs[i], candidates=[];
  for(let j=Math.max(49,i-750);j+h<=i;j++){
    const old=fs[j];
    if(!old||old.f.length!==cur.f.length)continue;
    const d=mean(old.f.map((x,k)=>(x-cur.f[k])**2))+
      (cur.regime&&old.regime&&cur.regime.trend!==old.regime.trend ? .3 : 0);
    candidates.push({j,d,...outcome(rows,j,h,target)});
  }
  candidates.sort((a,b)=>a.d-b.d||b.j-a.j);
  const chosen=[];
  // Avoid overlapping outcome windows among analogs.
  for(const x of candidates){
    if(chosen.every(k=>Math.abs(k.j-x.j)>=h))chosen.push(x);
    if(chosen.length===50)break;
  }
  if(chosen.length<25)return null;
  const n=chosen.length,returns=chosen.map(x=>x.r),wins=returns.filter(x=>x>0).length;
  const p=(wins+1)/(n+2),hit=(chosen.filter(x=>x.touch).length+1)/(n+2);
  return {model:MODEL,asOf:rows[i].date,base:rows[i].close,horizon:h,target,n,pUp:p,pTouch:hit,
    mean:mean(returns),median:quantile(returns,.5),p10:quantile(returns,.1),p90:quantile(returns,.9),
    distance:Math.sqrt(chosen.at(-1).d),regime:cur.regime,relative:cur.relative,independentBaseline:(candidates.filter(x=>x.r>0).length+1)/(candidates.length+2)};
}
function config({horizon=1,target=5,threshold=.6,costBps=20}={}){
  if(!HORIZONS.includes(horizon)||!finite(target)||target<=0||target>50||!finite(threshold)||threshold<.5||threshold>.95||
     !finite(costBps)||costBps<0||costBps>500)throw Error('예측 기간·확률·목표·비용 범위 확인');
  return {horizon,target,threshold,costBps};
}
export function forecast(rows,benchmark=[],opts={}){
  const {horizon:h,target}=config(opts);
  return prediction(rows,features(rows,benchmark),rows.length-1,h,target);
}
export function forecastMetrics(records){
  const a=records.filter(x=>finite(x.pUp)&&x.pUp>=0&&x.pUp<=1&&finite(x.actual));
  if(!a.length)return null;
  const brier=mean(a.map(x=>(x.pUp-Number(x.actual>0))**2));
  const base=a.filter(x=>finite(x.baseline));
  const bins=Array.from({length:5},(_,i)=>{
    const sub=a.filter(x=>Math.min(4,Math.floor(x.pUp*5))===i);
    return {from:i*.2,to:(i+1)*.2,n:sub.length,forecast:sub.length?mean(sub.map(x=>x.pUp)):null,observed:sub.length?mean(sub.map(x=>Number(x.actual>0))):null};
  });
  const calibrated=a.filter(x=>finite(x.calibrated));
  const touches=a.filter(x=>finite(x.pTouch)&&typeof x.actualTouch==='boolean');
  return {n:a.length,brier,calibrationCount:calibrated.length,calibratedBrier:calibrated.length?mean(calibrated.map(x=>(x.calibrated-Number(x.actual>0))**2)):null,rawBrierComparable:calibrated.length?mean(calibrated.map(x=>(x.pUp-Number(x.actual>0))**2)):null,touchBrier:touches.length?mean(touches.map(x=>(x.pTouch-Number(x.actualTouch))**2)):null,baselineBrier:base.length?mean(base.map(x=>(x.baseline-Number(x.actual>0))**2)):null,
    accuracy:mean(a.map(x=>Number((x.pUp>.5)===(x.actual>0)))),rangeCoverage:mean(a.map(x=>Number(x.actual>=x.p10&&x.actual<=x.p90))),
    returnMAE:mean(a.map(x=>Math.abs(x.actual-x.expected))),bins};
}
// Calibration uses only independently recorded, already resolved predictions from the same
// chronological evaluation. A small bin is not treated as evidence.
export function calibrationReference(pUp,records){
  if(!finite(pUp)||pUp<0||pUp>1)return null;
  const bin=Math.min(4,Math.floor(pUp*5));
  const matches=records.filter(r=>finite(r.pUp)&&finite(r.actual)&&Math.min(4,Math.floor(r.pUp*5))===bin);
  if(matches.length<20)return null;
  const observed=matches.filter(r=>r.actual>0).length;
  return {n:matches.length,raw:pUp,observed:observed/matches.length,estimate:(observed+10*pUp)/(matches.length+10)};
}
export function walkForward(rows,benchmark=[],opts={}){
  const {horizon:h,target,threshold,costBps}=config(opts),fs=features(rows,benchmark);
  const records=[],trades=[],curve=[];
  // Fixed chronological test block: warmup/training uses preceding dates only.
  const start=Math.max(100,Math.floor(rows.length*.6));
  let equity=1,peak=1,drawdown=0,available=start,position=null;
  const side=costBps/20000;
  for(let i=start;i<rows.length;i++){
    if(position&&i>=position.enter){
      const marked=position.startEquity*rows[i].close*(1-side)/(rows[position.enter].open*(1+side));
      equity=marked;
      if(i===position.exit){
        const net=equity/position.startEquity-1;
        trades.push({signal:rows[position.signal].date,entry:rows[position.enter].date,exit:rows[i].date,net:net*100});
        position=null;
      }
    }
    peak=Math.max(peak,equity);drawdown=Math.min(drawdown,equity/peak-1);
    curve.push({date:rows[i].date,equity});
    if(i+h>=rows.length)continue;
    const pred=prediction(rows,fs,i,h,target);
    if(!pred)continue;
    const y=outcome(rows,i,h,target);
    // Evaluate predictions on non-overlapping outcome intervals.
    if(!records.length||i-records.at(-1).i>=h)records.push({i,asOf:pred.asOf,pUp:pred.pUp,calibrated:calibrationReference(pred.pUp,records)?.estimate??null,baseline:pred.independentBaseline,
      p10:pred.p10,p90:pred.p90,expected:pred.mean,actual:y.r,pTouch:pred.pTouch,actualTouch:y.touch});
    if(i>=available&&!position&&pred.pUp>=threshold&&pred.mean>costBps/100){
      position={signal:i,enter:i+1,exit:i+h,startEquity:equity};available=i+h;
    }
  }
  if(!records.length)return null;
  const performance=forecastMetrics(records);
  return {start:rows[start].date,end:rows.at(-1).date,performance,records,trades,curve,net:(equity-1)*100,
    maxDrawdown:drawdown*100,winRate:trades.length?trades.filter(x=>x.net>0).length/trades.length:null,
    profitFactor:trades.length&&trades.some(x=>x.net<0)?trades.filter(x=>x.net>0).reduce((s,x)=>s+x.net,0)/-trades.filter(x=>x.net<0).reduce((s,x)=>s+x.net,0):null,
    buyHold:pct(rows.at(-1).close*(1-side),rows[start+1].open*(1+side)),threshold,costBps};
}
export function recordForecast(existing,entry){
  if(!validSymbol(entry.symbol)||entry.kind!=='historical'||entry.model!==MODEL||!validDate(entry.asOf)||
    !HORIZONS.includes(entry.horizon)||!positive(entry.base)||!finite(entry.pUp)||entry.pUp<0||entry.pUp>1||!positive(entry.target))throw Error('검증 가능한 실제 자료 예측만 기록합니다.');
  const key=[entry.symbol,entry.asOf,entry.model,entry.horizon,entry.target,entry.source].join('|');
  if(existing.some(x=>x.key===key))return existing;
  return [...existing,{...entry,key,loggedAt:Date.now()}].slice(-1000);
}
export function settleJournal(entries,data){
  const rows=data.bars,idx=new Map(rows.map((x,i)=>[x.date,i]));
  return entries.map(e=>{
    if(e.symbol!==data.symbol||e.source!==data.source||e.adjustment!==data.adjustment||data.kind!=='historical'||finite(e.actual))return e;
    const i=idx.get(e.asOf);
    if(i===undefined||!HORIZONS.includes(e.horizon)||Math.abs(rows[i].close/e.base-1)>1e-6)return e;
    const result=outcome(rows,i,e.horizon,e.target);
    if(!result)return e;
    // Logs created after the prediction period are historical replay, not prospective evidence.
    const prospective=sessionDate(e.loggedAt)===e.asOf && clock.format(e.loggedAt)>='16:15';
    return {...e,actual:result.r,actualTouch:result.touch,resolvedOn:rows[i+e.horizon].date,prospective};
  });
}
export function rankCandidates(datasets,opts={}){
  if(datasets.length>100)throw Error('한 번에 최대 100종목');
  const minPrice=opts.minPrice??5,minDollar=opts.minDollar??2e6;
  return datasets.map(d=>{
    const b=d.bars.at(-1),liq=d.bars.length>=20?mean(d.bars.slice(-20).map(x=>x.close*x.volume)):0;
    if(!b||b.close<minPrice||liq<minDollar)return null;
    const f=forecast(d.bars,d.benchmarkBars,opts);
    return f?{symbol:d.symbol,source:d.source,kind:d.kind,asOf:f.asOf,price:b.close,dollarVolume:liq,...f}:null;
  }).filter(Boolean).sort((a,b)=>b.pUp-a.pUp||b.mean-a.mean);
}
export function portfolioRisk(positions, cash=0){
  if(!finite(cash)||cash<0||!positions.length||new Set(positions.map(p=>p.symbol)).size!==positions.length||positions.some(p=>!validSymbol(p.symbol)||!positive(p.shares)||!p.bars.length))return null;
  const vals=positions.map(p=>p.shares*p.bars.at(-1).close),total=vals.reduce((s,x)=>s+x,cash);
  const dates=positions[0].bars.map(x=>x.date), maps=positions.map(p=>new Map(p.bars.map(x=>[x.date,x.close])));
  const shared=dates.filter(d=>maps.every(m=>m.has(d))).slice(-61);
  if(shared.length<21||positions.some(p=>p.bars.at(-1).date!==shared.at(-1)))return null;
  const history=shared.map(d=>cash+positions.reduce((s,p,j)=>s+maps[j].get(d)*p.shares,0));
  const changes=history.slice(1).map((x,i)=>pct(x,history[i]));
  let peak=history[0],dd=0;for(const v of history){peak=Math.max(peak,v);dd=Math.min(dd,pct(v,peak));}
  return {total,concentration:positions.map((p,i)=>({symbol:p.symbol,weight:vals[i]/total})),cashWeight:cash/total,
    vol:realizedVolatility(history,history.length-1),maxDrawdown:dd,stress5:changes.filter(x=>x<=-5).length,
    empirical5:quantile(changes,.05),sessions:changes.length,asOf:shared.at(-1)};
}
export function catalystScan(events,now=Date.now()){
  if(!Array.isArray(events)||events.length>1000)throw Error('이벤트 배열 최대 1,000개');
  const kinds=['earnings-guidance','major-contract-ma','regulation-litigation-policy','demand-backlog','analyst-consensus'];
  const seen=new Set();
  return events.filter(e=>{
    if(!e||!validSymbol(e.symbol)||!kinds.includes(e.kind)||!e.id||!urlOK(e.url)||!e.headline||e.material!==true||
      !finite(Date.parse(e.publishedAt))||Date.parse(e.publishedAt)>now||now-Date.parse(e.publishedAt)>7*86400000)return false;
    const key=[e.symbol,e.kind,e.id].join('|');
    if(seen.has(key))return false;seen.add(key);return true;
  }).sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt));
}
function sourced(x,now){return x&&validSymbol(x.symbol)&&urlOK(x.url)&&finite(Date.parse(x.asOf))&&Date.parse(x.asOf)<=now&&x.authorizedForAnalysis===true;}
export function optionsIntelligence(x,now=Date.now()){
  if(!sourced(x,now)||!Array.isArray(x.chain)||!x.chain.length||x.chain.length>20000)return null;
  const seen=new Set(), valid=x.chain.every(o=>{
    if(!o||!['call','put'].includes(o.type)||!validDate(o.expiry)||o.expiry<sessionDate(Date.parse(x.asOf))||!positive(o.strike)||
      !Number.isInteger(o.volume)||o.volume<0||!Number.isInteger(o.openInterest)||o.openInterest<0)return false;
    const key=[o.type,o.expiry,o.strike].join('|');if(seen.has(key))return false;seen.add(key);return true;
  });
  if(!valid)return null;
  const c=x.chain.filter(o=>o.type==='call'),p=x.chain.filter(o=>o.type==='put'),sum=(a,k)=>a.reduce((s,o)=>s+o[k],0);
  const iv=x.chain.filter(o=>positive(o.iv)&&o.iv<=10&&o.openInterest>0);
  const gammaRows=x.chain.filter(o=>finite(o.gamma)&&o.gamma>=0&&positive(o.multiplier)&&o.openInterest>0);
  const gamma=positive(x.underlyingPrice)&&gammaRows.length?gammaRows.reduce((s,o)=>s+o.gamma*o.openInterest*o.multiplier*x.underlyingPrice**2*.01,0):null;
  return {calls:sum(c,'volume'),puts:sum(p,'volume'),putCallVolume:sum(c,'volume')?sum(p,'volume')/sum(c,'volume'):null,
    putCallOI:sum(c,'openInterest')?sum(p,'openInterest')/sum(c,'openInterest'):null,
    weightedIV:iv.length?iv.reduce((s,o)=>s+o.iv*o.openInterest,0)/sum(iv,'openInterest')*100:null,ivCoverage:iv.length/x.chain.length,
    asOf:x.asOf,scope:x.scope??'제공 체인만',grossGammaPer1pct:gamma,gammaCoverage:gammaRows.length/x.chain.length,gamma:null};
}
export function orderFlow(x,now=Date.now()){
  if(!sourced(x,now)||!Array.isArray(x.trades)||!x.trades.length||x.trades.length>500000||
    !['feed-aggressor','unknown'].includes(x.sideMethod)||!x.venue||!finite(Date.parse(x.start))||Date.parse(x.start)>=Date.parse(x.asOf))return null;
  let buy=0,sell=0,unknown=0,pv=0,vol=0;
  for(const t of x.trades){
    if(!positive(t.price)||!positive(t.size)||!finite(t.timestamp)||t.timestamp<Date.parse(x.start)||t.timestamp>Date.parse(x.asOf))return null;
    vol+=t.size;pv+=t.size*t.price;
    if(x.sideMethod==='feed-aggressor'&&t.side==='buy')buy+=t.size;else if(x.sideMethod==='feed-aggressor'&&t.side==='sell')sell+=t.size;else unknown+=t.size;
  }
  const q=x.quote;
  const quoteImbalance=q&&positive(q.bid)&&positive(q.ask)&&q.ask>=q.bid&&positive(q.bidSize)&&positive(q.askSize)&&
    finite(q.timestamp)&&q.timestamp>=Date.parse(x.start)&&q.timestamp<=Date.parse(x.asOf)?(q.bidSize-q.askSize)/(q.bidSize+q.askSize):null;
  return {buy,sell,unknown,quoteImbalance,coverage:(buy+sell)/vol,imbalance:buy+sell&&(buy+sell)/vol>=.9?(buy-sell)/(buy+sell):null,vwap:pv/vol,volume:vol,venue:x.venue,asOf:x.asOf};
}
export function sentimentReview(x,now=Date.now()){
  if(!sourced(x,now))return null;
  const valid=(v,min,max)=>finite(v)&&v>=min&&v<=max?v:null;
  return {shortInterestPct:valid(x.shortInterestPct,0,1000),daysToCover:valid(x.daysToCover,0,1000),
    priorShortInterestPct:valid(x.priorShortInterestPct,0,1000),newsSentiment:valid(x.newsSentiment,-1,1),
    institutionalNetShares:finite(x.institutionalNetShares)?x.institutionalNetShares:null,
    asOf:x.asOf,source:x.url};
}
