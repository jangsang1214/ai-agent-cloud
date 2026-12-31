import './quant.css';
import { dataset, forecast, walkForward, forecastMetrics, calibrationReference, recordForecast, settleJournal, rankCandidates, portfolioRisk, catalystScan, optionsIntelligence, orderFlow, sentimentReview } from './engine.js';

const n=(v,d=2)=>Number.isFinite(v)?v.toFixed(d):'미확인';
const p=v=>Number.isFinite(v)?n(v*100,1)+'%':'미확인';
const pct=v=>Number.isFinite(v)?n(v)+'%':'미확인';
const dollar=v=>Number.isFinite(v)?'$'+n(v):'미확인';
const names={bull:'상승 추세',bear:'하락 추세',range:'혼조/횡보'};
const storeKey='atlas.quant.journal.v1';
function readJournal(){try{const j=JSON.parse(localStorage.getItem(storeKey)||'[]');return Array.isArray(j)?j:[];}catch{return [];}}
function writeJournal(j){localStorage.setItem(storeKey,JSON.stringify(j));}
function appendRows(root,rows){
  root.replaceChildren(...rows.map(([label,value])=>{
    const div=document.createElement('div'),k=document.createElement('span'),v=document.createElement('strong');
    k.textContent=label;v.textContent=value;div.append(k,v);return div;
  }));
}
function table(root,headers,rows){
  const t=document.createElement('table'),h=document.createElement('thead'),b=document.createElement('tbody');
  const tr=document.createElement('tr');for(const x of headers){const th=document.createElement('th');th.textContent=x;tr.append(th);}h.append(tr);
  for(const row of rows){const r=document.createElement('tr');for(const x of row){const td=document.createElement('td');td.textContent=x;r.append(td);}b.append(r);}
  t.append(h,b);root.replaceChildren(t);
}
const template={datasets:[{symbol:'IONQ',source:'공식 출처 또는 이용권한이 있는 데이터 제공자',kind:'historical',currency:'USD',adjustment:'split-adjusted',authorizedForAnalysis:true,benchmarkSymbol:'QQQ',bars:[],benchmarkBars:[]}],positions:[],cash:0,events:[],options:null,flow:null,sentiment:null};
const marketInput=(x,symbol,benchmark,peer)=>({symbol,benchmarkSymbol:benchmark,source:x.source,kind:'historical',currency:'USD',adjustment:x.adjustment,authorizedForAnalysis:true,bars:x.bars,benchmarkBars:peer?.bars??[]});

export function mountQuant(root){
  if(!root)return;
  root.innerHTML=`
  <p class="eyebrow">ATLAS · QUANT INTELLIGENCE</p><h2>예측 · 검증 · 리스크 연구실</h2>
  <p class="muted">과거 유사 사례의 실제 이후 수익률로 조건부 확률을 추정합니다. 점수와 통계적 확률은 다릅니다. 일봉 기반 연구이며 장중 예측·자동 주문 기능은 아닙니다.</p>
  <div class="quant-tools research-controls">
    <label>종목<input data-q="symbol" value="IONQ" maxlength="10"></label>
    <label>벤치마크<input data-q="bench" value="QQQ" maxlength="10"></label>
    <label>예측 기간<select data-q="horizon"><option value="1">다음 거래일</option><option value="5">5거래일</option><option value="10">10거래일</option></select></label>
    <label>상승 목표(%)<input type="number" data-q="target" min=".1" max="50" step=".1" value="5"></label>
    <label>매매 확률 기준(%)<input type="number" data-q="threshold" min="50" max="95" value="60"></label>
    <label>왕복 비용(bp)<input type="number" data-q="cost" min="0" max="500" value="20"></label>
    <button class="ghost-btn" data-q="fetch" type="button">실제 과거 일봉 조회</button>
    <label>비교 종목 (최대 12)<input data-q="batchSymbols" value="QLD, IONQ" placeholder="AAPL, MSFT"></label><button class="ghost-btn" data-q="batch" type="button">입력 종목 스캔</button>
    <label>데이터 파일 JSON<input data-q="file" type="file" accept=".json,application/json"></label>
    <button class="ghost-btn" data-q="template" type="button">데이터 형식 내려받기</button>
  </div>
  <p data-q="status" role="status" class="muted">가격 데이터 없음. 직접 조회 또는 분석권한이 있는 파일을 가져오세요.</p>
  <section class="quant-section"><h3>01 · 조건부 확률 / 시장 국면</h3><div class="quant-metrics" data-q="forecast"></div><p class="muted">종가 대비 상승 및 장중 고가 목표 도달 빈도(가산 평활). 유사 사례의 10~90% 분위수는 예측 구간 보장이 아닙니다. 조정가격 기준.</p>
  <button class="ghost-btn" data-q="record" disabled type="button">예측 원본 기록</button></section>
  <section class="quant-section"><h3>02 · 순차 표본 외 검증</h3><div class="quant-metrics" data-q="backtest"></div><p class="muted">앞 60%는 초기 학습, 뒤 40%는 순차 평가. 신호 다음 시가 진입, 지정일 종가 청산. 보유 기간 중 중복 진입 없음. 비용 포함, 일종가 평가 손실만. 세금·환율·체결충격·상장폐지 편향 미반영.</p><div data-q="calibration" class="quant-table"></div></section>
  <section class="quant-section"><h3>03 · 예측 일지 / 검증</h3><div class="quant-metrics" data-q="journal"></div><div data-q="journalRows" class="quant-table"></div><p class="muted">이 브라우저에 저장됩니다. 이후 동일 출처·가격 조정방식 일봉을 읽을 때 결과 대조. 과거 시점 재현은 사전 기록 성과와 구분합니다. 매 새 일봉으로 유사 사례를 갱신하고 이전 순차 평가로 확률 보정을 참고합니다. 모델 파라미터 자동 최적화는 하지 않습니다.</p></section>
  <section class="quant-section"><h3>04 · 입력 유니버스 스캔 / 포트폴리오</h3><div class="research-controls"><label>보유 수량 (종목:주수)<input data-q="positions" placeholder="IONQ:70, QLD:50"></label><label>현금 USD<input data-q="cash" type="number" min="0" step=".01" value="0"></label><button class="ghost-btn" data-q="riskApply" type="button">포트폴리오 계산</button></div><div class="quant-table" data-q="ranking"></div><div class="quant-metrics" data-q="risk"></div><p class="muted">가져온 종목만 비교. 동일 기준일·벤치마크·실제 데이터만 순위화합니다. 20일 평균 거래대금 200만 USD, 주가 $5 이상. 포트폴리오는 현재 수량 고정, 과거 동일 거래일 가격으로 재현합니다.</p></section>
  <section class="quant-section"><h3>05 · 이벤트 / 옵션 / 체결 / 심리</h3><div class="quant-metrics" data-q="extra"></div><div data-q="events"></div><p class="muted">이용권한이 있는 외부 스냅샷에 한해 계산합니다. 원본 API 조회는 데이터 연결 센터에서 가능합니다. 자동 점수 반영·실시간 기관수급은 미연결입니다. 스냅샷의 출처 표기는 독립 검증을 대체하지 않습니다. 딜러 방향별 감마는 표시하지 않습니다.</p></section>
  `;
  const $=k=>root.querySelector('[data-q="'+k+'"]');
  let series=[],active=null,latest=null,extras={},seq=0;
  const opts=()=>({horizon:Number($('horizon').value),target:Number($('target').value),threshold:Number($('threshold').value)/100,costBps:Number($('cost').value)});
  const info=s=>$('status').textContent=s;
  const setRows=(k,rows)=>appendRows($(k),rows);
  function journal(){
    let j=readJournal();
    let settled=j;for(const d of series)settled=settleJournal(settled,d);
    try{if(JSON.stringify(j)!==JSON.stringify(settled))writeJournal(settled);}catch{info('일지 저장 실패: 브라우저 저장 공간을 확인하세요.');}
    const done=settled.filter(e=>e.prospective===true&&Number.isFinite(e.actual));
    const met=forecastMetrics(done);
    setRows('journal', [['기록',settled.length+'건'],['사전 기록 검증',done.length+'건'],['사전 Brier (낮을수록)',n(met?.brier,3)],['사전 방향 적중',p(met?.accuracy)]]);
    table($('journalRows'),['종목 / 기준일','기간','상승 추정','실제 수익률','검증 구분'],settled.slice(-10).reverse().map(e=>[e.symbol+' / '+e.asOf,e.horizon+'일',p(e.pUp),pct(e.actual),Number.isFinite(e.actual)?e.prospective?'사전 기록':'과거 재현':'결과 대기']));
  }
  function render(){
    latest=null;$('record').disabled=true;
    const cfg=opts();
    // Always clear stale panels before computing a new result.
    for(const k of ['forecast','backtest','risk','extra'])setRows(k,[['상태','데이터 부족 또는 미조회']]);
    for(const k of ['calibration','ranking','events'])$(k).replaceChildren();
    if(active){
      const f=forecast(active.bars,active.benchmarkBars,cfg);
      const bt=walkForward(active.bars,active.benchmarkBars,cfg);
      const mark=active.kind==='demo'?'연습용':'입력된 과거 자료';
      if(f){
        latest={...f,symbol:active.symbol,source:active.source,adjustment:active.adjustment,kind:active.kind,expected:f.mean};
        $('record').disabled=active.kind!=='historical';
        setRows('forecast',[
          ['기준',active.symbol+' · '+f.asOf+' ET · '+mark+' · '+active.source+' · '+active.adjustment],
          ['종가',dollar(f.base)],['상승 추정(조건부)',p(f.pUp)],['순차 검증 기반 보정 참고',(()=>{const c=calibrationReference(f.pUp,bt?.records??[]);return c?p(c.estimate)+' · 비교 '+c.n+'건':'동일 확률 구간 평가 20건 미만';})()],['목표가 도달 추정 ('+cfg.target+'%)',p(f.pTouch)],
          ['예상 평균 · 중앙값',pct(f.mean)+' / '+pct(f.median)],['유사 사례 10~90% 범위',pct(f.p10)+' ~ '+pct(f.p90)],
          ['비중복 유사 사례',f.n+'건 · 거리 '+n(f.distance,3)],['시장 국면',f.regime?names[f.regime.trend]+(f.regime.stress?' · 고변동성':''):'벤치마크 부족'],
          ['시장 대비 20일 상대강도',Number.isFinite(f.relative)?n(f.relative)+'%p':'미확인']
        ]);
      }else setRows('forecast',[['상태','비중복 사례 25건 및 최소 101일봉 필요. 기간이 길면 더 많은 일봉이 필요합니다.']]);
      if(bt){
        const m=bt.performance;
        setRows('backtest',[['검증기간',bt.start+' ~ '+bt.end],['예측 평가',m.n+'건'],['방향 적중률',p(m.accuracy)],['상승 Brier / 단순 빈도',n(m.brier,3)+' / '+n(m.baselineBrier,3)],
          ['확률 보정 Brier / 원본 (동일 표본)',n(m.calibratedBrier,3)+' / '+n(m.rawBrierComparable,3)+' · '+m.calibrationCount+'건'],['목표 도달 Brier',n(m.touchBrier,3)],['10~90% 구간 실제 포함',p(m.rangeCoverage)],['수익률 절대오차',n(m.returnMAE)+'%p'],
          ['모의 매매',bt.trades.length+'건 · 승률 '+p(bt.winRate)],['비용 차감 누적수익',pct(bt.net)],['매수보유 비교',pct(bt.buyHold)],['최대 종가 낙폭',pct(bt.maxDrawdown)],['거래 수익/손실 비율',n(bt.profitFactor)]]);
        table($('calibration'),['예측 구간','건수','평균 예측','실제 상승률'],m.bins.map(b=>[p(b.from)+'~'+p(b.to),b.n,p(b.forecast),p(b.observed)]));
      }
      const peers=series.filter(d=>d.kind===active.kind&&d.source===active.source&&d.adjustment===active.adjustment&&d.benchmarkSymbol===active.benchmarkSymbol&&Boolean(d.benchmarkBars.length)===Boolean(active.benchmarkBars.length)&&d.bars.at(-1)?.date===active.bars.at(-1)?.date);
      const ranked=rankCandidates(peers,cfg);
      table($('ranking'),['종목','기준일','상승 추정','평균 수익','20일 상대강도'],ranked.map(x=>[x.symbol,x.asOf,p(x.pUp),pct(x.mean),Number.isFinite(x.relative)?n(x.relative)+'%p':'미확인']));
    }
    const positions=Array.isArray(extras.positions)?extras.positions:[];
    const pos=positions.map(x=>({...x,bars:series.find(d=>d.symbol===x.symbol&&d.kind==='historical')?.bars??[]}));
    const risk=portfolioRisk(pos,extras.cash??0);
    if(risk)setRows('risk',[['USD 평가액',dollar(risk.total)],['집중도',risk.concentration.map(x=>x.symbol+' '+p(x.weight)).join(' · ')],['현금 비중',p(risk.cashWeight)],['연환산 변동성',pct(risk.vol)],['최근 '+risk.sessions+'일 고정수량 최대 낙폭',pct(risk.maxDrawdown)],['하위 5% 일수익률 (관측)',pct(risk.empirical5)]]);
    const o=optionsIntelligence(extras.options),f=orderFlow(extras.flow),s=sentimentReview(extras.sentiment);
    setRows('extra',[
      ['옵션',o?'거래량 P/C '+n(o.putCallVolume)+' · OI P/C '+n(o.putCallOI)+' · OI 가중 IV '+pct(o.weightedIV)+' · IV 포함률 '+p(o.ivCoverage)+' · '+o.asOf+' · '+o.scope:'미연결 / 자료 없음'],
      ['감마',o&&Number.isFinite(o.grossGammaPer1pct)?'제공된 계약의 무방향 총감마 / 1% 주가 변화 '+dollar(o.grossGammaPer1pct)+' · 포함률 '+p(o.gammaCoverage):'방향 및 총감마 미확인'],
      ['체결',f?'공격 매수/매도 불균형 '+p(f.imbalance)+' · 분류량 '+p(f.coverage)+' · 범위 VWAP '+dollar(f.vwap)+' · '+f.venue+' · '+f.asOf:'미연결 / 자료 없음'],
      ['호가',f?'제공 호가 잔량 불균형 '+p(f.quoteImbalance):'미확인'],
      ['심리·기관',s?'공매도 잔고 '+pct(s.shortInterestPct)+' · 이전 '+pct(s.priorShortInterestPct)+' · 상환일 '+n(s.daysToCover)+' · 뉴스 점수 '+n(s.newsSentiment)+' · 기관 순주식수 '+n(s.institutionalNetShares,0)+' · '+s.asOf:'미연결 / 자료 없음']
    ]);
    for(const e of catalystScan(extras.events??[])){const line=document.createElement('p'),a=document.createElement('a');a.href=e.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='원문';line.append(document.createTextNode(e.symbol+' · '+e.publishedAt+' · '+e.headline+' '),a);$('events').append(line);}
    journal();
  }
  function safeRender(){try{render();}catch(e){latest=null;$('record').disabled=true;for(const k of ['forecast','backtest','risk','extra'])setRows(k,[['상태','입력 또는 자료 확인 필요']]);for(const k of ['calibration','ranking','events'])$(k).replaceChildren();info(e.message);}}
  function clearData(){series=[];active=null;extras={};$('positions').value='';$('cash').value='0';safeRender();}
  function choose(){const symbol=$('symbol').value.trim().toUpperCase();active=series.find(d=>d.symbol===symbol)||null;if(active?.benchmarkSymbol)$('bench').value=active.benchmarkSymbol;safeRender();}
  async function get(symbol){
    const r=await fetch('/api/bars?symbol='+encodeURIComponent(symbol)+'&days=500',{signal:AbortSignal.timeout(20000)});
    if(!r.ok)throw Error('가격 API '+r.status);
    const x=await r.json();
    if(x.symbol!==symbol||!x.source||!x.adjustment||!Array.isArray(x.bars))throw Error('일봉 메타데이터 확인 실패');
    return x;
  }
  $('fetch').onclick=async()=>{
    const request=++seq,symbol=$('symbol').value.trim().toUpperCase(),bench=$('bench').value.trim().toUpperCase();
    if(!/^[A-Z][A-Z0-9.-]{0,9}$/.test(symbol)||!/^[A-Z][A-Z0-9.-]{0,9}$/.test(bench)){info('미국 종목 기호를 확인하세요.');return;}
    clearData();info('완료 일봉 조회 중…');
    try{
      const a=await get(symbol);let b=symbol===bench?a:await get(bench).catch(()=>null);
      if(b&&a.bars.length>100&&b.bars.length<=100)b=null; // do not train mismatched long/short reference histories
      if(request!==seq)return;
      if(b&&(a.adjustment!==b.adjustment||a.source!==b.source||a.asOf!==b.asOf))throw Error('종목과 벤치마크의 가격 조정 방식 불일치');
      active=dataset(marketInput(a,symbol,bench,b));series=[active];
      info(active.bars.length+'개 완료 일봉 · '+(b?'벤치마크 포함':'벤치마크 미확인 · 종목 단독 추정')+' · '+a.adjustment+' · '+(a.note||'')+' · 실시간 가격 아님');safeRender();
    }catch(e){if(request===seq){clearData();info('실제 데이터 조회 실패: '+e.message+'. 연습 데이터로 대체하지 않았습니다.');}}
  };
  $('batch').onclick=async()=>{
    const request=++seq,bench=$('bench').value.trim().toUpperCase(),symbols=[...new Set($('batchSymbols').value.toUpperCase().split(/[ ,;]+/).filter(Boolean))];
    if(!symbols.length||symbols.length>12||![...symbols,bench].every(s=>/^[A-Z][A-Z0-9.-]{0,9}$/.test(s))){info('최대 12개 유효 종목과 벤치마크를 입력하세요.');return;}
    clearData();info('비교용 벤치마크 조회 중…');
    try{
      const peer=await get(bench),loaded=[],failed=[];
      for(const symbol of symbols){
        if(request!==seq)return;
        info(symbol+' 조회 중 · '+loaded.length+'/'+symbols.length);
        try{
          const a=symbol===bench?peer:await get(symbol);
          if((a.adjustment!==peer.adjustment||a.source!==peer.source||a.asOf!==peer.asOf))throw Error('가격 조정 불일치');
          loaded.push(dataset(marketInput(a,symbol,bench,peer)));
        }catch(e){failed.push(symbol);}
      }
      if(request!==seq)return;
      series=loaded;active=series.find(d=>d.symbol===$('symbol').value.trim().toUpperCase())??series[0]??null;
      if(active)$('symbol').value=active.symbol;
      info('조회 성공 '+loaded.length+'/'+symbols.length+(failed.length?' · 실패 '+failed.join(', '):'')+' · 전 종목 스캔 아님');safeRender();
    }catch(e){if(request===seq){clearData();info('스캔 실패: '+e.message);}}
  };
  $('riskApply').onclick=()=>{
    try{
      const positions=$('positions').value.toUpperCase().split(/[,;]+/).map(s=>s.trim()).filter(Boolean).map(s=>{
        const [symbol,shares,...rest]=s.split(':').map(t=>t.trim()),q=Number(shares);
        if(rest.length||!symbol||!Number.isFinite(q)||q<=0||!series.some(d=>d.symbol===symbol&&d.kind==='historical'))throw Error('해당 종목의 실제 일봉과 유효한 보유주수가 필요합니다.');
        return {symbol,shares:q};
      });
      const cash=Number($('cash').value);
      if(!positions.length||new Set(positions.map(x=>x.symbol)).size!==positions.length||!Number.isFinite(cash)||cash<0)throw Error('중복 없는 종목:주수와 현금을 입력하세요.');
      extras={...extras,positions,cash};safeRender();info('포트폴리오 계산 적용. 동일 거래일까지 입력 일봉이 있어야 위험을 표시합니다.');
    }catch(e){info(e.message);}
  };
  $('file').onchange=async()=>{
    const file=$('file').files?.[0],request=++seq;if(!file)return;
    clearData();
    try{
      if(file.size>20*1024*1024)throw Error('최대 20MB');
      const x=JSON.parse(await file.text());if(request!==seq)return;
      if(!Array.isArray(x.datasets)||!x.datasets.length||x.datasets.length>100)throw Error('datasets 배열 1~100개 필요');
      const list=x.datasets.map(d=>dataset(d));if(new Set(list.map(d=>d.symbol)).size!==list.length)throw Error('중복 종목');
      if(list.reduce((s,d)=>s+d.bars.length+d.benchmarkBars.length,0)>80000)throw Error('한 파일 최대 80,000개 일봉');
      series=list;extras=x;$('positions').value=Array.isArray(x.positions)?x.positions.map(p=>p.symbol+':'+p.shares).join(', '):'';$('cash').value=x.cash??0;active=series.find(d=>d.symbol===$('symbol').value.trim().toUpperCase())??series[0];
      $('symbol').value=active.symbol;$('bench').value=active.benchmarkSymbol??'QQQ';info(series.length+'개 종목 입력 · '+active.bars.length+'개 완료 일봉. 출처/권한은 입력자 확인.');safeRender();
    }catch(e){if(request===seq){clearData();info('가져오기 실패: '+e.message);}}
    finally{$('file').value='';}
  };
  $('template').onclick=()=>{
    const u=URL.createObjectURL(new Blob([JSON.stringify(template,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='atlas-quant-input.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
  };
  $('record').onclick=()=>{if(!latest)return;try{writeJournal(recordForecast(readJournal(),latest));journal();info('예측 원본 저장 완료. 동일 모델/날짜/목표 중복 방지.');}catch(e){info('저장 실패: '+e.message);}};
  $('symbol').onchange=()=>{++seq;choose();info(active?'가져온 자료 선택: '+active.symbol:'선택 종목 자료 없음. 실제 일봉 조회가 필요합니다.');};
  $('bench').onchange=()=>{++seq;clearData();info('벤치마크 변경: 일봉 다시 조회 필요.');};
  for(const k of ['horizon','target','threshold','cost'])$(k).onchange=safeRender;
  safeRender();
}
