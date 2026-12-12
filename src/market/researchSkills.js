export const profiles = {
  QLD: { benchmark:'QQQ', label:'나스닥 2배 ETF', focus:'QQQ 추세·반도체 강도·국채금리·연준/고용/물가 일정. 일일 2배 목표, 복리 경로·갭·낙폭 위험을 별도로 평가.',
    sources:[['ProShares','https://www.proshares.com/our-etfs/leveraged-and-inverse/qld'],['Federal Reserve','https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm'],['BLS','https://www.bls.gov/schedule/']] },
  IONQ: { benchmark:'QTUM', label:'양자컴퓨팅 성장주', focus:'실적·가이던스·현금소진·희석·밸류에이션. 계약/수주 금액을 인식 매출과 구분. QQQ와 양자 섹터 대비 상대강도, 실적 갭 위험을 별도로 평가.',
    sources:[['IonQ IR','https://investors.ionq.com/'],['SEC EDGAR','https://www.sec.gov/edgar/search/'],['Federal Reserve','https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm']] },
  WATCH: { benchmark:'SPY', label:'6종목 이벤트 감시', focus:'ETN · GOOGL · CEG · PWR · UNH · IONQ. 일간 ±5%, 실적/가이던스, 계약/M&A, 규제/소송/정책, 수요/백로그 및 컨센서스 변화의 신규 확인.', sources:[['SEC EDGAR','https://www.sec.gov/edgar/search/']] },
  DAY: { benchmark:'QQQ', label:'단타 구조 분석', focus:'일봉·1시간봉·5/15분봉을 분리. 스윕→종가 구조 돌파→리테스트→VWAP·동일 시각 거래량·상대강도 확인. 틱이 없으면 실제 VP는 표시하지 않음.', sources:[] }
};

const finite = Number.isFinite;
const pos = (v) => finite(v) && v > 0;
const etFmt = new Intl.DateTimeFormat('en-CA', { timeZone:'America/New_York', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
export const nyParts = (ms) => Object.fromEntries(etFmt.formatToParts(ms).map(p=>[p.type,p.value]));
const dayKey = (ms) => { const p=nyParts(ms); return p.year+'-'+p.month+'-'+p.day; };
const minute = (ms) => { const p=nyParts(ms); return Number(p.hour)*60+Number(p.minute); };
const barSize = { '1h':60, '5m':5, '15m':15 };
const sessionBounds = { pre:[240,570], regular:[570,960], post:[960,1200], overnight:[1200,240] };
const inSession = (t,s) => {
  if (!Object.hasOwn(sessionBounds,s)) return false;
  const [a,b]=sessionBounds[s], m=minute(t);
  return a<b ? m>=a && m<b : m>=a || m<b;
};
const sessionKey = (t,s) => dayKey(s==='overnight' && minute(t)<240 ? t-12*3600000:t);

export function closedBars(raw, asOf, tf) {
  const minutes=barSize[tf];
  if (!Array.isArray(raw) || !minutes || !finite(asOf)) return [];
  const unique=new Map();
  for (const b of raw) {
    if (!b || b.closed!==true || !Number.isSafeInteger(b.timestamp) || b.timestamp<946684800000 || b.timestamp+minutes*60000>asOf) continue;
    if (![b.open,b.high,b.low,b.close].every(pos) || !finite(b.volume) || b.volume<0 ||
        b.high<Math.max(b.open,b.close) || b.low>Math.min(b.open,b.close)) continue;
    if (unique.has(b.timestamp)) unique.set(b.timestamp,null);
    else unique.set(b.timestamp,b);
  }
  return [...unique.values()].filter(Boolean).sort((a,b)=>a.timestamp-b.timestamp);
}

export function pivots(bars) {
  const output=[];
  for (let i=2;i<bars.length-2;i++) {
    const b=bars[i], n=[bars[i-2],bars[i-1],bars[i+1],bars[i+2]];
    const hi=n.every(x=>x.high<b.high), lo=n.every(x=>x.low>b.low);
    if (hi&&lo) continue;
    if (hi) output.push({ i, type:'high', price:b.high, time:b.timestamp, confirmed:i+2 });
    if (lo) output.push({ i, type:'low', price:b.low, time:b.timestamp, confirmed:i+2 });
  }
  return output;
}
export function ote(low, high, direction) {
  const d=high-low;
  if (!pos(low)||!pos(high)||d<=0) return null;
  return direction==='bull' ? [high-.79*d,high-.705*d,high-.62*d] :
    direction==='bear' ? [low+.62*d,low+.705*d,low+.79*d] : null;
}

export function structure(bars) {
  const p=pivots(bars);
  const last=p.at(-1);
  const prev=last && p.findLast(x=>x.i<last.i && x.type!==last.type);
  const leg=last && prev ? {
    low:last.type==='low'?last:prev, high:last.type==='high'?last:prev,
    direction:last.type==='high'?'bull':'bear'
  }:null;
  if (leg) leg.zone=ote(leg.low.price,leg.high.price,leg.direction);
  let sweep=null, breakout=null;
  for (let i=Math.max(4,bars.length-18);i<bars.length;i++) {
    const b=bars[i], before=p.filter(x=>x.confirmed<i);
    const hi=before.findLast(x=>x.type==='high'), lo=before.findLast(x=>x.type==='low');
    const prior=bars[i-1];
    if (lo && b.low<lo.price && b.close>lo.price) sweep={direction:'bull',i,level:lo.price,worst:b.low};
    if (hi && b.high>hi.price && b.close<hi.price) sweep={direction:'bear',i,level:hi.price,worst:b.high};
    const sample=bars.slice(Math.max(0,i-10),i);
    const body=sample.reduce((sum,x)=>sum+Math.abs(x.close-x.open),0)/sample.length;
    if (body>0 && Math.abs(b.close-b.open)>=body*1.25) {
      const direction=hi && prior.close<=hi.price && b.close>hi.price && b.close>b.open ? 'bull' :
        lo && prior.close>=lo.price && b.close<lo.price && b.close<b.open ? 'bear':null;
      if (direction) {
        const level=direction==='bull'?hi.price:lo.price;
        const oldHi=before.filter(x=>x.type==='high').slice(-2);
        const oldLo=before.filter(x=>x.type==='low').slice(-2);
        const oldTrend=oldHi.length===2 && oldLo.length===2
          ? oldHi[1].price>oldHi[0].price && oldLo[1].price>oldLo[0].price ? 'bull'
            : oldHi[1].price<oldHi[0].price && oldLo[1].price<oldLo[0].price ? 'bear':null:null;
        breakout={ direction, i, level, kind:oldTrend ? oldTrend===direction?'BOS':'MSS':'구조 돌파(이전 추세 불명)', retest:false, failed:false };
      }
    }
    if (breakout && i>breakout.i) {
      const {direction,level}=breakout, tolerance=level*.0025;
      if (direction==='bull'?b.close<level-tolerance:b.close>level+tolerance) breakout.failed=true;
      if (!breakout.failed && b.low<=level+tolerance && b.high>=level-tolerance &&
          (direction==='bull'?b.close>=level:b.close<=level)) { breakout.retest=true; breakout.retestIndex=i; }
    }
  }
  const h=p.filter(x=>x.type==='high').slice(-2), l=p.filter(x=>x.type==='low').slice(-2);
  const trend=h.length===2&&l.length===2 ? (h[1].price>h[0].price&&l[1].price>l[0].price ? 'bull' : h[1].price<h[0].price&&l[1].price<l[0].price ? 'bear' : null):null;
  return { leg,sweep,breakout,pivots:p,trend };
}

export function volumeProfile(prints, { binWidth, start, end }={}) {
  if (!Array.isArray(prints)||prints.length>500000||!pos(binWidth)||!finite(start)||!finite(end)||start>=end) return null;
  const bins=new Map();
  let volume=0, dollars=0, min=Infinity,max=-Infinity;
  for (const p of prints) {
    if (!p || !pos(p.price) || !pos(p.size) || !Number.isSafeInteger(p.timestamp)) return null;
    if (p.timestamp<start||p.timestamp>=end) continue;
    const k=Math.floor(p.price/binWidth+1e-9);
    if (!Number.isSafeInteger(k)) return null;
    bins.set(k,(bins.get(k)||0)+p.size);
    min=Math.min(k,min); max=Math.max(k,max);
    volume+=p.size; dollars+=p.price*p.size;
  }
  if (!pos(volume)||!finite(dollars)||max-min>10000) return null;
  const vol=(i)=>bins.get(i)||0;
  const sorted=[...bins.keys()].sort((a,b)=>vol(b)-vol(a)||a-b);
  const poc=sorted[0];
  let lo=poc,hi=poc,total=vol(poc);
  while (total<volume*.7 && (lo>min || hi<max)) {
    if (lo>min && (hi>=max || vol(lo-1)>=vol(hi+1))) total+=vol(--lo);
    else total+=vol(++hi);
  }
  const center=(k)=>(k+.5)*binWidth;
  const nodes=[...bins.keys()].filter(k=>k>min&&k<max);
  return { poc:center(poc), val:lo*binWidth, vah:(hi+1)*binWidth, coverage:total/volume,
    hvn:nodes.filter(k=>vol(k)>vol(k-1)&&vol(k)>vol(k+1)).sort((a,b)=>vol(b)-vol(a)||a-b).slice(0,3).map(center),
    lvn:nodes.filter(k=>vol(k)<vol(k-1)&&vol(k)<vol(k+1)).sort((a,b)=>vol(a)-vol(b)||a-b).slice(0,3).map(center),
    vwap:dollars/volume, volume };
}

function relativeVolume(bars, last, session, tf) {
  const buckets=new Map(), key=sessionKey(last.timestamp,session), clock=minute(last.timestamp);
  const offset=(m)=>session==='overnight' && m<240?m+1440:m;
  const start=sessionBounds[session][0];
  const expected=Math.floor((offset(clock)-start)/barSize[tf])+1;
  for (const b of bars) if (inSession(b.timestamp,session) && offset(minute(b.timestamp))<=offset(clock)) {
    const k=sessionKey(b.timestamp,session), arr=buckets.get(k)||[];
    arr.push(b); buckets.set(k,arr);
  }
  const comparable=(arr)=>arr?.length===expected && minute(arr[0].timestamp)===start &&
    arr.every((b,i)=>!i || b.timestamp-arr[i-1].timestamp===barSize[tf]*60000);
  const previous=[...buckets].filter(([k,v])=>k<key && comparable(v)).slice(-20);
  if (previous.length<20||!comparable(buckets.get(key))) return null;
  const sum=(arr)=>arr.reduce((s,b)=>s+b.volume,0);
  const mean=previous.reduce((s,[,arr])=>s+sum(arr),0)/20;
  return pos(mean)?sum(buckets.get(key))/mean:null;
}

function relativeStrength(bars, benchmark, key, last, session) {
  const same=(b)=>sessionKey(b.timestamp,session)===key&&inSession(b.timestamp,session)&&b.timestamp<=last.timestamp;
  const a=bars.filter(same), b=benchmark.filter(same);
  if (a.length<2||b.length<2||a[0].timestamp!==b[0].timestamp||a.at(-1).timestamp!==b.at(-1).timestamp) return null;
  return ((a.at(-1).close/a[0].open)-(b.at(-1).close/b[0].open))*100;
}
const officialHosts=['sec.gov','federalreserve.gov','bls.gov','bea.gov','treasury.gov','proshares.com','ionq.com','fred.stlouisfed.org'];
export function evidence(input, asOf) {
  if(!Array.isArray(input)) return [];
  return input.slice(0,30).filter(x=>{
    try {
      const host=new URL(x.url);
      return host.protocol==='https:' && officialHosts.some(h=>host.hostname===h||host.hostname.endsWith('.'+h)) &&
        ['macro','fundamentals','flow','bull','bear','risk'].includes(x.role) && typeof x.note==='string' && !!x.note.trim() &&
        Number.isSafeInteger(x.publishedAt) && x.publishedAt<=asOf;
    } catch { return false; }
  }).map(x=>({role:x.role,note:x.note.slice(0,400),url:x.url,publishedAt:x.publishedAt,
    eventAt:Number.isSafeInteger(x.eventAt)?x.eventAt:null, material:x.material===true}));
}
export function sizeLong({entry,invalidation,riskUsd,cashUsd,reservedUsd=0,slippageUsd=0}) {
  if (![entry,invalidation,riskUsd,cashUsd].every(pos)||entry<=invalidation||
      !finite(reservedUsd)||reservedUsd<0||!finite(slippageUsd)||slippageUsd<0) return null;
  return Math.max(0,Math.min(Math.floor(riskUsd/(entry-invalidation+slippageUsd)),Math.floor((cashUsd-reservedUsd)/(entry+slippageUsd))));
}

export function analyzeResearch(input={}, now=Date.now()) {
  const blockers=[];
  const invalid=(flag,msg)=>{if(flag) blockers.push(msg);};
  const tf=['5m','15m'].includes(input.timeframe)?input.timeframe:null;
  const asOf=input.asOf, session=input.session, validSession=Object.hasOwn(sessionBounds,session);
  const historical=!finite(asOf)||now-asOf>15*60000;
  const validProvenance=typeof input.source==='string'&&!!input.source.trim()&&input.instrumentCurrency==='USD'&&
    typeof input.exchange==='string'&&!!input.exchange.trim()&&['raw','split-adjusted'].includes(input.adjustment)&&input.authorizedForAnalysis===true;
  invalid(!validProvenance,'데이터 출처·거래소·USD·수정 여부·이용 권한 확인');
  invalid(!tf||!validSession||!finite(asOf)||asOf>now,'종료 시각과 세션·봉 주기 확인');
  invalid(historical,'과거 스냅샷: 현재 진입 신호 아님');
  invalid(!finite(input.delayMinutes)||input.delayMinutes<0||input.delayMinutes>5,'지연 5분 이하 확인');
  if (!validProvenance||!tf||!validSession||!finite(asOf)||asOf>now) return {state:'unavailable',blockers,notes:[]};
  const eligible=closedBars(input.bars,asOf,tf).filter(b=>inSession(b.timestamp,session));
  const last=eligible.at(-1);
  const hour=closedBars(input.hourlyBars,asOf,'1h');
  const notes=evidence(input.evidence,asOf);
  if(!last) return {state:'unavailable',blockers:[...blockers,'확정된 세션 봉 없음'],notes};
  const key=sessionKey(asOf,session);
  const current=eligible.filter(b=>sessionKey(b.timestamp,session)===key);
  invalid(sessionKey(last.timestamp,session)!==key || asOf-last.timestamp>(barSize[tf]+Math.min(5,input.delayMinutes||0)+3)*60000,'최근 마감 봉이 부족하거나 세션 불일치');
  const active=inSession(asOf,session);
  invalid(!active,'선택한 세션 진행 중 아님');
  invalid(input.sessionScheduleVerified!==true,'거래일·휴장·조기 폐장 및 세션 일정 확인');
  invalid(current.length<8,'같은 세션 확정 봉 8개 이상 필요');
  invalid(hour.length<15 || asOf-hour.at(-1)?.timestamp>3*3600000,'최신 1시간봉 근거 부족');
  const intraday=structure(current), hourly=structure(hour);
  const vp=input.tradeCoverage==='complete' && typeof input.tradeVenue==='string' && !!input.tradeVenue.trim() &&
    input.tradeFiltering==='eligible-corrected' && input.tradeAdjustment===input.adjustment &&
    current.length && minute(current[0].timestamp)===sessionBounds[session][0] &&
    finite(input.tradeStart)&&finite(input.tradeEnd)&&input.tradeStart<=current[0].timestamp &&
    input.tradeEnd>=last.timestamp+barSize[tf]*60000
    ? volumeProfile(input.trades,{binWidth:input.binWidth,start:current[0].timestamp,end:last.timestamp+barSize[tf]*60000}):null;
  const vwap=vp?.vwap??null;
  const rvol=relativeVolume(eligible,last,session,tf);
  const bench=closedBars(input.benchmarkBars,asOf,tf);
  const rs=relativeStrength(eligible,bench,key,last,session);
  invalid(vwap===null,'세션 VWAP·실제 VP: 검증된 체결 데이터 없음');
  invalid(rvol===null||rvol<1.1,'같은 경과 시각 20세션 대비 거래량 1.10배 확인');
  invalid(rs===null||rs<=0,'같은 세션 벤치마크 대비 양의 상대강도 확인');
  const b=intraday.breakout,s=intraday.sweep;
  const sequence=b?.direction==='bull'&&['BOS','MSS'].includes(b.kind)&&!b.failed&&b.retest&&s?.direction==='bull'&&s.i<b.i;
  invalid(!sequence,'저점 스윕 → 상승 종가 돌파 → 리테스트 유지 확인');
  const zone=intraday.leg?.direction==='bull'?intraday.leg.zone:null;
  invalid(!zone||!vp||Math.max(zone[0],vp.val)>Math.min(zone[2],vp.vah),'확정 상승 OTE와 실제 70% VP 가치영역 교집합 확인');
  invalid(hourly.trend!=='bull','확정 1시간 상승 구조 확인');
  invalid(vwap===null||last.close<=vwap,'세션 VWAP 위 종가 확인');
  invalid(!['macro','fundamentals','flow','bull','bear','risk'].every(role=>notes.some(x=>x.role===role&&asOf-x.publishedAt<7*86400000)),'거시·기업·수급·강세·약세·리스크 최신 근거 입력');
  invalid(notes.some(x=>x.material&&x.eventAt!==null&&Math.abs(x.eventAt-asOf)<=30*60000),'중요 일정 전후 30분: 변동성 확인');
  const invalidation=sequence?Math.min(s.worst,current[b.retestIndex].low):null;
  const target=sequence?intraday.pivots.filter(x=>x.type==='high'&&x.price>last.close&&x.confirmed<b.i).map(x=>x.price).sort((a,c)=>a-c)[0]??null:null;
  const rr=pos(invalidation)&&target!==null&&last.close>invalidation?(target-last.close)/(last.close-invalidation):null;
  invalid(rr===null||rr<1.5,'이전 구조 목표와 최소 손익비 1.5 확인');
  return {state:blockers.length?'review':'conditional',blockers,historical,last,session,intraday,hourly,vp,vwap,rvol,rs,notes,
    risk:rr===null?null:{reference:last.close,invalidation,target,rr}, negative:intraday.breakout?.direction==='bear'&&!intraday.breakout.failed};
}
