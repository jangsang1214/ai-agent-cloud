import {validateFeed,reportState,orderedCandidates,riskReward,verificationStats} from './model.js';
import './panel.css';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const label={pending:'첫 장전 분석 대기',ready:'조건부 후보',watch:'관찰 전용','no-candidate':'적합한 후보 없음',unavailable:'데이터 부족',expired:'지난 거래일 · 종료'};
const outcome={'not-triggered':'진입 미충족',target1:'목표 1 도달',target2:'목표 2 도달',stopped:'무효화 도달',ambiguous:'순서 판별 불가',unresolved:'결과 미확정'};
const price=v=>Number.isFinite(v)?'$'+v.toFixed(2):'—';
const dateTime=v=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}).format(new Date(v));
const sourceLinks=arr=>arr.map(s=>'<a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.title)+' ↗</a>').join('');
const stat=(title,v,sub='')=>'<article class="rr-metric"><span>'+esc(title)+'</span><strong>'+esc(v)+'</strong><small>'+esc(sub)+'</small></article>';
const SOURCES=[
 ['Massive · 전체 일봉','무료: 전체 시장 날짜별 OHLCV, 2년. 실시간 스냅샷·대량 파일은 유료 권한. 현재 전시장 연결 검증 필요.','https://massive.com/docs/rest/stocks/aggregates/daily-market-summary'],
 ['Alpaca · 분봉·체결','무료: IEX 실시간 및 조회 가능한 과거 데이터. 전체 시장 실시간 SIP는 유료. 미연결.','https://docs.alpaca.markets/us/docs/about-market-data-api'],
 ['NASDAQ Trader · 종목 목록','거래소 등록 종목 목록·상장 정보. 가격 데이터와 별도. API 자동 동기화 미연결.','https://www.nasdaqtrader.com/Trader.aspx?id=symboldirdefs'],
 ['SEC EDGAR · 기업 공시','미국 기업 제출자료·XBRL. 무료 공개; 앱의 SEC 연락처 설정 필요.','https://www.sec.gov/search-filings/edgar-application-programming-interfaces'],
 ['FRED / ALFRED · 경제','금리·물가·발표 당시 값. API 별도 연동 필요; Treasury/BLS 기존 조회와 구분.','https://fred.stlouisfed.org/docs/api/fred/'],
 ['Market History · 일봉','기존 선택 종목 연구용. 지원 범위·조회 한도에 따라 사용. 전 종목 일괄 스캔 아님.','https://getmarkethistory.com/docs/datasets']
];
export function mountDailyPicks(root,{openResearch,openDaytrade}={}){
  root.innerHTML='<div class="rr-intro"><div><p class="rr-eyebrow"><i></i> ATLAS · DAILY PICKS</p><h1>오늘의 단타 후보.</h1><p>미국장 전 자동 분석 보고서를 확인하세요. 직접 검색할 필요 없이 저장된 최신 결과를 불러옵니다.</p></div><span class="rr-tag" data-pick="badge">조회 중</span></div>'+
  '<section class="rr-card daily-report"><div class="rr-section-title"><div><p class="rr-eyebrow">01 · PRE-MARKET BRIEF</p><h3>장전 TOP 3</h3></div><button type="button" class="eval-ghost" data-pick="refresh">새로고침</button></div><p class="rr-help">평일 한국시간 20:30 전후 예약 분석 · 실제 갱신 시각 표시 · 장전 자료로 실시간 매매 신호 아님</p><div data-pick="summary" role="status" aria-live="polite">불러오는 중…</div><div data-pick="cards" class="daily-cards"></div><p class="rr-help">적합도 점수는 분석 우선순위이며 확률이 아닙니다. 실제 진입은 최신 분봉·유동성·호가·뉴스 확인이 필요합니다. 자동 주문 없음 · 재정 자문가가 아닌 연구 도구.</p><button type="button" class="eval-ghost" data-pick="manual">직접 종목 스캔하기 →</button></section>'+
  '<section class="rr-card"><div class="rr-section-title"><div><p class="rr-eyebrow">02 · PROSPECTIVE TRACK RECORD</p><h3>최근 추천·검증 이력</h3></div><span class="rr-tag">최근 30거래일</span></div><div data-pick="stats" class="rr-metrics"></div><div data-pick="history" class="daily-history"></div><p class="rr-help">목표·손절의 장중 순서를 실제로 확인한 경우만 검증으로 집계합니다. 모의 시나리오 검증이며 체결이나 실수익이 아닙니다.</p></section>'+
  '<section class="rr-card"><div class="rr-section-title"><div><p class="rr-eyebrow">03 · MARKET DATA</p><h3>미국주식 데이터 확보처</h3></div><span class="rr-tag">공식 문서</span></div><div class="daily-sources">'+SOURCES.map(([name,desc,url])=>'<article><a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(name)+' ↗</a><p>'+esc(desc)+'</p></article>').join('')+'</div><p class="rr-help">전 종목 실시간 커버리지나 데이터 학습 연결을 완료했다는 뜻이 아닙니다. 공급자 권한·재배포 조건을 확인해야 합니다.</p></section>';
  const $=k=>root.querySelector('[data-pick="'+k+'"]');
  let reports=[],seq=0;
  function render(){
    const r=reports[0],state=reportState(r);$('badge').textContent=label[state];$('badge').className='rr-tag '+(state==='ready'?'good':'warn');
    $('summary').innerHTML=r?'<div class="daily-summary"><strong>'+esc(r.session)+' 미국 거래일</strong><small>분석 완료 '+esc(dateTime(r.generatedAt))+' KST</small><p>'+esc(r.summary)+'</p><p class="rr-help">조회 범위: '+esc(r.coverage)+(r.scanned===null?'':' · '+r.scanned.toLocaleString('ko-KR')+'종목')+'</p></div>':'<div class="rr-unavailable"><strong>첫 예약 분석을 기다리는 중입니다.</strong><p>아직 오늘의 결과가 저장되지 않았습니다. 이전 주가를 새 추천처럼 표시하지 않습니다.</p></div>';
    if(state==='expired')$('summary').insertAdjacentHTML('beforeend','<p class="rr-status warn">지난 거래일 분석입니다. 현재 진입 신호로 사용하지 마세요.</p>');
    $('cards').innerHTML=r?orderedCandidates(r).map((c,i)=>{
      const active=state==='ready'&&c.stance==='conditional',l=active?c.levels:null,rr=l?riskReward(l):null;
      return '<article class="daily-pick '+(active?'qualified':'')+'"><div class="daily-pick-head"><div><span class="rr-eyebrow">#'+(i+1)+' · '+(active?'조건 확인 후 검토':'관찰 / 이력')+'</span><strong>'+esc(c.symbol)+'</strong></div><div class="daily-score"><strong>'+c.score+'</strong><small>/ 100</small></div></div><p>'+esc(c.thesis)+'</p>'+
      (l?'<div class="daily-levels">'+stat('조건부 진입',price(l.entryLow)+' ~ '+price(l.entryHigh))+stat('목표 1 / 2',price(l.target1)+' / '+price(l.target2),'진입 상단 기준 +'+((l.target1/l.entryHigh-1)*100).toFixed(1)+'% / +'+((l.target2/l.entryHigh-1)*100).toFixed(1)+'%')+stat('무효화',price(l.stop))+stat('목표 1 손익비',(rr??0).toFixed(2)+':1','진입 상단 기준')+'</div>':'<p class="rr-help">활성 진입 가격 없음 · 장중 확인 필요</p>')+
      '<div class="daily-line"><small>진입 조건</small><span>'+esc(c.trigger)+'</span></div><details class="eval-detail"><summary>위험 및 원문 근거</summary><p>'+esc(c.risk)+'</p><div class="rr-links">'+sourceLinks(c.sources)+'</div></details><button type="button" class="eval-ghost" data-pick-symbol="'+esc(c.symbol)+'">종합 분석 →</button></article>';
    }).join(''):'';
    const st=verificationStats(reports);$('stats').innerHTML=stat('조건부 후보',st.total+'건')+stat('검증 가능',st.verified+'건')+stat('목표 도달',st.targets+'건','모의 조건')+stat('미확정 / 미검증',st.uncertain+'건');
    $('history').innerHTML=reports.length?reports.map(x=>'<details><summary><strong>'+esc(x.session)+'</strong><span>'+esc(label[x.status])+' · '+x.candidates.length+'종목</span></summary><p>'+esc(x.summary)+'</p>'+orderedCandidates(x).map(c=>'<div class="daily-history-row"><b>'+esc(c.symbol)+' · '+c.score+'점</b><span>'+esc(c.verification?outcome[c.verification.state]:'미검증')+'</span><p>'+esc(c.verification?.note??c.thesis)+'</p>'+(c.verification?'<div class="rr-links">'+sourceLinks([c.verification.source])+'</div>':'')+'</div>').join('')+'</details>').join(''):'<div class="rr-unavailable">아직 저장된 거래일이 없습니다.</div>';
  }
  async function refresh(){
    const id=++seq;$('refresh').disabled=true;
    try{
      const res=await fetch('/daily-picks.json',{cache:'no-store',signal:AbortSignal.timeout(10000)});
      if(!res.ok)throw Error('HTTP '+res.status);
      const data=await res.json();if(id!==seq)return;reports=validateFeed(data);render();
    }catch(e){if(id===seq){reports=[];render();$('badge').textContent='조회 실패';$('summary').textContent='자동 보고서를 불러오지 못했습니다. 저장된 후보가 없는 것으로 오인하지 마세요. 다시 시도해 주세요.';}}
    finally{if(id===seq)$('refresh').disabled=false;}
  }
  root.addEventListener('click',e=>{const b=e.target.closest('button');if(b?.dataset.pickSymbol)openResearch?.(b.dataset.pickSymbol);});
  $('refresh').onclick=refresh;$('manual').onclick=()=>openDaytrade?.();render();
  // Fetch only when the user opens this tab. The scheduled writer, not the browser, produces reports.
  return {refresh};
}
