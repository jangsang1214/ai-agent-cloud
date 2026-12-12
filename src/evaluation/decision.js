
import {nyClock} from '../daily/model.js';
const pos=x=>Number.isFinite(x)&&x>0;
const cents=x=>Math.round(x*100)/100;
const floor=x=>Math.floor(x*100)/100;
const ceil=x=>Math.ceil(x*100)/100;
const dateOK=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
export const PLAN_VERSION='daily-ote-v1';
// A historical, long-only limit-entry research scenario, never a live buy signal.
export function researchPlan(r){
 if(!r||r.question?.intent!=='entry'&&r.question?.intent!=='outlook'||r.status!=='positive'||r.zoneDirection!=='bull'||r.breakout?.direction!=='bull'||!r.breakout.retest||!Array.isArray(r.zone)||r.zone.length!==3||!r.zone.every(pos)||!r.zone.every((v,i)=>!i||v>=r.zone[i-1])||![r.price,r.support,r.resistance,r.metrics?.atrPct].every(pos))return null;
 const entry=cents(r.zone[1]),stop=floor(r.support-r.price*r.metrics.atrPct/100*.1),target=floor(r.resistance);
 if(!(stop>0&&stop<entry&&entry<target&&entry<=r.price&&r.price<target))return null;
 const downside=(entry-stop)/entry*100,upside=(target-entry)/entry*100,rr=(target-entry)/(entry-stop);
 if(downside<.5||downside>8||rr<2||r.price/entry-1>.15)return null;
 return {version:PLAN_VERSION,entry,stop,target,rr,upside,downside};
}
export function validPlan(p){
 return p?.version===PLAN_VERSION&&/^[A-Z][A-Z0-9.-]{0,9}$/.test(p.symbol)&&dateOK(p.asOf)&&dateOK(p.startDay)&&p.asOf<p.startDay&&['market-history','massive'].includes(p.source)&&['raw','split-adjusted','adjusted'].includes(p.adjustment)&&[p.entry,p.stop,p.target].every(pos)&&p.stop<p.entry&&p.entry<p.target&&(p.target-p.entry)/(p.entry-p.stop)>=2;
}
export function makeTracked(r,now=Date.now()){
 const p=researchPlan(r);if(!p)return null;
 const row={...p,symbol:r.question.symbol,asOf:r.asOf,startDay:nyClock(now).date,createdAt:new Date(now).toISOString(),source:r.source,adjustment:r.adjustment};
 return validPlan(row)?row:null;
}
// Daily OHLC does not resolve intrabar sequencing. Only completed sessions after
// the saved ET date count. No synthetic fills or realized returns.
export function verifyTracked(p,r){
 if(!validPlan(p)||r?.question?.symbol!==p.symbol||r.source!==p.source||r.adjustment!==p.adjustment||!Array.isArray(r.candles))return {state:'unresolved',days:0};
 const candles=r.candles;
 if(!candles.length||!candles.some(b=>b.date===p.asOf)||candles[0].date>p.startDay||candles.some((b,i)=>!dateOK(b.date)||![b.open,b.high,b.low,b.close].every(pos)||b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close)||i&&(b.date<=candles[i-1].date||Date.parse(b.date)-Date.parse(candles[i-1].date)>7*86400000)))return {state:'unresolved',days:0};
 let entered=false;
 const rows=candles.filter(b=>b.date>p.startDay).slice(0,5);
 const anchor=candles.findIndex(b=>b.date===p.asOf),last=rows.at(-1)?.date??p.asOf;
 // Refuse to score across large price discontinuities (potential corporate actions).
 for(let i=anchor+1;i<candles.length&&candles[i].date<=last;i++){const prev=candles[i-1],b=candles[i];if(b.open/prev.close<.65||b.open/prev.close>1.5||b.close/prev.close<.65||b.close/prev.close>1.5)return {state:'unresolved',days:0};}
 for(let i=0;i<rows.length;i++){
  const b=rows[i],days=i+1;
  if(!entered){
   if(b.low>p.entry)continue;
   if(b.open<=p.stop)return {state:'ambiguous',days,date:b.date};
   entered=true;
   if(b.low<=p.stop&&b.high>=p.target)return {state:'ambiguous',days,date:b.date};
   if(b.low<=p.stop)return {state:'stopped',days,date:b.date};
   if(b.high>=p.target)return {state:b.open<=p.entry?'target':'ambiguous',days,date:b.date};
  }else{
   if(b.open<=p.stop)return {state:'stopped',days,date:b.date};
   if(b.open>=p.target)return {state:'target',days,date:b.date};
   if(b.low<=p.stop&&b.high>=p.target)return {state:'ambiguous',days,date:b.date};
   if(b.low<=p.stop)return {state:'stopped',days,date:b.date};
   if(b.high>=p.target)return {state:'target',days,date:b.date};
  }
 }
 return {state:rows.length===5?(entered?'expired-open':'not-triggered'):(entered?'tracking':'waiting'),days:rows.length};
}
export const stateLabel={waiting:'진입 대기',tracking:'가격 도달 · 추적 중',target:'목표 도달',stopped:'손절 기준 도달',ambiguous:'순서 확인 불가',unresolved:'자료 부족', 'expired-open':'5거래일 종료 · 미청산','not-triggered':'5거래일 내 미진입'};
