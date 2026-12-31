import {structure,nyParts} from '../market/researchSkills.js';
const positive=v=>Number.isFinite(v)&&v>0;
export const INTRADAY_RULE=Object.freeze({id:'sweep-retest-v1',roundTripPct:.2,stopMaxPct:3,rewardR:2,rvolMin:1.1,stress:[.5,1]});
const day=t=>{const p=nyParts(t);return p.year+'-'+p.month+'-'+p.day;};
const clock=t=>{const p=nyParts(t);return Number(p.hour)*60+Number(p.minute);};
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const complete=(b,m)=>b.length===390/m&&clock(b[0].timestamp)===570&&clock(b.at(-1).timestamp)===960-m&&b.every((x,i)=>!i||x.timestamp-b[i-1].timestamp===m*60000);
const contiguous=(a,m)=>a.length>0&&clock(a[0].timestamp)===570&&a.every((x,i)=>!i||x.timestamp-a[i-1].timestamp===m*60000);
const sum=(a,k)=>a.reduce((s,b)=>s+b[k],0);
export function validateSeries(x,symbol,date,minutes,mode,now=Date.now()){
 if(x?.kind!=='intraday-series'||x.symbol!==symbol||x.date!==date||x.minutes!==minutes||x.mode!==mode||x.adjustment!=='split-adjusted'||!['Massive EOD historical','Alpaca historical SIP','Alpaca IEX'].includes(x.source)||mode==='current'&&x.source!=='Alpaca IEX'||!Number.isFinite(Date.parse(x.retrievedAt))||Date.parse(x.retrievedAt)>now+5000||!Array.isArray(x.bars)||!x.bars.length)throw Error('분봉 출처·기준일·주기 불일치');
 if(x.bars.some((b,i)=>!Number.isSafeInteger(b.timestamp)||b.timestamp+minutes*60000>now||day(b.timestamp)>date||b.closed!==true||!([b.open,b.high,b.low,b.close,b.volume].every(positive))||b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close)||i&&b.timestamp<=x.bars[i-1].timestamp))throw Error('마감 봉 검증 실패');
 return x;
}
function sessions(x){const map=new Map();for(const b of x.bars){if(clock(b.timestamp)<570||clock(b.timestamp)+x.minutes>960)continue;const d=day(b.timestamp);if(!map.has(d))map.set(d,[]);map.get(d).push(b);}return map;}
function vwap(b){return b.length&&b.every(x=>positive(x.vwap)&&x.vwap>=x.low-1e-6&&x.vwap<=x.high+1e-6)?b.reduce((s,x)=>s+x.vwap*x.volume,0)/sum(b,'volume'):null;}
function elapsedVolume(prefix,prior,m){if(prior.length<20||!contiguous(prefix,m))return null;const valid=prior.slice(-20).filter(x=>complete(x,m)&&x.length>=prefix.length);if(valid.length!==20)return null;const base=mean(valid.map(x=>sum(x.slice(0,prefix.length),'volume')));return positive(base)?sum(prefix,'volume')/base:null;}
function hourlyBars(rows,m){const count=60/m,out=[];for(let i=0;i+count<=rows.length;i+=count){const a=rows.slice(i,i+count);if(!a.every((b,j)=>!j||b.timestamp-a[j-1].timestamp===m*60000))continue;out.push({timestamp:a[0].timestamp,open:a[0].open,close:a.at(-1).close,high:Math.max(...a.map(b=>b.high)),low:Math.min(...a.map(b=>b.low)),volume:sum(a,'volume')});}return out;}
function evaluate(prefix,peer,prior,m){
 const st=structure(prefix),last=prefix.at(-1),vw=vwap(prefix),rv=elapsedVolume(prefix,prior,m),rs=peer.length===prefix.length&&prefix.every((b,i)=>b.timestamp===peer[i].timestamp)?100*(last.close/prefix[0].open-peer.at(-1).close/peer[0].open):null;
 const b=st.breakout,s=st.sweep,z=st.leg?.direction==='bull'?st.leg.zone:null;
 const sequence=!!(s?.direction==='bull'&&b?.direction==='bull'&&['BOS','MSS'].includes(b.kind)&&!b.failed&&b.retest&&s.i<b.i&&b.retestIndex===prefix.length-1);
 const hourly=structure([...prior.slice(-5).flatMap(a=>hourlyBars(a,m)),...hourlyBars(prefix,m)]);
 const oteTouch=!!(z&&last.low<=z[2]&&last.high>=z[0]);
 const stop=sequence?Math.min(s.worst,prefix[b.retestIndex].low):null;
 const checks=[['연속 마감 봉 8개 이상',prefix.length>=8&&contiguous(prefix,m)],['저점 스윕 → 상승 MSS/BOS → 이번 봉 리테스트',sequence],['확정 상승 OTE 리테스트 봉 접촉',oteTouch],['완료 1시간봉 상승 구조',hourly.trend==='bull'],['제공사 집계 VWAP 위 종가',vw!==null&&last.close>vw],['20세션 동일 경과 RVOL ≥1.1',rv!==null&&rv>=INTRADAY_RULE.rvolMin],['QQQ 대비 양의 장중 상대강도',rs!==null&&rs>0],['손절 거리 0~3%',positive(stop)&&last.close>stop&&(last.close/stop-1)*100<=INTRADAY_RULE.stopMaxPct]];
 return {ok:checks.every(x=>x[1]),checks,structure:st,hourly,stop,zone:z,vwap:vw,rvol:rv,rs,last};
}
// Next-bar fills; same-bar stop/target are ambiguous and resolved at stop.
export function replayTrade(bars,index,stop,cost=INTRADAY_RULE.roundTripPct){
 const first=bars[index+1];if(!first||!positive(stop)||first.open<=stop||(first.open/stop-1)*100>INTRADAY_RULE.stopMaxPct)return null;
 const entry=first.open,target=entry+INTRADAY_RULE.rewardR*(entry-stop);let exit=bars.at(-1).close,reason='session-close',at=bars.at(-1).timestamp;
 for(let i=index+1;i<bars.length;i++){const b=bars[i];if(b.open<=stop){exit=b.open;reason='gap-stop';at=b.timestamp;break;}if(b.open>=target){exit=target;reason='target';at=b.timestamp;break;}if(b.low<=stop){exit=stop;reason=b.high>=target?'ambiguous-stop-first':'stop';at=b.timestamp;break;}if(b.high>=target){exit=target;reason='target';at=b.timestamp;break;}}
 return {entry,exit,stop,target,at,reason,grossPct:(exit/entry-1)*100,netPct:(exit/entry-1)*100-cost,pnlUsd:exit-entry-entry*cost/100};
}
function stats(trades,cost=INTRADAY_RULE.roundTripPct){const r=trades.map(x=>x.grossPct-cost);let total=0,peak=0,drawdown=0;for(const x of trades){total+=x.exit-x.entry-x.entry*cost/100;peak=Math.max(peak,total);drawdown=Math.max(drawdown,peak-total);}return {count:trades.length,mean:mean(r),win:r.length?r.filter(x=>x>0).length/r.length:null,pnl:total,drawdown};}
export function evaluateIntraday(stock,bench,{now=Date.now()}={}){
 if(stock.symbol===bench.symbol&&stock.symbol!=='QQQ'||bench.symbol!=='QQQ'||stock.source!==bench.source||stock.adjustment!==bench.adjustment||stock.minutes!==bench.minutes||stock.date!==bench.date||stock.mode!==bench.mode)throw Error('QQQ 분봉 출처·주기·기준일 일치 필요');
 const m=stock.minutes,sm=sessions(stock),bm=sessions(bench),days=[...sm.keys()].filter(d=>d<=stock.date).sort();
 const trades=[],prior=[],excluded=[],tested=[];let latest=null;
 for(const date of days){const a=sm.get(date),b=bm.get(date)??[],full=complete(a,m)&&complete(b,m)&&a.every((v,i)=>v.timestamp===b[i].timestamp),same=contiguous(a,m)&&contiguous(b,m)&&a.length===b.length&&a.every((v,i)=>v.timestamp===b[i].timestamp);
  if(date===stock.date&&same&&a.length>=2)latest=evaluate(a,b,prior,m);
  if(stock.mode==='current'&&date===stock.date)continue;
  if(!full){excluded.push(date);continue;}
  if(prior.length>=20){tested.push(date);for(let i=7;i<a.length-1;i++){const check=evaluate(a.slice(0,i+1),b.slice(0,i+1),prior,m);if(!check.ok)continue;const t=replayTrade(a,i,check.stop);if(t){trades.push({date,signal:a[i].timestamp,...t});break;}}}
  prior.push(a);
 }
 const split=Math.floor(tested.length*.65),testDays=tested.slice(split),hold=trades.filter(x=>testDays.includes(x.date));
 const h=stats(hold),all=stats(trades),stress=INTRADAY_RULE.stress.map(c=>({cost:c,...stats(trades,c)}));
 const age=latest?Math.max(0,(now-latest.last.timestamp-m*60000)/60000):null;
 return {latest,ageMinutes:age,source:stock.source,days:tested.length,excluded:excluded.length,sourceSessions:days.length,priorSessions:prior.length,trades,all,holdout:{days:testDays.length,...h},stress,ready:false,blockers:['실제 VP·체결/호가·수수료·세금 미검증','휴장·조기폐장 공식 일정과 뉴스/거시 판정 미확인',...(h.count<20?['독립 표본 외 20거래 미달']:[]),...(h.mean>0?[]:['표본 외 수익성 미검증']),...(stock.mode==='history'?['과거 자료: 현재 진입 판정 금지']:[]),...(stock.source==='Alpaca IEX'?['IEX 단일 거래소: 전시장 수급 아님']:[]),...(age!==null&&age>5?['분봉 마감 후 5분 초과']:[])]};
}
// Descriptive reaction only: first bar entirely after publication, matched 30m close.
export function newsReactions(items,stock){const bars=stock.bars,m=stock.minutes,step=m*60000;return (Array.isArray(items)?items:[]).filter(x=>Number.isFinite(Date.parse(x.publishedAt))&&typeof x.headline==='string').slice(0,15).map(x=>{const t=Date.parse(x.publishedAt),i=bars.findIndex(b=>b.timestamp>=t),n=30/m;let reaction=null;if(i>=0&&bars[i].timestamp-t<=step&&i+n-1<bars.length){const a=bars.slice(i,i+n);if(a.every((b,j)=>day(b.timestamp)===day(t)&&clock(b.timestamp)>=570&&clock(b.timestamp)+m<=960&&(!j||b.timestamp-a[j-1].timestamp===step)))reaction=(a.at(-1).close/a[0].open-1)*100;}return {...x,reaction};});}
