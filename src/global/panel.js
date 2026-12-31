import initial from './initial-report.json';
import './panel.css';

const regions=new Intl.DisplayNames(['ko'],{type:'region'});
const fmt=n=>n.toLocaleString('ko-KR'), pct=n=>Number.isFinite(n)?(n*100).toFixed(1)+'%':'—', dec=n=>Number.isFinite(n)?n.toFixed(4):'—';
const tracked=['US','KR','JP','CN','HK','TW','IN','SG','AU','NZ','GB','DE','FR','CH','IT','ES','NL','SE','NO','DK','FI','BE','CA','MX','BR','AR','CL','ZA','IL','SA','AE','TR','ID','MY','TH','PH','VN','RU'];
const today = new Date(Date.now()-86400000).toISOString().slice(0,10);
const elt=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};

export function mountGlobal(root){
  if(!root)return;
  root.innerHTML=`
  <p class="eyebrow">ATLAS · GLOBAL EQUITY LEARNING</p>
  <h2>글로벌 주식 학습 센터</h2>
  <p class="muted">실제 거래소 일봉을 이용한 다음 거래일 방향 분류 실험. 전 세계 상장 종목 전체 학습이나 실시간 데이터 연결이 아닙니다.</p>
  <div class="global-kpis" data-g="stats"></div>
  <div data-g="verdict" class="global-verdict" role="status"></div>
  <p data-g="period" class="muted"></p>
  <div class="global-scroll"><table class="global-table"><thead><tr><th>시장</th><th>종목</th><th>일봉</th><th>검증 표본</th><th>방향 적중</th><th>기준 적중</th><th>Brier / 기준 ↓</th><th>최신 일봉</th></tr></thead><tbody data-g="markets"></tbody></table></div>
  <p class="muted">기준: 학습 기간 상승 비율만 이용한 상수 분류기. 전체는 공통 기준, 시장별 행은 해당 시장 학습 기간 기준. Brier는 작을수록 좋습니다. 적중률은 수익률이 아닙니다.</p>
  <details class="global-details"><summary>미학습 시장·데이터 범위</summary><div data-g="coverage" class="global-coverage"></div><p class="muted">나머지 모든 시장도 파일 확보 전에는 미학습입니다. 해외 CFD 호가·지수·ETF는 주식 거래 데이터와 분리합니다. 국가 목록은 확장 예시이지 각국 거래소 전체 목록이 아닙니다.</p></details>
  <details class="global-details"><summary>학습 자료 가져오기 · 무료 로컬 재학습</summary>
    <p class="muted">이용권한 있는 주식 일봉 JSON만 가져옵니다. 원본 파일은 브라우저 밖으로 전송하지 않습니다. 파일은 40MB·250,000 일봉 이하. 학습 완료일 이후의 데이터로 시간순 검증합니다. 가져온 모델은 현재 탭에서만 유지되며 내보내기로 보관할 수 있습니다.</p>
    <div class="research-controls global-import">
      <label>일봉 JSON <input type="file" data-g="file" accept=".json,application/json"></label>
      <label>학습 종료일 <input type="date" data-g="cutoff" value="${initial.cutoff}" max="${today}"></label>
      <label>검증 종료일 <input type="date" data-g="asOf" value="${initial.asOf}" max="${today}"></label>
      <label class="global-confirm"><input type="checkbox" data-g="permission"> 실제 거래소 데이터·이용권한·완료 세션 확인</label>
      <button class="ghost-btn" type="button" data-g="train">로컬 학습 시작</button>
      <button class="ghost-btn" type="button" data-g="reset">기본 모델 복원</button>
    </div>
    <p data-g="importStatus" role="status"></p>
    <button class="ghost-btn" type="button" data-g="export">학습 결과 내보내기 (원본 제외)</button>
    <details><summary>필수 JSON 형식</summary><pre data-g="schema"></pre><p class="muted">위 형식은 메타데이터 예시이며 빈 bars 배열은 학습되지 않습니다. 각 bars 항목은 date, open, high, low, close, volume. 최소 2종목 및 학습·검증 표본 필요. 시장은 ISO 2자리, 통화는 ISO 3자리. 같은 종목의 거래소 코드를 일관되게 유지해야 합니다.</p></details>
  </details>
  <details class="global-details"><summary>검증 방법 및 한계</summary>
   <ul data-g="limits"></ul>
   <p class="muted">1·5·20일 로그 수익률, 20일 변동성, 거래량 비율, 당일 고저폭을 모델에 적용. 학습 기간만으로 표준화 및 계수 산출, 종목별 동일 비중 학습, 사전에 정한 모델·설정으로 이후 날짜 검증. 큰 가격 단절 및 비거래일 자료는 제외. 기준을 넘겨도 실거래 승인은 하지 않습니다.</p>
   <p><a href="https://getmarkethistory.com/docs/terms" target="_blank" rel="noopener noreferrer">Market History 이용 조건</a> · <a href="https://getmarkethistory.com/docs/datasets" target="_blank" rel="noopener noreferrer">데이터 정의</a> · <a href="https://getmarkethistory.com/docs/guides/global-stock-market-historical-data" target="_blank" rel="noopener noreferrer">실제 주식과 CFD의 차이</a></p>
  </details>`;
  const el=k=>root.querySelector('[data-g="'+k+'"]');
  let report=initial,worker=null;
  el('schema').textContent=JSON.stringify({schema:'atlas-equity-daily-v1',series:[{market:'KR',exchange:'XKRX',symbol:'종목코드',currency:'KRW',kind:'equity',priceBasis:'exchange-traded',adjustment:'raw',source:'실제 데이터 출처',license:'학습 이용권한',bars:[]}]},null,2);
  function render(){
    const c=report.coverage,m=report.overall;
    const entries=[['표본 시장',fmt(c.markets)+'개'],['학습 종목',fmt(c.trainedInstruments)+'개'],['실제 일봉',fmt(c.bars)+'개'],['방향 적중률',pct(m.accuracy)],['검증 표본',fmt(c.testSamples)+'개']];
    el('stats').replaceChildren(...entries.map(([label,value])=>{const e=elt('div');e.append(elt('small',label),elt('strong',value));return e;}));
    const pass=m.brier<m.baselineBrier&&m.accuracy>m.baselineAccuracy;
    el('verdict').textContent=pass?'연구 전용 · 이 표본에서 기준을 상회했지만 다른 기간·거래비용 검증 전에는 매매 신호 사용 금지':'연구 전용 · 단순 기준을 완전히 상회하지 못해 매매 신호 사용 금지';
    el('period').textContent='학습 '+fmt(c.trainSamples)+'개 (정답 날짜 '+report.cutoff+'까지) · 이후 검증 '+fmt(c.testSamples)+'개 · 검증 자료 기준 '+report.asOf+' · 기준 적중 '+pct(m.baselineAccuracy)+' · Brier '+dec(m.brier)+' / 기준 '+dec(m.baselineBrier)+' · 큰 단절/비거래 구간 '+c.skippedBreaks+'건';
    el('markets').replaceChildren(...report.markets.map(x=>{const tr=elt('tr');const arr=[regions.of(x.market)+' · '+x.exchanges.join(', '),x.trainedInstruments+'/'+x.availableInstruments,fmt(x.bars),fmt(x.metrics?.samples||0),pct(x.metrics?.accuracy),pct(x.metrics?.baselineAccuracy),dec(x.metrics?.brier)+' / '+dec(x.metrics?.baselineBrier),x.lastDate];tr.replaceChildren(...arr.map(v=>elt('td',v)));return tr;}));
    const covered=new Map(report.markets.map(m=>[m.market,m]));
    el('coverage').replaceChildren(...[...new Set([...tracked,...covered.keys()])].map(m=>{const r=covered.get(m),e=elt('span',regions.of(m)+' · '+(r?.trainedInstruments?'표본 학습 '+r.trainedInstruments+'종목':r?'표본 부족':'미학습'));e.className=r?.trainedInstruments?'sample':'missing';return e;}));
    el('limits').replaceChildren(...report.limitations.map(s=>elt('li',s)));
  }
  function stop(){if(worker){worker.terminate();worker=null;}el('train').disabled=false;}
  el('reset').onclick=()=>{stop();report=initial;render();el('importStatus').textContent='기본 표본 모델을 복원했습니다.';};
  el('train').onclick=()=>{
    const file=el('file').files?.[0],cutoff=el('cutoff').value,asOf=el('asOf').value;
    if(!el('permission').checked||!file){el('importStatus').textContent='파일을 선택하고 이용권한 및 완료 세션을 확인하세요.';return;}
    if(file.size>40*1024*1024||!cutoff||!asOf||cutoff>=asOf||asOf>today){el('importStatus').textContent='파일 크기 또는 완료 세션 날짜를 확인하세요.';return;}
    stop();el('train').disabled=true;el('importStatus').textContent='원본을 업로드하지 않고 이 기기에서 학습·검증 중…';
    worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{stop();if(!data.ok){el('importStatus').textContent='학습 보류: '+data.error;return;}report=data.report;render();el('importStatus').textContent='로컬 학습 및 검증 완료. 연구 모드에만 적용했습니다.';};
    worker.onerror=()=>{stop();el('importStatus').textContent='학습 작업 오류. 파일 또는 기기 메모리를 확인하세요.';};
    worker.postMessage({file,cutoff,asOf});
  };
  el('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const a=elt('a');a.href=url;a.download='atlas-global-model-'+report.asOf+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  render();
}
