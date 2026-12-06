import { groups,parseSymbols,collectSeries,mergeSeries,trainDayModel,rankDayCandidates } from './model.js';
import { parseQuestion } from '../evaluation/model.js';
import './panel.css';

const KEY='atlas.daytrade.features.v1';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'—';
const pc=v=>Number.isFinite(v)?n(v*100)+'%':'—';
const signed=v=>Number.isFinite(v)?(v>0?'+':'')+n(v)+'%':'—';
const usd=v=>Number.isFinite(v)?'$'+n(v,2):'—';
const stat=(name,value,sub='')=>'<article class="rr-metric"><span>'+esc(name)+'</span><strong>'+esc(value)+'</strong><small>'+esc(sub)+'</small></article>';
function archive(){try{return mergeSeries(JSON.parse(localStorage.getItem(KEY)||'[]'),[]);}catch{return [];}}
async function get(url,signal){
  const r=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(18000)]),cache:'no-store'});
  if(!r.ok)throw Object.assign(Error('HTTP '+r.status),{status:r.status});
  return r.json();
}
const url=s=>'/api/bars?'+new URLSearchParams({symbol:s,days:'100'});
function macroPoint(kind,p,now=Date.now()){
  const m=kind==='macro',expected=m?'US Treasury':'US Bureau of Labor Statistics';
  if(p?.kind!==kind||p.source!==expected||!Array.isArray(p.items)||!Number.isFinite(Date.parse(p.retrievedAt))||Date.parse(p.retrievedAt)>now+300000)throw Error('출처/조회시각 검증 실패');
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const items=p.items.filter(x=>m?/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&x.date<=today&&Number.isFinite(x.y2)&&Number.isFinite(x.y10):/^\d{4}-(0[1-9]|1[0-2])$/.test(x.date)&&x.date<=today.slice(0,7)&&Number.isFinite(x.value)&&x.value>=0).sort((a,b)=>b.date.localeCompare(a.date));
  if(!items.length)throw Error('유효 관측 없음');
  const a=items[0];
  if(m)return {title:'미 국채금리',value:n(a.y2,2)+'% / '+n(a.y10,2)+'%',detail:'2년 / 10년 · '+a.date};
  if(kind==='employment')return {title:'미국 실업률',value:n(a.value)+'%',detail:a.date+' · 계절조정'};
  const [y,mo]=a.date.split('-'),before=items.find(x=>x.date===(Number(y)-1)+'-'+mo);
  return {title:'미국 CPI',value:before?.value>0?signed((a.value/before.value-1)*100):n(a.value,2),detail:a.date+(before?.value>0?' · 전년 동월 대비':' · CPI-U 지수')};
}

export function mountDaytrade(root,{openResearch,openIntraday}={}){
  root.innerHTML='<div class="rr-intro"><div><p class="rr-eyebrow"><i></i> ATLAS · DAYTRADE LAB</p><h1>오늘 집중할 단타 후보.</h1><p>직접 선택한 미국 종목의 과거 일봉을 학습하고, 다음 정규장 시가~종가 패턴을 검증해 관찰 종목을 정리합니다.</p></div><span class="rr-tag">장전 준비 · 실시간 진입 아님</span></div>'+
  '<section class="rr-card rr-query"><form data-d="form" class="rr-day-form"><label>미국주식 티커 (한 번에 최대 8개)<input data-d="symbols" maxlength="150" value="'+groups.momentum.join(', ')+'"></label><button data-d="run" type="submit" class="eval-submit">데이터 학습 · 후보 검색</button></form><div class="eval-quick"><span>관심 그룹</span><button data-group="momentum" type="button">고변동 성장</button><button data-group="tech" type="button">빅테크·반도체</button><button data-group="growth" type="button">양자·성장주</button><button data-group="power" type="button">인프라·전력</button></div><p class="rr-help">기존 무료 완료 일봉 API를 순차 조회합니다. 미국 전체 자동 스캔이 아니라 선택한 종목을 학습하며, 한도에 도달하면 중단합니다.</p><p data-d="status" role="status" class="rr-help"></p></section>'+
  '<section class="rr-card"><div class="rr-section-title"><div><p class="rr-eyebrow">01 · LEARNING COVERAGE</p><h3>학습·검증 성적표</h3></div><span data-d="gate" class="rr-tag warn">미학습</span></div><div data-d="coverage" class="rr-metrics"></div><div data-d="validation" class="rr-metrics"></div><p class="rr-help" data-d="detail">최근 완료 일봉을 불러오면 실제 결과를 학습합니다.</p><details class="rr-detail"><summary>어떻게 학습하나요?</summary><p class="rr-help">일봉 1·5·20일 수익률, ATR, 거래량, 종가 위치, 갭, QQQ 수익률·상대강도 9개 변수를 이용한 L2 로지스틱 회귀입니다. 목표는 다음 거래일 시가에서 종가까지 수익률이 왕복 0.20%를 넘는지 여부이며, 프리마켓/종가 대비 상승과 다릅니다. 서로 다른 결과 날짜 기준 앞 65%만 학습하고 뒤 35%를 검증합니다. 최소 4종목·20 검증일, Brier/기준 적중률 개선 및 검증 내 60% 이상 추정 표본 비용 차감 수익이 양수일 때만 모델 우선 후보를 표시합니다. 날짜별·종목별 수익 상관, 선택 편향, 체결·세금·환율·갭·정정 데이터의 한계가 있습니다. 과거 성과는 실전 수익이 아닙니다.</p></details></section>'+
  '<section class="rr-card"><div class="rr-section-title"><div><p class="rr-eyebrow">02 · NEXT SESSION WATCHLIST</p><h3>단타 관찰 후보</h3></div><span data-d="date" class="rr-tag">완료 일봉 기준</span></div><div data-d="results" class="rr-day-list"><div class="rr-unavailable">위 그룹 또는 티커를 선택한 뒤 검색하세요.</div></div><p class="rr-help">기술 우선순위는 확률이 아닙니다. 진입 전 실시간 5~15분봉·유동성 스윕·MSS/BOS·리테스트·거래량·VWAP 및 체결 VP·뉴스를 확인해야 합니다. 최근 자료가 없거나 검증 실패 시 매수/매도 신호를 표시하지 않습니다.</p></section>'+
  '<section class="rr-card"><div class="rr-section-title"><div><p class="rr-eyebrow">03 · MACRO CHECK</p><h3>장전 거시경제 확인</h3></div><button data-d="macro" class="eval-ghost" type="button">공식 지표 조회</button></div><div data-d="macroOut" class="rr-metrics"></div><p class="rr-help">미 재무부·BLS 공식 관측으로 시장 환경을 확인합니다. 과거 발표시점 데이터가 없어 회귀 학습에 혼합하지 않습니다. 실시간 뉴스·실적·컨센서스·분봉·실제 VP는 기존 데이터 권한 확인 필요.</p><div class="rr-links"><a href="https://www.bls.gov/schedule/" target="_blank" rel="noopener noreferrer">BLS 발표 일정 ↗</a><a href="https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm" target="_blank" rel="noopener noreferrer">FOMC 일정 ↗</a></div></section>'+
  '<p class="rr-help">학습 변수와 결과 표본은 이 브라우저에 최대 40종목·종목당 500개 저장됩니다. 서버 공통 모델/자동 학습 일정/실시간 전체 주식 탐색은 아닙니다. 실제 주문 없음 · 재정 자문가가 아닌 연구 도구입니다.</p>';
  const $=k=>root.querySelector('[data-d="'+k+'"]');let data=archive(),seq=0,controller=null;
  function counts(model=null){
    $('coverage').innerHTML=stat('누적 종목',new Set(data.map(s=>s.symbol)).size+'개','이 브라우저')+stat('누적 결과 표본',data.reduce((a,s)=>a+s.samples.length,0).toLocaleString('ko-KR')+'개','중복 제거')+stat('이번 검증 종목',model?.symbols!=null?model.symbols+'개':'—','동일 출처·수정')+stat('검증 거래일',model?.testDays!=null?model.testDays+'일':'—','다른 날짜');
  }
  counts();
  function render(rows,model,asOf){
    counts(model);$('date').textContent=asOf+' ET · 실시간 아님';
    $('gate').textContent=model.state==='passed'?'과거 검증 통과':model.state==='weak'?'기준 미달':'표본 부족';
    $('gate').className='rr-tag '+(model.state==='passed'?'good':'warn');
    $('validation').innerHTML=stat('방향/비용 적중',pc(model.accuracy),'빈도 기준 '+pc(model.baseAccuracy))+stat('Brier (↓)',n(model.brier,3),'기준 '+n(model.baseBrier,3))+stat('학습 / 검증',model.train!=null?model.train+' / '+model.test:'—','결과 표본')+stat('60% 이상 검증 수익률',signed(model.meanNet),model.chosen!=null?model.chosen+'건 · 비용 차감 단순 평균':'표본 부족');
    $('detail').textContent=model.reason+(model.cutoff?' · 학습 종료 '+model.cutoff+' · 검증 기준 이후 · 실제 거래 없음':'');
    const ranked=rankDayCandidates(rows,model);
    $('results').innerHTML=(model.state==='passed'?'<p class="rr-help">과거 기준 통과: 조건 충족 후보만 상단에 표시합니다. 장중 확인은 별개입니다.</p>':'<p class="rr-status warn">현재 모델은 매매 후보 추천 기준을 충족하지 못했습니다. 아래는 완료 일봉 기반 관찰 순위입니다.</p>')+
      (ranked.length?ranked.map((r,i)=>'<article class="rr-day-row"><div class="rr-day-lead"><span class="rr-eyebrow">#'+(i+1)+' · '+esc(r.status)+'</span><strong>'+esc(r.symbol)+'</strong><small>'+esc(r.name)+' · '+usd(r.price)+'</small><span class="rr-tag '+(r.qualified?'good':'warn')+'">'+r.score+'/100 준비 점수</span></div><div class="rr-day-metrics"><div><small>일간 변화</small><b class="'+(r.change>=0?'rr-up':'rr-down')+'">'+signed(r.change)+'</b></div><div><small>QQQ 대비 20일</small><b>'+n(r.rs)+'%p</b></div><div><small>거래량</small><b>'+n(r.vol,2)+'배</b></div><div><small>ATR</small><b>'+n(r.atr)+'%</b></div><div><small>전일 고가 / 저가</small><b>'+usd(r.high)+' / '+usd(r.low)+'</b></div><div><small>모델 추정 (시가~종가)</small><b>'+ (model.state==='passed'?pc(r.p):'검증 기준 미달')+'</b></div></div><div class="rr-day-buttons"><button type="button" class="eval-ghost" data-open-research="'+esc(r.symbol)+'">종합 리서치</button><button type="button" class="eval-ghost" data-open-intraday="'+esc(r.symbol)+'">장중 확인</button><small>전일 고저점은 참고 구간 · 주문 가격 아님</small></div></article>').join(''):'<div class="rr-unavailable">유동성·가격 조건을 충족한 종목이 없거나 데이터가 부족합니다.</div>');
  }
  function reset(){++seq;controller?.abort();$('run').disabled=false;$('results').innerHTML='<div class="rr-unavailable">조건 변경 · 다시 검색하세요.</div>';$('date').textContent='완료 일봉 기준';$('gate').textContent='새 검색 필요';$('gate').className='rr-tag warn';$('validation').replaceChildren();$('detail').textContent='마지막 조회한 누적 표본은 유지됩니다.';counts();}
  $('symbols').oninput=reset;
  root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.group){reset();$('symbols').value=groups[b.dataset.group].join(', ');$('status').textContent='그룹 선택 완료';}if(b.dataset.openResearch)openResearch?.(b.dataset.openResearch);if(b.dataset.openIntraday)openIntraday?.(b.dataset.openIntraday);});
  $('form').onsubmit=async e=>{
    e.preventDefault();reset();const id=seq;let symbols;try{symbols=parseSymbols($('symbols').value);}catch(err){$('status').textContent=err.message;return;}
    controller=new AbortController();const signal=controller.signal;$('run').disabled=true;
    const rows=[],failures=[];
    try{
      $('status').textContent='QQQ 공통 시장 조회 중…';const bench=await get(url('QQQ'),signal);
      for(const [i,s] of symbols.entries()){
        if(id!==seq||signal.aborted)return;$('status').textContent=(i+1)+'/'+symbols.length+' · '+s+' 조회 및 패턴 추출 중…';
        try{const p=s==='QQQ'?bench:await get(url(s),signal);if(id!==seq)return;const q=parseQuestion(s);if(q.error)throw Error(q.error);rows.push(collectSeries({...q,benchmark:'QQQ'},p,bench));}
        catch(err){if(id!==seq||signal.aborted)return;failures.push(s+' '+err.message);if(err.status===429){failures.push('조회 한도 · 나머지 중단');break;}}
      }
      if(id!==seq)return;
      data=mergeSeries(data,rows);let saved=true;try{localStorage.setItem(KEY,JSON.stringify(data));}catch{saved=false;}
      const model=trainDayModel(data,{source:bench.source,adjustment:bench.adjustment,asOf:bench.asOf});
      render(rows,model,bench.asOf);
      $('status').textContent=rows.length+'/'+symbols.length+'종목 수신 · '+bench.source+' · '+bench.asOf+' ET · '+(saved?'학습 표본 저장':'저장 실패 (현재 세션만)')+(failures.length?' · 제외 '+failures.join(', '):'');
      if(id===seq)$('macro').click();
    }catch(err){if(id===seq)$('status').textContent='공통 시장/일봉 조회 실패: '+err.message+' · 연습 가격으로 대체하지 않습니다.';}
    finally{if(id===seq)$('run').disabled=false;}
  };
  $('macro').onclick=async()=>{
    $('macro').disabled=true;$('macroOut').textContent='공식 자료 조회 중…';
    const signal=new AbortController().signal;
    const rows=await Promise.all([['macro','미 국채금리'],['inflation','미국 CPI'],['employment','미국 실업률']].map(async([kind,label])=>{try{return macroPoint(kind,await get('/api/data?kind='+kind,signal));}catch(e){return {title:label,value:'조회 실패',detail:e.message};}}));
    $('macroOut').innerHTML=rows.map(x=>stat(x.title,x.value,x.detail)).join('');$('macro').disabled=false;
  };
}
