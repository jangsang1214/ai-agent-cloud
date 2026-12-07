import {parseQuestion,evaluateStock} from './model.js';
import './panel.css';
import {catalog,categories,searchCatalog} from './catalog.js';
import {verifiedQuote,ageLabel} from './quote.js';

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
async function getBars(symbol,signal){
  const response=await fetch('/api/bars?'+new URLSearchParams({symbol,days:'100'}),{signal,cache:'no-store'});
  if(!response.ok)throw Error(response.status===429?'데이터 조회 제한에 도달했어요. 잠시 후 다시 평가해 주세요.':response.status===404?'해당 종목의 일봉을 찾지 못했어요. 티커를 확인해 주세요.':'실제 일봉을 불러오지 못했어요. 잠시 후 다시 시도하세요.');
  return response.json();
}
function resultMarkup(r){
  const scoreTone=r.score>=65?'high':r.score>=45?'mid':'low';
  return `
    <div class="eval-response-head"><div><span class="eval-kicker">ATLAS 평가 · ${esc(intentNames[r.question.intent])}</span><h2>${esc(r.question.symbol)} <small>${esc(r.question.name)}</small></h2><p class="eval-small">${esc(r.asOf)} 미국 정규장 종가 · 실시간 아님</p></div><span class="eval-status ${r.status}">${r.status==='positive'?'상승 구조':r.status==='caution'?'위험 점검':'조건 확인'}</span></div>
    <div class="eval-overview">
      <div class="eval-scorebox"><div class="eval-ring ${scoreTone}" style="--score:${r.score}%"><div><strong>${r.score}</strong><span>/100</span></div></div><div><strong>일봉 기술 점수</strong><small>상승 확률이 아니에요</small></div></div>
      <div class="eval-pricebox"><span>마지막 정규장 종가</span><strong>${price(r.price)}</strong><span class="${r.change>=0?'gain':'loss'}">${signed(r.change)} <small>전 거래일 대비</small></span><div class="eval-spark ${r.prices.at(-1)>=r.prices[0]?'gain':'loss'}">${spark(r.prices)}</div><small>최근 30개 거래일 · 종가</small></div>
    </div>
    <div class="eval-verdict ${r.status}"><span>한 줄 판단</span><h3>${esc(r.headline)}</h3><p>${esc(r.summary)}</p></div>
    <div class="eval-factor-area"><h3>왜 이 점수인가요?</h3><div class="eval-factors">${r.factors.map(f=>`<div class="eval-factor"><div><strong>${esc(f.label)}</strong><span>${f.score}<small>/100</small></span></div><div class="eval-bar"><i style="width:${f.score}%"></i></div><small>${esc(f.detail)}</small></div>`).join('')}</div></div>
    <div class="eval-levels"><h3>기억할 가격</h3><div><article><span>20일 저점</span><strong>${price(r.support)}</strong></article><article><span>20일 고점</span><strong>${price(r.resistance)}</strong></article>${r.zone?`<article class="eval-ote"><span>일봉 ${r.zoneDirection==='bull'?'상승':'하락'} OTE</span><strong>${price(r.zone[0])}–${price(r.zone[2])}</strong></article>`:''}</div><p class="eval-small">과거 기술적 참고 구간입니다. 목표가·손절가·자동주문이 아닙니다.</p></div>
    <div class="eval-missing"><span>아직 확인되지 않은 데이터</span><p>최신 실적·가이던스·기업 가치·뉴스, 장중 시세 및 실제 체결 기반 VP/VWAP은 점수에 포함하지 않았어요.</p>${r.warnings.map(w=>'<p>'+esc(w)+'</p>').join('')}</div>
    <details class="eval-detail"><summary>자세한 지표와 평가 방식</summary><div class="eval-data-grid"><article><span>RSI (14)</span><strong>${n(r.metrics.rsi14,1)}</strong></article><article><span>20일 수익률</span><strong>${signed(r.metrics.return20)}</strong></article><article><span>60일 수익률</span><strong>${signed(r.metrics.return60)}</strong></article><article><span>ATR (%)</span><strong>${n(r.metrics.atrPct,1)}%</strong></article><article><span>20일 변동성 (연율)</span><strong>${n(r.metrics.realizedVol20,1)}%</strong></article><article><span>유동성 스윕</span><strong>${r.sweep?esc(r.sweep.direction==='bull'?'상승':'하락')+' '+price(r.sweep.level):'미확인'}</strong></article></div><p>시장 20%, 추세·상대강도 30%, 일봉 구조 20%, 거래량 10%, 위험 안정성 20%의 규칙 기반 가중 점수. 다른 종류의 점수와 섞지 않습니다. 일봉 데이터 ${r.bars}개, 벤치마크 ${esc(r.question.benchmark)}, ${esc(sourceNames[r.source]||r.source)}, ${esc(r.adjustment==='raw'?'분할·배당 미조정':r.adjustment)}. 과거 실적을 보장하지 않으며 글로벌 학습 모델의 예측값도 아닙니다.</p></details>
    <div class="eval-actions"><button type="button" data-e="again" class="eval-ghost">다시 평가</button><button type="button" data-e="advanced" class="eval-ghost">종합 리서치로 이동 →</button></div>
    <p class="eval-disclaimer">개인용 투자 연구 도구이며 재정 자문가가 아닙니다. 실제 매매 결정과 주문은 사용자에게 있습니다.</p>`;
}
export function mountEvaluation(root,{openResearch}={}){
  root.innerHTML=`
    <div class="eval-welcome"><div class="eval-kicker"><i></i> ATLAS · STOCK INTELLIGENCE</div><h1>어떤 주식이<br class="eval-mobile-break"> 궁금해요?</h1><p>최신 제공사 시세와 완료 일봉 분석을 분리해 보여드려요.</p></div>
    <section class="eval-composer" aria-label="주식 평가">
      <label for="atlasQuestion">종목명 또는 질문</label>
      <form data-e="form"><textarea id="atlasQuestion" maxlength="240" rows="2" placeholder="예: 아이온큐 지금 매수해도 돼?"></textarea><button type="submit" class="eval-submit" data-e="submit"><span>주식 평가</span><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></form>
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
    <section class="eval-answer" data-e="answer" aria-live="polite" aria-busy="false" hidden></section>
    <div class="eval-empty" data-e="empty"><span class="eval-empty-mark"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 18 9 12l4 4 8-10M15 6h6v6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></span><div><strong>한 번의 질문으로 핵심만</strong><p>100점 기술 평가, 마지막 종가, 판단 근거, 위험과 주요 가격대가 이곳에 표시됩니다.</p></div></div>
    <div class="eval-footer"><span>실제 데이터만 사용 · 조회 실패 시 점수 미표시</span><span>투자 연구용 · 자동매매 없음</span></div>`;
  const el=k=>root.querySelector('[data-e="'+k+'"]'), input=root.querySelector('#atlasQuestion');
  let controller=null,seq=0,current=null,lastQuery='',previousSymbol=null;
  const answer=el('answer');
  let catalogLimit=12,quoteQuestion=null,quoteController=null,quoteSeq=0,latestQuote=null;
  const qTime=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'medium'});
  function renderQuote(q){
    const value=verifiedQuote(q,quoteQuestion.symbol);
    const label=value.freshness==='recent'?'최근 제공사 응답':value.freshness==='delayed'?'시세 지연':'오래된 시세';
    const ch=Number.isFinite(value.changePct)?'<span class="'+(value.changePct>=0?'gain':'loss')+'">'+signed(value.changePct)+' · 제공사 전일 종가 대비</span>':'';
    el('quoteBody').innerHTML='<div class="eval-current-value"><strong>'+price(value.price)+'</strong><span class="eval-current-badge '+value.freshness+'">'+label+' · '+ageLabel(value.ageSeconds)+'</span>'+ch+'</div><p class="eval-small">시세 시각 '+esc(qTime.format(value.timestampMs))+' KST · '+esc(value.source)+' · '+esc(value.coverage)+'</p>';
  }
  async function requestQuote(question){
    quoteController?.abort();quoteController=new AbortController();const id=++quoteSeq;
    quoteQuestion=question;latestQuote=null;el('quote').hidden=false;
    el('quoteTitle').textContent=question.symbol+' 최신 시세 조회';
    el('refreshQuote').disabled=true;
    el('quoteBody').innerHTML='<p class="eval-small">최신 시세 공급사를 확인하고 있어요…</p>';
    try{
      const r=await fetch('/api/data?'+new URLSearchParams({kind:'latest-price',symbol:question.symbol}),{cache:'no-store',signal:AbortSignal.any([quoteController.signal,AbortSignal.timeout(10000)])});
      if(id!==quoteSeq)return;
      if(!r.ok)throw Error(r.status===503?'현재가 공급사가 연결되지 않았거나 권한이 없어요. 아래 완료 일봉만 참고하세요.':r.status===429?'시세 조회 제한에 도달했어요. 잠시 후 새로고침하세요.':'최신 시세를 확인할 수 없어요. 아래 완료 일봉만 참고하세요.');
      const q=verifiedQuote(await r.json(),question.symbol);
      if(id!==quoteSeq)return;
      latestQuote=q;renderQuote(q);
    }catch(e){if(id===quoteSeq)el('autoQuote').checked=false;if(id===quoteSeq)el('quoteBody').innerHTML='<p class="eval-quote-warning">'+esc(e.name==='TimeoutError'?'최신 시세 응답 시간이 초과됐어요.':e.message||'최신 시세 조회 실패')+'</p>';}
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
    answer.innerHTML='<div class="eval-error"><strong>평가할 종목을 확인해 주세요</strong><p>'+esc(message)+'</p>'+choices.map(x=>'<button class="eval-ghost" type="button" data-choice="'+esc(x)+'">'+esc(x)+'</button>').join('')+'<button class="eval-ghost" type="button" data-e="again">다시 시도</button></div>';
  }
  async function run(raw) {
    lastQuery=raw;current=null;const id=++seq;controller?.abort();controller=new AbortController();
    quoteController?.abort();++quoteSeq;latestQuote=null;quoteQuestion=null;el('quote').hidden=true;
    const question=parseQuestion(raw,{previousSymbol});
    if(question.error){el('submit').disabled=false;answer.setAttribute('aria-busy','false');showError(question.error,question.choices);return;}
    void requestQuote(question);
    answer.hidden=false;el('empty').hidden=true;answer.setAttribute('aria-busy','true');el('submit').disabled=true;
    answer.innerHTML='<div class="eval-loading"><i></i><div><strong>'+esc(question.symbol)+' 실제 가격을 확인하고 있어요</strong><p>완료 일봉과 '+esc(question.benchmark)+' 기준 시장을 검증한 다음 점수를 계산합니다.</p></div></div>';
    try{
      const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(25000)]);
      const a=await getBars(question.symbol,signal);
      const b=question.symbol===question.benchmark?a:await getBars(question.benchmark,signal);
      if(id!==seq)return;
      current=evaluateStock(question,a,b);previousSymbol=question.symbol;el('context').hidden=false;el('context').textContent='현재 대화 종목: '+previousSymbol+' · “그럼 추매해도 돼?”라고 이어서 물어보세요.';answer.innerHTML=resultMarkup(current);
    }catch(e){if(id===seq)showError(e.name==='TimeoutError'?'조회 시간이 초과됐어요. 잠시 후 다시 평가해 주세요.':e.message||'데이터 검증에 실패했습니다.');}
    finally{if(id===seq){answer.setAttribute('aria-busy','false');el('submit').disabled=false;}}
  }
  el('form').addEventListener('submit',e=>{e.preventDefault();run(input.value.trim());});
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!el('submit').disabled)run(input.value.trim());}});
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.symbol||b.dataset.choice){const s=b.dataset.symbol||b.dataset.choice;input.value=s;el('catalog').open=false;run(s);}
    if(b.dataset.e==='refreshQuote'&&quoteQuestion){void requestQuote(quoteQuestion);}
    if(b.dataset.e==='again'){run(lastQuery||input.value.trim());}
    if(b.dataset.e==='advanced'&&current)openResearch?.(current.question.symbol);
  });
}
