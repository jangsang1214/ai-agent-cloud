import { atr, rsi, sma, deviationFromSma, volumeRatio, realizedVolatility, pctChange } from '../market/indicators.js';

const num = Number.isFinite;
const date = x => typeof x === 'number' ? x : Date.parse(x);
export const SKILLS = ['American Stock · 데이터·시장·실적', 'Day Trader · OTE·유동성·MSS/BOS·VP', 'Wall Street Agent Team · 7개 관점 교차검토', 'Trading Agent · 진입·리스크·알림'];
export const MODES = {
  qld: { symbol:'QLD', benchmark:'QQQ', title:'QLD · 나스닥 2배', checklist:['QQQ/NDX 추세 · NQ 선물 · SPY','SOXX/SMH · NVDA · AMD · 대형 기술주 상대강도','Fed · 국채금리 · DXY · VIX · 고용/물가','AI CAPEX · 데이터센터 정책 · 실적 일정','일일 2배 목표 · 변동성 복리 · 갭/낙폭 · 현금 여유'] },
  ionq: { symbol:'IONQ', benchmark:'QQQ', title:'IONQ · 성장/실적', checklist:['11월 5일 실적 및 이후 공식 공시 · 컨퍼런스콜','기존 사업 organic growth와 연결 매출 구분','연간 가이던스 · SkyWater 기여/통합 · RPO','실제 영업현금흐름 · 현금 runway · 조정 EBITDA(별도)','신주 · 인수대가 · 희석 · 계약과 매출 인식 구분'] },
  day: { symbol:'', benchmark:'QQQ', title:'미국주식 · 단타', checklist:['데이장/프리/정규/시간외 구분 · 갭 · 유동성','일봉/1h 방향 · 5–15m 실행 · 직전 피벗','OTE · sweep · displacement · MSS/BOS · retest','VWAP · 동일 경과 세션 RVOL · 실제 VP','재료 · 스프레드 · 이벤트 · 손익비 · 손실 한도'] },
  watch: { symbol:'', benchmark:'SPY', title:'6종목 · 이벤트 감시', checklist:['ETN · GOOGL · CEG · PWR · UNH · IONQ','신규 ±5% 일간 움직임 (동일 세션 비교)','실적/가이던스 · 계약/M&A · 규제/소송/정책','사업 수요/백로그 · 중대한 컨센서스 변경','동일 이벤트 중복 제외 · 확인된 신규 사건만'] }
};
export function alignedRS(bars,benchmark,lookback=20){const map=new Map(benchmark.map(b=>[b.timestamp,b.close]));const pairs=bars.filter(b=>map.has(b.timestamp));if(pairs.length<=lookback||pairs.at(-1).timestamp!==bars.at(-1).timestamp)return null;const a=pairs.at(-lookback-1),b=pairs.at(-1);return (b.close/a.close-map.get(b.timestamp)/map.get(a.timestamp))*100;}
export function metrics(bars,bench=[]){const c=bars.map(b=>b.close),price=c.at(-1);return {rsi:rsi(c),atr:atr(bars),sma20:sma(c,20),sma50:sma(c,50),dev:deviationFromSma(c,25),rvol:volumeRatio(bars),vol:realizedVolatility(c),rs:alignedRS(bars,bench),ret20:pctChange(c,20),drawdown:(price/Math.max(...c.slice(-60))-1)*100};}
export function sizeTrade({entry,stop,target,cash,reserved,riskBudget,slippage=0,fees=0}){if(![entry,stop,target,cash,reserved,riskBudget,slippage,fees].every(num)||Math.min(entry,stop,target)<=0||cash<0||reserved<0||riskBudget<0||slippage<0||slippage>=entry||fees<0||!(stop<entry&&entry<target))return null;const risk=entry-stop+2*slippage,available=Math.max(0,cash-reserved-fees),riskLeft=Math.max(0,riskBudget-fees);const qty=Math.max(0,Math.floor(Math.min(available/(entry+slippage),riskLeft/risk)));return {qty,cost:qty*(entry+slippage)+(qty?fees:0),maxPlannedLoss:qty*risk+(qty?fees:0),rr:(target-entry-2*slippage)/risk,remaining:cash-qty*(entry+slippage)-(qty?fees:0)};}
export function sessionAlertKey({symbol,sessionDate,session='regular',kind,eventId}){if(!symbol||!sessionDate||!kind||!eventId)throw Error('중복 확인용 사건 ID 필요');return [symbol,sessionDate,session,kind,eventId].join('|');}
export function thresholdEvent(bars,threshold=5){const last=bars.at(-1),prev=bars.at(-2);if(!prev||!last)return null;const change=(last.close/prev.close-1)*100;return Math.abs(change)+1e-9>=threshold?{change,time:last.timestamp,kind:'daily-price',eventId:'threshold-'+(change>0?'up':'down')}:null;}

// Explicit reported data rather than estimated acquisition-adjusted growth.
export function ionqReview(data,now=Date.now()) {
  if(!data||!data.source||!num(date(data.asOf))||date(data.asOf)>now||!data.period)return null;
  const n=k=>num(data[k])?data[k]:null;
  const old=n('priorGuidanceMid'), current=n('guidanceMid'), cash=n('cashAssets'), burn=n('quarterOperatingCashBurn'), shares=n('sharesOutstanding'), prior=n('priorSharesOutstanding');
  return {period:data.period,source:data.source,asOf:date(data.asOf),organic:n('organicGrowthPct'),platform:n('platformGrowthPct'),skywater:n('skyWaterRevenue'),rpo:n('rpo'),guidance:current,guidanceChange:old>0&&current!==null?(current/old-1)*100:null,ebitdaLoss:n('adjustedEbitdaLoss'),cash,burn,runway:cash>=0&&cash!==null&&burn>0?cash/burn:null,dilution:prior>0&&shares>0?(shares/prior-1)*100:null};
}
export function qldReview(data,daily,benchmark){
  const price=daily?.at(-1)?.close;const q=benchmark?.at(-1)?.close;const peak=benchmark?.length?Math.max(...benchmark.slice(-60).map(b=>b.close)):null;
  const level=num(data?.level)&&data.level>0?data.level:null;
  const drawdown=q&&peak?(q/peak-1)*100:null;
  return {level,touched:level!==null&&num(price)?price<=level:null,drawdown,stress:price&&[5,10,15].map(x=>({qqq:-x,qldIllustrative:price*(1-x*2/100)}))};
}
const EVENT_TYPES=['earnings-guidance','major-contract-ma','regulation-litigation-policy','demand-backlog','analyst-consensus'];
export function materialEvent(e,symbol,now=Date.now()){
  if(!e||e.symbol!==symbol||!EVENT_TYPES.includes(e.kind)||!e.eventId||!e.source||!e.whatChanged||!e.whyImportant||!['stronger','weaker','mixed'].includes(e.thesis)||!['buy-review','wait','reduce-review'].includes(e.action)||e.material!==true||!num(date(e.asOf))||date(e.asOf)>now||now-date(e.asOf)>7*86400000)return null;
  return {...e,time:date(e.asOf),session:'news'};
}
