import { evaluateStock } from '../evaluation/model.js';
import { dailySeries, forecast, walkForward } from '../quant/engine.js';

export const RESEARCH_COST_BPS=20;
export const RESEARCH_THRESHOLD=.6;
const day=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(t);
const jump=(a,b)=>[b.open/a.close,b.close/a.close].some(x=>x<.65||x>1.5);

// Use only the latest contiguous matched suffix. A discontinuity on either
// instrument ends the usable history, rather than joining two regimes.
export function matchedHistory(stock,benchmark,now=Date.now()){
  const a=dailySeries(stock.bars,now),b=dailySeries(benchmark.bars,now);
  let i=a.length-1,j=b.length-1;const own=[],peer=[];
  while(i>=0&&j>=0&&a[i].date===b[j].date&&a[i].volume>0&&b[j].volume>0){
    if(own.length&&(jump(a[i],own.at(-1))||jump(b[j],peer.at(-1))))break;
    if(own.length&&Date.parse(own.at(-1).date)-Date.parse(a[i].date)>7*86400000)break;
    own.push(a[i--]);peer.push(b[j--]);
  }
  return {bars:own.reverse(),benchmarkBars:peer.reverse(),excluded:Math.max(a.length,b.length)-own.length};
}
export function buildResearch(question,stock,benchmark,{horizon=1,target=5,now=Date.now()}={}){
  const evaluation=evaluateStock(question,stock,benchmark,{now});
  const history=matchedHistory(stock,benchmark,now);
  const opts={horizon,target,threshold:RESEARCH_THRESHOLD,costBps:RESEARCH_COST_BPS};
  const f=forecast(history.bars,history.benchmarkBars,opts),b=walkForward(history.bars,history.benchmarkBars,opts);
  const m=b?.performance;
  // Even passing this screen is research evidence only, not investability.
  const status=!f?'insufficient':!m||m.n<40?'weak':Number.isFinite(m.baselineBrier)&&m.brier<m.baselineBrier&&m.accuracy>.5?'relative-pass':'weak';
  return {evaluation,forecast:f,validation:b?{start:b.start,end:b.end,performance:m,net:b.net,maxDrawdown:b.maxDrawdown,winRate:b.winRate,trades:b.trades.length,buyHold:b.buyHold}:null,statStatus:status,
    scope:{sessions:history.bars.length,start:history.bars[0]?.date,end:history.bars.at(-1)?.date,excluded:history.excluded,source:stock.source,adjustment:stock.adjustment},options:opts};
}

export const evidenceKinds=[
  {kind:'filings',label:'SEC 공시'},
  {kind:'fundamentals',label:'SEC 재무'},
  {kind:'news',label:'종목 뉴스'},
  {kind:'macro',label:'미국 국채 금리'}
];
const safeUrl=x=>{try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}};
const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const validTime=(x,now)=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&Date.parse(x)<=now;
const numeric=x=>typeof x==='number'&&Number.isFinite(x);
export function verifyEvidence(kind,symbol,data,now=Date.now()){
  const today=day(now), allowed={filings:'SEC EDGAR',fundamentals:'SEC EDGAR',news:'Massive',macro:'US Treasury'};
  if(data?.kind!==kind||data.source!==allowed[kind]||!Array.isArray(data.items)||!validTime(data.retrievedAt,now+300000)||kind!=='macro'&&data.symbol!==symbol)throw Error('출처 또는 종목 검증 실패');
  let items=data.items.filter(x=>{
    if(!x||typeof x!=='object')return false;
    if(kind==='filings')return validDate(x.filingDate)&&x.filingDate<=today&&typeof x.form==='string'&&safeUrl(x.url);
    if(kind==='fundamentals')return validDate(x.end)&&validDate(x.filed)&&x.end<=today&&x.filed<=today&&numeric(x.value)&&['USD','shares'].includes(x.unit)&&typeof x.metric==='string';
    if(kind==='news')return validTime(x.publishedAt,now)&&typeof x.headline==='string'&&safeUrl(x.url);
    if(kind==='macro')return validDate(x.date)&&x.date<=today&&numeric(x.y2)&&numeric(x.y10);
    return false;
  });
  if(kind==='filings')items.sort((a,b)=>b.filingDate.localeCompare(a.filingDate));
  if(kind==='news')items.sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt));
  if(kind==='macro')items.sort((a,b)=>b.date.localeCompare(a.date));
  return {kind,source:data.source,items:items.slice(0,25),url:safeUrl(data.url),retrievedAt:data.retrievedAt};
}

export const sourceLinks=symbol=>[
  ...(symbol==='IONQ'?[['IonQ 투자자 관계','https://investors.ionq.com/']]:[]),
  ...(symbol==='QLD'?[['QLD 운용사','https://www.proshares.com/our-etfs/leveraged-and-inverse/qld']]:[]),
  ['SEC EDGAR','https://www.sec.gov/edgar/search/'],
  ['연준 일정','https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm'],
  ['미국 경제지표 일정','https://www.bls.gov/schedule/']
];
export function researchChecklist(symbol){
  const common=['실적·가이던스 상향/하향','계약·M&A·규제·소송·정책','핵심 수요·백로그·컨센서스 변화'];
  if(symbol==='IONQ')return ['11월 5일 실적 원문 및 컨퍼런스콜','유기적 성장과 연간 매출 가이던스','SkyWater 통합 및 인수 기여 구분','영업현금흐름·현금 소진과 추가 희석',...common];
  if(symbol==='QLD')return ['QQQ 및 반도체·기술주 흐름','국채금리·연준·고용·물가 일정','일일 2배 레버리지·변동성 복리·갭 위험'];
  return common;
}
