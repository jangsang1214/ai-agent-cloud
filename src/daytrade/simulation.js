// Fixed, deliberately simple historical replay. No learned weights, no future data in
// candidate selection, no simulated fill if the session is not present in every series.
import {evaluateStock} from '../evaluation/model.js';
import {matchedHistory} from '../research/model.js';
import {clamp} from '../market/indicators.js';
import {sessionFeatures} from './model.js';

export const REPLAY_RULE=Object.freeze({id:'one-stock-next-session-v1',costPct:.2,stressCosts:[.5,1],minRelative:0,minVolume:1.1,maxATR:10,minMarket5:-3,minTrades:20});
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const pct=(a,b)=>(a/b-1)*100;

export function replayRank(feature){
 if(!feature)return null;
 const [,, , , , , ,market5]=feature.x;
 const momentum=feature.x[1];
 const score=Math.round(clamp(50+feature.rs*2)*.45+clamp(50+momentum*4)*.25+clamp(40+feature.vol*20)*.20+clamp(100-feature.atr*8)*.10);
 const reasons=[];
 if(feature.rs<=REPLAY_RULE.minRelative)reasons.push('QQQ 대비 20일 상대강도 양수 아님');
 if(momentum<=0)reasons.push('5일 모멘텀 양수 아님');
 if(feature.vol<REPLAY_RULE.minVolume)reasons.push('거래량 1.10배 미만');
 if(feature.atr>REPLAY_RULE.maxATR)reasons.push('ATR 10% 초과');
 if(market5<REPLAY_RULE.minMarket5)reasons.push('QQQ 5일 시장 급락');
 return {score,eligible:!reasons.length,reasons,price:feature.price,rs:feature.rs,vol:feature.vol,atr:feature.atr,momentum,market5,high:feature.high,low:feature.low};
}

export function prepareReplay(question,stock,benchmark,now=Date.now()){
 if(question.benchmark!=='QQQ')throw Error('비교 기준 QQQ 필요');
 evaluateStock(question,stock,benchmark,{now}); // strict source/date/alignment validation
 const {bars:a,benchmarkBars:b}=matchedHistory(stock,benchmark,now);
 const frames=[];
 for(let i=20;i<a.length;i++){
   const signal=sessionFeatures(a,b,i);
   const next=a[i+1],peer=b[i+1];
   frames.push({date:a[i].date,rank:replayRank(signal),next:next?{date:next.date,open:next.open,close:next.close,high:next.high,low:next.low,benchmarkOpen:peer.open,benchmarkClose:peer.close}:null});
 }
 return {symbol:question.symbol,name:question.name,source:stock.source,adjustment:stock.adjustment,asOf:stock.asOf,frames};
}
const rankCompare=(a,b)=>Number(b.rank.eligible)-Number(a.rank.eligible)||b.rank.score-a.rank.score||a.symbol.localeCompare(b.symbol);
function summarize(trades,costPct=REPLAY_RULE.costPct){
 const net=trades.map(t=>t.grossPct-costPct),base=trades.map(t=>t.benchmarkPct-costPct);
 let total=0,peak=0,drawdown=0;
 for(const t of trades){total+=t.exit-t.entry-t.entry*costPct/100;peak=Math.max(peak,total);drawdown=Math.max(drawdown,peak-total);}
 return {trades:trades.length,meanPct:mean(net),benchmarkMeanPct:mean(base),winRate:net.length?net.filter(x=>x>0).length/net.length:null,pnlUsd:total,drawdownUsd:drawdown,worstPct:net.length?Math.min(...net):null};
}
function replay(series){
 const maps=series.map(s=>new Map(s.frames.map(f=>[f.date,f])));
 const common=series[0].frames.map(f=>f.date).filter(d=>maps.every(m=>m.has(d)));
 const transactions=[],sessions=[];
 for(const date of common){
   const entries=series.map((s,i)=>({symbol:s.symbol,name:s.name,frame:maps[i].get(date)}));
   const target=entries[0].frame.next?.date;
   // Historical gaps or different target sessions make a session incomparable.
   if(!target||!entries.every(x=>x.frame.next?.date===target&&target>date))continue;
   sessions.push(target);
   const possible=entries.filter(x=>x.frame.rank?.eligible).map(x=>({...x,rank:x.frame.rank})).sort(rankCompare);
   if(!possible.length)continue;
   const pick=possible[0],bar=pick.frame.next;
   const entry=bar.open,exit=bar.close;
   transactions.push({symbol:pick.symbol,signalDate:date,date:target,score:pick.rank.score,entry,exit,grossPct:pct(exit,entry),benchmarkPct:pct(bar.benchmarkClose,bar.benchmarkOpen)});
 }
 const stats=summarize(transactions),last20=summarize(transactions.filter(t=>sessions.slice(-20).includes(t.date)));
 const holdDays=sessions.slice(Math.floor(sessions.length*.65));
 const holdout={sessions:holdDays.length,...summarize(transactions.filter(t=>holdDays.includes(t.date)))};
 const stress=REPLAY_RULE.stressCosts.map(costPct=>({costPct,...summarize(transactions,costPct)}));
 return {...stats,sessions:sessions.length,start:sessions[0]??null,end:sessions.at(-1)??null,last20,holdout,stress,transactions};
}

export function simulateDaySelection(series,{requested=series.length}={}){
 if(!series.length)throw Error('동일 출처·기준일 실제 일봉이 필요합니다.');
 const initial=series[0];
 if(series.some(s=>s.source!==initial.source||s.adjustment!==initial.adjustment||s.asOf!==initial.asOf||!s.frames.length)||new Set(series.map(s=>s.symbol)).size!==series.length)throw Error('종목별 데이터 출처·조정·기준일 불일치');
 const latest=series.filter(s=>s.frames.at(-1)?.date===s.asOf&&s.frames.at(-1)?.rank).map(s=>({symbol:s.symbol,name:s.name,rank:s.frames.at(-1).rank})).sort(rankCompare);
 const candidate=latest[0]??null;
 const group=replay(series),single=candidate?replay(series.filter(s=>s.symbol===candidate.symbol)):null;
 const flags=[
  {check:'비교 범위',pass:series.length===requested&&series.length>=4,detail:series.length+'/'+requested+'종목 · 최소 4종목; 전체 시장 아님'},
  {check:'표본 크기',pass:group.trades>=REPLAY_RULE.minTrades,detail:group.trades+'건 / 최소 '+REPLAY_RULE.minTrades+'건'},
  {check:'QQQ 같은 날 비교',pass:group.meanPct>0&&group.meanPct>group.benchmarkMeanPct,detail:'해당 거래일 시가~종가 비용 차감 평균 비교'},
  {check:'비용 스트레스',pass:group.stress[0].meanPct>0&&group.stress[1].meanPct>0,detail:'왕복 0.50% 및 1.00% 모두 양수 필요'},
  {check:'최근 20세션',pass:group.last20.trades>=5&&group.last20.meanPct>0,detail:group.last20.trades+'건 · 최소 5건, 순수익 평균 양수'},
  {check:'선택 편향',pass:false,detail:'현재 보이는 종목 목록과 현재 후보 자체의 과거 재현은 사후 선택·생존편향 가능'},
  {check:'장중·뉴스 검증',pass:false,detail:'완료 일봉만 사용, 프리마켓·VWAP·MSS/BOS·리테스트·실제 VP·공시 부재, 주문 근거 아님'}
 ];
 const basicPass=flags.slice(0,5).every(x=>x.pass)&&group.holdout.trades>=10&&group.holdout.meanPct>0&&group.holdout.meanPct>group.holdout.benchmarkMeanPct;
 return {id:REPLAY_RULE.id,asOf:initial.asOf,source:initial.source,adjustment:initial.adjustment,requested,received:series.length,candidate,group,single,flags,basicPass};
}
