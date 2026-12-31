import { dailySeries,forecastMetrics,MODEL } from '../quant/engine.js';
import { evaluateStock,parseQuestion } from '../evaluation/model.js';
import { researchChecklist } from './model.js';

const finite=Number.isFinite;
const fmt=(x,d=1)=>finite(x)?x.toFixed(d):'—';
const usd=x=>finite(x)?'$'+new Intl.NumberFormat('en-US',{notation:Math.abs(x)>=1e6?'compact':'standard',maximumFractionDigits:2}).format(x):'—';
const pct=x=>finite(x)?(x>0?'+':'')+fmt(x)+'%':'—';
const et=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const stamp=t=>et.format(t)+' '+clock.format(t);
const received=(ev,k)=>ev.find(x=>x.kind===k&&x.state==='received')?.data?.items||[];

export function analystTeam(report,evidence=[]){
  const r=report.evaluation,f=report.forecast,v=report.validation;
  const facts=received(evidence,'fundamentals'),macro=received(evidence,'macro'),filings=received(evidence,'filings'),news=received(evidence,'news');
  const fact=k=>facts.find(x=>x.metric===k);
  const rev=fact('revenue'),cash=fact('cash'),ocf=fact('operatingCashFlow'),sh=fact('shares'),m=macro[0],prior=macro[1];
  const growth=x=>finite(x?.priorYearValue)&&x.priorYearValue>0&&x.priorYearEnd?((x.value/x.priorYearValue)-1)*100:null;
  const row=(name,tone,headline,body,next)=>({name,tone,headline,body,next});
  const fund=[
    rev?'보고 매출 '+usd(rev.value)+' ('+(rev.start?rev.start+' ~ ':'')+rev.end+'); 전년 동기간 '+pct(growth(rev))+' · 인수 기여 미분리':null,
    cash?'현금 '+usd(cash.value)+' ('+cash.end+')':null,
    ocf?'영업현금흐름 '+usd(ocf.value)+' ('+(ocf.start?ocf.start+' ~ ':'')+ocf.end+')':null,
    sh?'보통주 '+new Intl.NumberFormat('en-US',{notation:'compact'}).format(sh.value)+'주 ('+sh.end+'), 전년 대비 '+pct(growth(sh)):null
  ].filter(Boolean);
  const roles=[
    row('01 기술 분석',r.status==='positive'?'good':r.status==='caution'?'bad':'warn',r.score+'/100 · '+r.headline,'20일 상대강도 '+fmt(r.metrics.relativeStrength20)+'%p · 거래량 '+fmt(r.metrics.volumeRatio20,2)+'배 · '+r.asOf,'장중 진입은 실제 분봉 데이터로 확인'),
    row('02 기업·실적',facts.length?'good':'warn',facts.length?'보고 수치 수신 · 해석 제한':'재무 근거 부족',fund.join(' / ')||'검증된 SEC 재무 수치가 없어 성장·현금 소진·희석을 판단하지 않음.',r.question.symbol==='IONQ'?'유기적 성장, 가이던스, SkyWater 통합 및 추가 희석 원문 확인':'실적·가이던스 및 수요·백로그 확인'),
    row('03 거시 분석',m?'good':'warn',m?'국채금리 수신 · 인과 미확정':'금리 자료 없음',m?m.date+' · 2년 '+fmt(m.y2,2)+'% / 10년 '+fmt(m.y10,2)+'%'+(prior?' · 직전 관측 10년 '+fmt((m.y10-prior.y10)*100,0)+'bp 변화':''):'거시 영향을 추정하여 점수에 반영하지 않음.','금리·고용·물가·연준 일정 확인'),
    row('04 퀀트 분석',report.statStatus==='relative-pass'?'good':'warn',report.statStatus==='relative-pass'?'표본 내 비교 기준 상회':'예측 신뢰 근거 부족',f?'유사 사례 '+f.n+'개 · 상승 빈도 '+fmt(f.pUp*100)+'% · '+(v?'Brier '+fmt(v.performance.brier,3)+' / 기준 '+fmt(v.performance.baselineBrier,3):'순차 검증 부족'):'충분한 장기 이력이 없어 수치 예측을 보류.','실제 사전 기록으로 별도 검증'),
    row('05 리스크 관리','warn','손실 가능성 우선 확인','ATR '+fmt(r.metrics.atrPct)+'% · 20일 저점 '+usd(r.support)+' / 고점 '+usd(r.resistance)+(Math.abs(r.change)>=5?' · 하루 5% 이상 변동 감지':'')+(r.question.symbol==='QLD'?' · 일일 2배 구조와 변동성 복리':''),'보유 수량·평단과 하락 스트레스 검토'),
    row('06 반대 논리','warn',filings.length&&news.length?'공시·기사 원문 검토 필요':'촉매 증거 불완전','공시 '+filings.length+'건 · 뉴스 '+news.length+'건 수신. 0건은 사건이 없다는 뜻이 아니며 제목만으로 투자 논리 변화를 판정하지 않음.',researchChecklist(r.question.symbol).join(' / '))
  ];
  const gaps=evidence.length?evidence.filter(e=>e.state!=='received').map(e=>e.label):['공시','재무','뉴스','금리'];
  return {roles,gaps,summary:report.statStatus!=='relative-pass'?'기술 점수와 유사 사례를 확인했더라도 검증 근거가 부족합니다.': '과거 비교 기준을 상회했지만 독립적인 미래 기록 및 기업·뉴스 확인은 별개입니다.'};
}

export const JOURNAL_KEY='atlas.research.predictions.v1';
export function journalRecord(entries,report,now=Date.now()){
  const f=report.forecast,r=report.evaluation;
  if(!f||f.model!==MODEL||f.asOf!==r.asOf||f.base!==r.price||![f.pUp,f.pTouch,f.independentBaseline].every(x=>finite(x)&&x>=0&&x<=1))return entries;
  const key=[r.question.symbol,r.question.benchmark,f.model,f.asOf,f.horizon,f.target,r.source,r.adjustment].join('|');
  if(entries.some(x=>x.key===key))return entries;
  return [...entries,{key,symbol:r.question.symbol,benchmark:r.question.benchmark,source:r.source,adjustment:r.adjustment,model:f.model,asOf:f.asOf,horizon:f.horizon,target:f.target,base:f.base,pUp:f.pUp,pTouch:f.pTouch,p10:f.p10,p90:f.p90,expected:f.mean,baseline:f.independentBaseline,statStatus:report.statStatus,loggedAt:now}].slice(-1000);
}
export function journalSettle(entries,payload,now=Date.now()){
  if(!payload||!['market-history','massive'].includes(payload.source)||payload.recency!=='historical-completed'||!['raw','split-adjusted','adjusted'].includes(payload.adjustment))return entries;
  let rows;try{rows=dailySeries(payload.bars,now);}catch{return entries;}
  if(rows.at(-1)?.date!==payload.asOf||rows.some(x=>x.date>=et.format(now)||x.volume<=0))return entries;
  const dates=new Map(rows.map((r,i)=>[r.date,i]));
  return entries.map(e=>{
    if(e.symbol!==payload.symbol||e.source!==payload.source||e.adjustment!==payload.adjustment||finite(e.actual)||![1,5,10].includes(e.horizon)||!finite(e.loggedAt))return e;
    const i=dates.get(e.asOf);if(i===undefined||Math.abs(rows[i].close/e.base-1)>1e-6||rows.length<=i+e.horizon)return e;
    const future=rows.slice(i+1,i+e.horizon+1);
    if(future.some((x,j)=>{const a=rows[i+j];return Date.parse(x.date)-Date.parse(a.date)>7*86400000||[x.open/a.close,x.close/a.close].some(r=>r<.65||r>1.5);}))return e;
    const logged=stamp(e.loggedAt),prospective=logged>=e.asOf+' 16:15'&&logged<future[0].date+' 09:30';
    return {...e,actual:(future.at(-1).close/e.base-1)*100,actualTouch:future.some(x=>x.high>=e.base*(1+e.target/100)),resolvedOn:future.at(-1).date,prospective};
  });
}
// Select one target per symbol/day/horizon and non-overlapping windows for directional statistics.
export function journalSummary(entries,horizon=1){
  const ordered=entries.filter(x=>x.horizon===horizon&&x.prospective===true&&finite(x.actual)).sort((a,b)=>a.asOf.localeCompare(b.asOf)||a.loggedAt-b.loggedAt);
  const last=new Map(), sample=[];
  for(const e of ordered){if(last.has(e.symbol)&&e.asOf<last.get(e.symbol))continue;sample.push(e);last.set(e.symbol,e.resolvedOn);}
  return forecastMetrics(sample);
}
export function parseComparison(raw,benchmark){
  if(!['SPY','QQQ'].includes(benchmark))throw Error('공통 벤치마크를 선택하세요.');
  const symbols=String(raw).split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean);
  if(!symbols.length||symbols.length>8)throw Error('쉼표로 구분한 최대 8종목을 입력하세요.');
  const questions=symbols.map(x=>{const q=parseQuestion(x);if(q.error)throw Error(x+' · '+q.error);return {...q,benchmark};});
  return [...new Map(questions.map(q=>[q.symbol,q])).values()];
}
export function compareStock(q,stock,benchmark,now=Date.now()){
  const r=evaluateStock(q,stock,benchmark,{now});
  return {symbol:q.symbol,name:q.name,price:r.price,asOf:r.asOf,score:r.score,change:r.change,relative:r.metrics.relativeStrength20,atr:r.metrics.atrPct,volume:r.metrics.volumeRatio20,status:r.status,source:r.source,adjustment:r.adjustment};
}
export function portfolioSnapshot(positions,quotes,cash){
  if(!finite(cash)||cash<0||!positions.length||positions.some(x=>!finite(x.shares)||x.shares<=0||!finite(x.avg)||x.avg<=0))return null;
  const rows=positions.map(p=>{const q=quotes.find(x=>x.symbol===p.symbol);if(!q||!finite(q.price)||q.price<=0)return null;
    const value=p.shares*q.price,cost=p.shares*p.avg;return {...p,price:q.price,asOf:q.asOf,source:q.source,adjustment:q.adjustment,value,cost,pl:value-cost,returnPct:(value/cost-1)*100};});
  if(rows.some(x=>!x))return null;
  const first=rows[0];if(rows.some(x=>x.asOf!==first.asOf||x.source!==first.source||x.adjustment!==first.adjustment))return null;
  const invested=rows.reduce((a,x)=>a+x.value,0),cost=rows.reduce((a,x)=>a+x.cost,0),total=invested+cash;
  return {rows:rows.map(x=>({...x,weight:x.value/total*100})),total,cash,invested,cost,pl:invested-cost,returnPct:(invested/cost-1)*100,stress5:-invested*.05,stress10:-invested*.10,asOf:first.asOf};
}
export function exportReport(report,evidence,note=''){
  const r=report.evaluation,t=analystTeam(report,evidence),f=report.forecast;
  return ['# ATLAS 연구 보고서 · '+r.question.symbol,'기준 '+r.asOf+' ET | '+r.source+' | '+r.adjustment+' | 완료 일봉 '+report.scope.sessions+'개','기술 점수 '+r.score+'/100 (상승 확률이 아님) | 종가 '+usd(r.price)+' | 하루 '+pct(r.change),'## 종합 검토',t.summary,...t.roles.flatMap(x=>['### '+x.name,x.headline,x.body,'다음 확인: '+x.next]),'## 유사 사례',f?'기간 '+f.horizon+'거래일 · 목표 +'+f.target+'% · 사례 '+f.n+'개 · 상승 빈도 '+fmt(f.pUp*100)+'% · 터치 '+fmt(f.pTouch*100)+'% · 중앙 '+pct(f.median)+' · 통계 상태 '+report.statStatus:'자료 부족','## 출처 및 연결 상태',...evidence.flatMap(e=>[e.label+' · '+e.state,...(e.data?.items||[]).map(x=>[x.headline||x.form||x.metric||x.date,x.filingDate||x.publishedAt||x.end||'',x.url||e.data.url||''].join(' | '))]),'미확인 근거: '+(t.gaps.join(', ')||'수신 성공이 원문 검증을 의미하지 않음'),'## 내 메모',note||'(없음)','개인 연구 도구 · 실제 체결/수익 보장 아님 · 재정 자문가 아님'].join('\n\n');
}
