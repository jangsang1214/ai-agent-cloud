import {parseQuestion,evaluateStock,trackingInput} from './model.js';
import './panel.css';
import {catalog,categories,searchCatalog} from './catalog.js';
import {verifiedQuote,ageLabel} from './quote.js';
import {createBarCache} from './requestCache.js';
import {simpleMarkup,partialMarkup,shareCard,trackCurrent,loadEvidence,homeBrief,loadPlans,updateTracking} from './simple.js';
import {readPrefs,putPrefs,dashboardMarkup,journalMarkup,suggestionMarkup,pendingSymbols} from './desk.js';

const n=(x,d=2)=>Number.isFinite(x)?x.toFixed(d):'—';
const price=x=>'$'+n(x);
const signed=x=>Number.isFinite(x)?(x>=0?'+':'')+n(x,2)+'%':'—';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const quick=[['IONQ','아이온큐'],['QLD','큐엘디'],['NVDA','엔비디아'],['GOOGL','구글'],['TSLA','테슬라'],['ETN','이튼'],['CEG','콘스텔레이션'],['PWR','콴타'],['UNH','유나이티드헬스'],['S','센티넬원'],['MSFT','마이크로소프트'],['AMD','AMD']];
const sourceNames={'market-history':'Market History · 정규장 통합 거래','massive':'Massive · 완료 일봉'};
const intentNames={entry:'신규 진입 관점',holding:'보유·추가매수 관점',exit:'매도 검토 관점',outlook:'전망 관점',intraday:'단타 관점'};
function spark(prices){
  const min=Math.min(...prices),max=Math.max(...prices),range=max-min||1;
  const points=prices.map((v,i)=>[8+i*284/(prices.length-1),62-(v-min)/range*48]);
  const line=points.map(([x,y])=>x.toFixed(2)+','+y.toFixed(2)).join(' ');
  return '<svg viewBox="0 0 300 72" role="img" aria-label="최근 30일 종가 흐름"><path d="M8 66 H292" stroke="currentColor" opacity=".12"/><polygon points="8,66 '+line+' 292,66" fill="currentColor" opacity=".08"/><polyline points="'+line+'" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
async function fetchBars(symbol,signal){
  const response=await fetch('/api/bars?'+new URLSearchParams({symbol,days:'100'}),{signal,cache:'no-store'});
  if(!response.ok)throw Object.assign(Error(response.status===429?'데이터 조회 제한에 도달했어요. 잠시 후 다시 평가해 주세요.':response.status===404?'해당 종목의 일봉을 찾지 못했어요. 티커를 확인해 주세요.':'실제 일봉을 불러오지 못했어요. 잠시 후 다시 시도하세요.'),{status:response.status});
  return response.json();
}
const getBars=createBarCache(fetchBars);
export function mountEvaluation(root,{openResearch,openDaily,openData}={}){
  root.innerHTML=`
    <div class="eval-welcome"><div class="eval-kicker"><i></i> ATLAS · INVEST SMARTER</div><h1>어떤 주식이 궁금해요?</h1><p>결론, 주요 가격, 위험까지 한 번에.</p></div>
    <section class="eval-composer" aria-label="주식 평가">
      <div class="simple-home-head"><label for="atlasQuestion">종목명 또는 질문</label><button type="button" class="eval-ghost simple-back" data-e="home">홈으로</button></div>
      <form data-e="form"><textarea id="atlasQuestion" maxlength="240" rows="2" placeholder="예: 아이온큐 지금 매수해도 돼?"></textarea><button type="submit" class="eval-submit" data-e="submit"><span>주식 평가</span><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></form><div class="desk-suggestions" data-e="suggestions" hidden></div>
      <div class="eval-quick"><span>빠른 평가</span>${quick.map(([ticker,name])=>`<button type="button" data-symbol="${ticker}">${name} <small>${ticker}</small></button>`).join('')}</div>
      <details class="eval-catalog" data-e="catalog">
       <summary><span>종목 목록 검색</span><small>${catalog.length}개 탐색 후보 · 전체 티커 직접 입력 가능</small></summary>
       <div class="eval-catalog-filters"><label class="eval-sr" for="atlasCatalogSearch">종목 검색</label><input id="atlasCatalogSearch" data-e="search" type="search" placeholder="티커 또는 회사명 검색" maxlength="80"><label class="eval-sr" for="atlasCatalogCategory">업종 선택</label><select id="atlasCatalogCategory" data-e="category"><option>전체</option>${categories.map(x=>'<option>'+esc(x)+'</option>').join('')}</select></div>
       <p class="eval-catalog-count" data-e="count" aria-live="polite"></p>
       <div class="eval-catalog-grid" data-e="results"></div>
       <button class="eval-ghost eval-catalog-more" data-e="more" type="button" hidden>더 보기</button>
       <p class="eval-small">목록은 탐색용입니다. 클릭하면 해당 종목의 실제 일봉을 조회하며, 목록 밖의 티커도 직접 입력해 평가할 수 있습니다.</p>
      </details>
      <p class="eval-small">미국 상장 주식·ETF · 한국어 종목명 및 영문 티커 지원 · 데이터 검증 후 규칙 기반 평가</p><p data-e="context" class="eval-small" hidden></p>
    </section>
    <section class="eval-current" data-e="quote" aria-label="최신 제공사 시세" aria-live="polite" hidden>
      <div class="eval-current-head"><div><span class="eval-kicker">PRICE · 별도 시세</span><strong data-e="quoteTitle"></strong></div><button type="button" class="eval-ghost" data-e="refreshQuote">시세 새로고침</button></div>
      <div data-e="quoteBody"></div><label class="eval-small"><input data-e="autoQuote" type="checkbox"> 이 화면에서 30초마다 시세 확인 (실제 체결 시각 기준)</label>
      <p class="eval-small">시세는 일봉 점수와 별개입니다. 체결·장전·장후 범위는 공급사에 따라 달라요.</p>
    </section>
    <section class="eval-answer" data-e="answer" aria-live="polite" aria-busy="false" hidden></section><section class="simple-home" data-e="homePanel"><div class="simple-home-head"><h2>오늘의 투자 기회</h2><button class="eval-ghost" type="button" data-e="daily">전체 보기 →</button></div><div data-e="brief" aria-live="polite"></div><button class="eval-ghost" type="button" data-e="briefRefresh">보고서 갱신</button></section>
    <div data-e="dashboard"></div><section class="desk-card" data-e="journal" hidden></section>
    <div class="eval-empty" data-e="empty"><span class="eval-empty-mark"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 18 9 12l4 4 8-10M15 6h6v6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></span><div><strong>한 번의 질문으로 핵심만</strong><p>100점 기술 평가, 마지막 종가, 판단 근거, 위험과 주요 가격대가 이곳에 표시됩니다.</p></div></div>
    <div class="eval-footer"><span>실제 데이터만 사용 · 조회 실패 시 점수 미표시</span><span>투자 연구용 · 자동매매 없음</span></div>`;
  const el=k=>root.querySelector('[data-e="'+k+'"]'), input=root.querySelector('#atlasQuestion');
  let controller=null,seq=0,current=null,lastQuery='',previousSymbol=null;
  const answer=el('answer');
  answer.after(el('quote'));void homeBrief(el('brief'));
  let prefs=readPrefs(localStorage),journalController=null,journalSeq=0;
  function refreshHome(){prefs=readPrefs(localStorage);el('dashboard').innerHTML=dashboardMarkup(prefs,loadPlans());}
  function syncStar(){const b=el('favorite');if(!b||!current)return;const on=prefs.favorites.includes(current.question.symbol);b.textContent=on?'★':'☆';b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',on?'관심종목 제거':'관심종목 저장');}
  function stopJournal(){++journalSeq;journalController?.abort();el('journal').hidden=true;}
  function hideHome(){el('homePanel').hidden=true;el('dashboard').hidden=true;el('empty').hidden=true;el('suggestions').hidden=true;}
  function resetEvaluation(){controller?.abort();quoteController?.abort();++seq;++quoteSeq;current=null;latestQuote=null;quoteQuestion=null;el('submit').disabled=false;answer.setAttribute('aria-busy','false');answer.hidden=true;el('quote').hidden=true;}
  function goHome(){stopJournal();resetEvaluation();root.classList.remove('simple-has-query');el('homePanel').hidden=false;el('dashboard').hidden=false;el('empty').hidden=false;el('suggestions').hidden=true;refreshHome();void homeBrief(el('brief'));window.scrollTo({top:0,behavior:'instant'});}
  function openJournal(){stopJournal();resetEvaluation();hideHome();root.classList.add('simple-has-query');el('journal').hidden=false;el('journal').innerHTML=journalMarkup(loadPlans());el('journal').scrollIntoView({block:'start'});}
  async function refreshJournal(){const b=el('journalRefresh');if(!b||b.disabled)return;const symbols=pendingSymbols(loadPlans());if(!symbols.length)return;journalController?.abort();journalController=new AbortController();const signal=journalController.signal,id=++journalSeq;const errors=[];let done=0;b.disabled=true;
    try{for(const symbol of symbols){if(signal.aborted||id!==journalSeq)return;el('journalStatus').textContent=symbol+' · '+(done+1)+'/'+symbols.length+' 검증 중';try{const q=parseQuestion(symbol);if(q.error)throw Error(q.error);const a=await getBars(symbol,signal);if(signal.aborted||id!==journalSeq)return;updateTracking(trackingInput(symbol,a));done++;}catch(e){if(signal.aborted||id!==journalSeq)return;errors.push(symbol+' '+e.message);if(e.status===429)break;}}}finally{if(id===journalSeq&&!signal.aborted){el('journal').innerHTML=journalMarkup(loadPlans());el('journalStatus').textContent=done+'/'+symbols.length+'종목 자료 검증 완료'+(errors.length?' · 미확인 '+errors.join(', '):'');refreshHome();}}}
  refreshHome();
  let catalogLimit=12,quoteQuestion=null,quoteController=null,quoteSeq=0,latestQuote=null,quoteState='idle';
  function inlineQuote(){const host=el('quoteInline');if(!host||!current||current.question.symbol!==quoteQuestion?.symbol)return;host.replaceChildren();if(latestQuote){const v=verifiedQuote(latestQuote,current.question.symbol);const strong=document.createElement('strong');strong.textContent=price(v.price);const label=document.createElement('span');label.textContent=(v.freshness==='recent'?'최근 제공사 시세':v.freshness==='delayed'?'지연 시세':'오래된 시세')+' · '+ageLabel(v.ageSeconds)+' · '+v.source;host.append(strong,label);}else{const span=document.createElement('span');span.textContent=quoteState==='failed'?'현재가 미확인 · 완료 일봉만 참고':'현재가 확인 중…';host.append(span);if(quoteState==='failed'){const b=document.createElement('button');b.type='button';b.className='eval-ghost';b.dataset.e='connectData';b.textContent='연결 확인';host.append(b);}}}
  const qTime=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'medium'});
  function renderQuote(q){
    const value=verifiedQuote(q,quoteQuestion.symbol);
    const label=value.freshness==='recent'?'최근 제공사 응답':value.freshness==='delayed'?'시세 지연':'오래된 시세';
    const ch=Number.isFinite(value.changePct)?'<span class="'+(value.changePct>=0?'gain':'loss')+'">'+signed(value.changePct)+' · 제공사 전일 종가 대비</span>':'';
    inlineQuote();
    el('quoteBody').innerHTML='<div class="eval-current-value"><strong>'+price(value.price)+'</strong><span class="eval-current-badge '+value.freshness+'">'+label+' · '+ageLabel(value.ageSeconds)+'</span>'+ch+'</div><p class="eval-small">시세 시각 '+esc(qTime.format(value.timestampMs))+' KST · '+esc(value.source)+' · '+esc(value.coverage)+'</p>';
  }
  async function requestQuote(question){
    quoteController?.abort();quoteController=new AbortController();const id=++quoteSeq;
    quoteQuestion=question;latestQuote=null;quoteState='loading';inlineQuote();el('quote').hidden=false;
    el('quoteTitle').textContent=question.symbol+' 최신 시세 조회';
    el('refreshQuote').disabled=true;
    el('quoteBody').innerHTML='<p class="eval-small">최신 시세 공급사를 확인하고 있어요…</p>';
    try{
      const r=await fetch('/api/data?'+new URLSearchParams({kind:'latest-price',symbol:question.symbol}),{cache:'no-store',signal:AbortSignal.any([quoteController.signal,AbortSignal.timeout(10000)])});
      if(id!==quoteSeq)return;
      if(!r.ok)throw Error(r.status===503?'현재가 공급사가 연결되지 않았거나 권한이 없어요. 아래 완료 일봉만 참고하세요.':r.status===429?'시세 조회 제한에 도달했어요. 잠시 후 새로고침하세요.':'최신 시세를 확인할 수 없어요. 아래 완료 일봉만 참고하세요.');
      const q=verifiedQuote(await r.json(),question.symbol);
      if(id!==quoteSeq)return;
      latestQuote=q;quoteState='received';renderQuote(q);
    }catch(e){if(id===quoteSeq){quoteState='failed';inlineQuote();el('autoQuote').checked=false;}if(id===quoteSeq)el('quoteBody').innerHTML='<p class="eval-quote-warning">'+esc(e.name==='TimeoutError'?'최신 시세 응답 시간이 초과됐어요.':e.message||'최신 시세 조회 실패')+'</p>';}
    finally{if(id===quoteSeq)el('refreshQuote').disabled=false;}
  }
  // Age label updates locally without requesting the supplier repeatedly.
  setInterval(()=>{if(latestQuote&&quoteQuestion&&root.getClientRects().length&&!document.hidden)renderQuote(latestQuote);},5000);
  setInterval(()=>{if(quoteQuestion&&el('autoQuote').checked&&!el('refreshQuote').disabled&&root.getClientRects().length&&!document.hidden)void requestQuote(quoteQuestion);},30000);
  function renderDirectory(reset=false){
    if(reset)catalogLimit=12;
    const q=el('search').value.trim(),category=el('category').value,items=searchCatalog(q,category);
    el('count').textContent=items.length+'개 종목 · '+Math.min(items.length,catalogLimit)+'개 표시';
    const direct=q.replace(/^\$/,'').toUpperCase();
    const extra=q&&/^[A-Z][A-Z0-9.-]{0,9}$/.test(direct)&&!catalog.some(x=>x.symbol===direct)
      ? '<button type="button" class="eval-catalog-ticker" data-symbol="'+esc(direct)+'"><strong>'+esc(direct)+'</strong><span>직접 티커 평가</span></button>':'';
    el('results').innerHTML=items.slice(0,catalogLimit).map(x=>'<button type="button" class="eval-catalog-ticker" data-symbol="'+esc(x.symbol)+'"><strong>'+esc(x.symbol)+'</strong><span>'+esc(x.name)+'</span></button>').join('')+extra;
    if(!items.length&&!extra)el('results').innerHTML='<p class="eval-small">검색 결과가 없어요. 영문 티커를 입력해 보세요.</p>';
    el('more').hidden=items.length<=catalogLimit;
  }
  el('search').addEventListener('input',()=>renderDirectory(true));
  el('category').addEventListener('change',()=>renderDirectory(true));
  el('more').addEventListener('click',()=>{catalogLimit+=12;renderDirectory();});
  renderDirectory();
  function showError(message,choices=[]){
    answer.hidden=false;el('empty').hidden=true;
    answer.innerHTML='<div class="eval-error"><strong>분석을 완료하지 못했어요</strong><p>'+esc(message)+'</p>'+choices.map(x=>'<button class="eval-ghost" type="button" data-choice="'+esc(x)+'">'+esc(x)+'</button>').join('')+'<button class="eval-ghost" type="button" data-e="again">다시 시도</button><button class="eval-ghost" type="button" data-e="connectData">데이터 연결 확인</button></div>';
  }
  async function run(raw) {
    stopJournal();lastQuery=raw;current=null;root.classList.add('simple-has-query');hideHome();const id=++seq;controller?.abort();controller=new AbortController();
    quoteController?.abort();++quoteSeq;latestQuote=null;quoteQuestion=null;el('quote').hidden=true;
    const question=parseQuestion(raw,{previousSymbol});
    if(question.error){el('submit').disabled=false;answer.setAttribute('aria-busy','false');showError(question.error,question.choices);return;}
    void requestQuote(question);
    answer.hidden=false;el('empty').hidden=true;answer.setAttribute('aria-busy','true');el('submit').disabled=true;
    answer.innerHTML='<div class="eval-loading"><i></i><div><strong>'+esc(question.symbol)+' 실제 가격을 확인하고 있어요</strong><p>완료 일봉과 '+esc(question.benchmark)+' 기준 시장을 검증한 다음 점수를 계산합니다.</p></div></div>';
    try{
      const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(25000)]);
      const [stockResult,marketResult]=question.symbol===question.benchmark?await Promise.allSettled([getBars(question.symbol,signal)]).then(x=>[x[0],x[0]]):await Promise.allSettled([getBars(question.symbol,signal),getBars(question.benchmark,signal)]);
      if(id!==seq)return;
      if(signal.aborted)throw signal.reason;
      if(stockResult.status==='rejected')throw stockResult.reason;
      const a=stockResult.value;
      if(marketResult.status==='rejected'){const data=trackingInput(question.symbol,a);updateTracking(data);answer.innerHTML=partialMarkup(question,data,marketResult.reason.message);return;}
      const b=marketResult.value;
      if(id!==seq)return;
      current=evaluateStock(question,a,b);previousSymbol=question.symbol;prefs=readPrefs(localStorage);prefs.recent=[question.symbol,...prefs.recent.filter(x=>x!==question.symbol)].slice(0,12);putPrefs(localStorage,prefs);el('context').hidden=false;el('context').textContent='현재 대화 종목: '+previousSymbol+' · “그럼 추매해도 돼?”라고 이어서 물어보세요.';answer.innerHTML=simpleMarkup(current);syncStar();inlineQuote();if(root.getClientRects().length)answer.scrollIntoView({block:'start',behavior:'instant'});
    }catch(e){if(id===seq)showError(e.name==='TimeoutError'?'조회 시간이 초과됐어요. 잠시 후 다시 평가해 주세요.':e.message||'데이터 검증에 실패했습니다.');}
    finally{if(id===seq){answer.setAttribute('aria-busy','false');el('submit').disabled=false;}}
  }
  input.addEventListener('input',()=>{const host=el('suggestions');host.innerHTML=suggestionMarkup(input.value);host.hidden=!host.innerHTML;});
  el('form').addEventListener('submit',e=>{e.preventDefault();run(input.value.trim());});
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!el('submit').disabled)run(input.value.trim());}});
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.symbol||b.dataset.choice){const s=b.dataset.symbol||b.dataset.choice;input.value=s;el('catalog').open=false;run(s);}
    if(b.dataset.e==='refreshQuote'&&quoteQuestion){void requestQuote(quoteQuestion);}
    if(b.dataset.e==='again'){run(lastQuery||input.value.trim());}
    if(b.dataset.e==='advanced'&&current)openResearch?.(current.question.symbol);
    if(b.dataset.e==='daily')openDaily?.();
    if(b.dataset.e==='connectData')openData?.();
    if(b.dataset.e==='briefRefresh')void homeBrief(el('brief'));
    if(b.dataset.e==='track'&&current){trackCurrent(current,root);refreshHome();}
    if(b.dataset.e==='favorite'&&current){prefs=readPrefs(localStorage);const symbol=current.question.symbol,on=prefs.favorites.includes(symbol);if(!on&&prefs.favorites.length>=30){b.title='관심종목 최대 30개';return;}prefs.favorites=on?prefs.favorites.filter(x=>x!==symbol):[symbol,...prefs.favorites];if(!putPrefs(localStorage,prefs)){prefs=readPrefs(localStorage);b.title='저장 실패';}syncStar();refreshHome();}
    if(b.dataset.e==='journalOpen')openJournal();
    if(b.dataset.e==='journalRefresh')void refreshJournal();
    if(b.dataset.e==='share'&&current)void shareCard(current).catch(()=>{b.textContent='공유 실패 · 재시도';});
    if(b.dataset.e==='contextFetch'&&current){const host=el('evidence');b.disabled=true;void loadEvidence(current,host,controller.signal).finally(()=>{b.disabled=false;});}
    if(b.dataset.e==='home')goHome();
  });
  return {openJournal,goHome,selectSymbol(symbol){input.value=symbol;void run(symbol);}};
}
