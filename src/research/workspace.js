import { JOURNAL_KEY,journalRecord,journalSettle,journalSummary,parseComparison,compareStock,portfolioSnapshot } from './studio.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=(x,d=1)=>Number.isFinite(x)?x.toFixed(d):'—';
const usd=x=>Number.isFinite(x)?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(x):'—';
const pct=x=>Number.isFinite(x)?(x>0?'+':'')+n(x)+'%':'—';
const pc=x=>Number.isFinite(x)?n(x*100)+'%':'—';
const tone=x=>x>=0?'rr-up':'rr-down';
const stat=(label,value,desc='')=>'<article class="rr-metric"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(desc)+'</small></article>';
const table=(head,rows)=>'<div class="rr-table-scroll"><table class="rr-table"><thead><tr>'+head.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const positionKey='atlas.research.positions.v1';
const read=(key,def)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??def;}catch{return def;}};
export function readJournal(){const a=read(JOURNAL_KEY,[]);return Array.isArray(a)?a.filter(e=>e&&typeof e.symbol==='string'&&typeof e.key==='string'):[];}
function writeJournal(entries){localStorage.setItem(JOURNAL_KEY,JSON.stringify(entries));window.dispatchEvent(new Event('atlas:journal'));}
export function updateJournal(report,payload){
  const initial=readJournal(),settled=journalSettle(initial,payload),next=journalRecord(settled,report);
  if(JSON.stringify(initial)!==JSON.stringify(next))writeJournal(next);
  return report.forecast?'예측 원본 자동 저장 · 결과 확인은 검증 일지':'기록할 예측 없음 · 자료 부족';
}
async function bars(symbol,days=100,signal){
  const r=await fetch('/api/bars?'+new URLSearchParams({symbol,days:String(days)}),{signal:signal?AbortSignal.any([signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000),cache:'no-store'});
  if(!r.ok)throw Error(r.status===429?'무료 조회 제한':'HTTP '+r.status);
  return r.json();
}
function download(name,content,type='application/json'){
  const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function mountJournal(root){
  root.innerHTML='<div class="rr-intro"><div><p class="rr-eyebrow"><i></i> FORECAST TRACK RECORD</p><h1>예측을 실제 결과로 검증.</h1><p>종합 리서치에서 계산된 수치를 원본으로 자동 기록하고 이후 완료 일봉으로 대조합니다.</p></div><span class="rr-tag">이 브라우저 · 자동 기록</span></div><section class="rr-card"><div class="rr-section-title"><div><p class="rr-eyebrow">LIVE PAPER TRACKING</p><h3>사전 예측 성적표</h3></div><label class="rr-inline">검증 기간 <select data-j="h"><option value="1">1거래일</option><option value="5">5거래일</option><option value="10">10거래일</option></select></label></div><div class="rr-metrics" data-j="stats"></div><p data-j="status" class="rr-help" role="status"></p><div class="rr-note-actions"><button class="eval-submit" data-j="refresh" type="button">미결 예측 결과 조회</button><button class="eval-ghost" data-j="export" type="button">일지 JSON 내보내기</button></div><p class="rr-help">동일 출처·조정방식·기준 종가가 맞는 경우만 검증합니다. 다음 거래일 미국 동부시간 09:30 전에 기록된 건만 사전 기록으로 인정하며 완료 일봉 누락/휴장 여부는 독립 확인이 필요합니다. 동일 종목의 중복 목표·겹치는 기간은 방향 성적에서 제외합니다. 브라우저 시계·로컬 저장 기반이라 독립 감사를 대체하지 않습니다. 앱을 닫은 동안 자동 수집되지 않아요.</p></section><section class="rr-card"><h3>최근 기록 <span class="rr-tag" data-j="count"></span></h3><div data-j="rows"></div></section>';
  const $=k=>root.querySelector('[data-j="'+k+'"]');
  function render(){
    const e=readJournal(),h=Number($('h').value),m=journalSummary(e,h);
    $('stats').innerHTML=stat('전체 자동 기록',e.length+'건')+stat('사전 검증 표본',String(m?.n??0)+'건',h+'거래일 · 비중복')+stat('방향 적중률',pc(m?.accuracy),m?'표본 수 확인':'아직 검증 자료 없음')+stat('Brier 점수',n(m?.brier,3),'기준 '+n(m?.baselineBrier,3)+' · 낮을수록 좋음');
    $('count').textContent=e.length+'건';
    $('rows').innerHTML=e.length?table(['종목 / 기준일','기간·목표','상승 빈도','실제 종가 수익률','목표 터치','구분'],e.slice(-50).reverse().map(x=>[x.symbol+' / '+x.asOf,x.horizon+'일 / +'+x.target+'%',pc(x.pUp),pct(x.actual),typeof x.actualTouch==='boolean'?(x.actualTouch?'터치':'미달'):'—',Number.isFinite(x.actual)?(x.prospective?'사전 검증':'사후 재현'):'결과 대기'])):'<div class="rr-unavailable">아직 기록이 없어요. 종합 리서치에서 장기 이력이 충분한 종목을 분석하면 자동 기록됩니다.</div>';
  }
  $('h').onchange=render;window.addEventListener('atlas:journal',render);
  $('export').onclick=()=>download('atlas-forecast-journal.json',JSON.stringify(readJournal(),null,2));
  $('refresh').onclick=async()=>{
    const symbols=[...new Set(readJournal().filter(x=>!Number.isFinite(x.actual)).map(x=>x.symbol))].slice(0,8);
    if(!symbols.length){$('status').textContent='미결 예측이 없습니다.';return;}
    $('refresh').disabled=true;const failures=[];
    try{for(const [i,s] of symbols.entries()){$('status').textContent=(i+1)+'/'+symbols.length+' '+s+' 조회 중';try{const p=await bars(s,500);const a=readJournal();writeJournal(journalSettle(a,p));}catch(e){failures.push(s+' '+e.message);}}
      $('status').textContent='조회 완료 · 최대 8종목씩 검증 · '+(failures.length?'미조회: '+failures.join(', '):'동일 기준일/가격을 확인할 수 없는 건은 계속 대기');
    }finally{$('refresh').disabled=false;render();}
  };
  render();
}
export function mountComparison(root,{openResearch}={}){
  root.innerHTML='<div class="rr-intro"><div><p class="rr-eyebrow"><i></i> COMPARE & PORTFOLIO</p><h1>종목을 비교하고 보유 위험을 확인.</h1><p>동일 기준 시장과 완료 일봉으로 최대 8종목을 비교합니다. 종목을 누르면 심층 리서치로 이동합니다.</p></div><span class="rr-tag">USD · 실시간 아님</span></div><section class="rr-card rr-query"><form data-c="form" class="rr-compare-form"><label>비교할 종목 (쉼표로 구분)<input data-c="symbols" value="IONQ, QLD, GOOGL, ETN, CEG, PWR, UNH" maxlength="180"></label><label>공통 시장<select data-c="benchmark"><option>QQQ</option><option>SPY</option></select></label><button class="eval-submit" data-c="run" type="submit">비교 실행</button></form><p class="rr-help">기술 점수 순위는 향후 상승률 순위가 아닙니다. 기준일·출처·수정방식·세션이 맞는 종목만 표시합니다.</p><p class="rr-help" data-c="status" role="status"></p><div data-c="results"></div></section><section class="rr-card"><div class="rr-section-title"><div><p class="rr-eyebrow">MY POSITION</p><h3>보유 수량 & 평단</h3></div><button type="button" data-c="save" class="eval-ghost">보유 입력 저장</button></div><p class="rr-help">보유 종목을 위 비교란에 모두 포함하고, 실제 수량과 달러 평단을 입력하세요. 이전 대화의 수량은 자동으로 추정하지 않습니다. 브라우저에만 저장됩니다.</p><div data-c="positions"></div><label class="rr-inline">미투자 현금 (USD) <input type="number" min="0" step="0.01" data-c="cash" value="0" inputmode="decimal"></label><div class="rr-metrics" data-c="portfolio"></div><p class="rr-help" data-c="positionStatus" role="status"></p><p class="rr-help">손익은 입력된 평단과 마지막 종가 기준, 수수료·세금·환율 제외. -5%/-10%는 보유 자산이 모두 동시에 하락하는 단순 스트레스 가정이며 예측 또는 손절가가 아닙니다.</p></section>';
  const $=k=>root.querySelector('[data-c="'+k+'"]');
  let controller=null,seq=0,quotes=[],symbols=[],saved=read(positionKey,{positions:{},cash:0});
  if(!saved||typeof saved!=='object')saved={positions:{},cash:0};
  const positions=saved.positions&&typeof saved.positions==='object'?saved.positions:{};
  if(Number.isFinite(saved.cash)&&saved.cash>=0)$('cash').value=saved.cash;
  function capture(){
    for(const row of $('positions').querySelectorAll('[data-symbol]')){
      const shares=row.querySelector('[data-shares]').value,avg=row.querySelector('[data-avg]').value;
      if(shares===''&&avg==='')delete positions[row.dataset.symbol];
      else positions[row.dataset.symbol]={shares,avg};
    }
  }
  function drawPositions(){
    capture();
    const all=[...new Set([...symbols,...Object.keys(positions).filter(x=>/^[A-Z][A-Z0-9.-]{0,9}$/.test(x))])];
    $('positions').innerHTML=all.length?all.map(s=>'<div class="rr-position" data-symbol="'+esc(s)+'"><strong>'+esc(s)+'</strong><label>수량<input data-shares type="number" min="0" step="any" inputmode="decimal" value="'+esc(positions[s]?.shares??'')+'" placeholder="0"></label><label>평단 USD<input data-avg type="number" min="0" step="any" inputmode="decimal" value="'+esc(positions[s]?.avg??'')+'" placeholder="0.00"></label><span>'+esc(quotes.find(q=>q.symbol===s)?usd(quotes.find(q=>q.symbol===s).price):'종가 미확인')+'</span></div>').join(''):'<p class="rr-help">비교할 종목을 먼저 조회하세요.</p>';
    updatePortfolio();
  }
  function updatePortfolio(){
    capture();
    const p=Object.entries(positions).filter(([,v])=>v.shares!==''||v.avg!=='').map(([symbol,v])=>({symbol,shares:Number(v.shares),avg:Number(v.avg)}));
    const result=portfolioSnapshot(p,quotes,$('cash').value===''?NaN:Number($('cash').value));
    $('portfolio').innerHTML=result?stat('평가 자산 + 현금',usd(result.total),result.asOf+' ET')+stat('미실현 손익',usd(result.pl),pct(result.returnPct))+stat('동시 -5% 하락',usd(result.stress5),'현금 제외')+stat('동시 -10% 하락',usd(result.stress10),'현금 제외')+'<div class="rr-portfolio-detailed">'+table(['종목','평가액','보유 비중','손익'],result.rows.map(x=>[x.symbol,usd(x.value),n(x.weight)+'%',usd(x.pl)]))+'</div>':'';
    $('positionStatus').textContent=result?'총 보유액 중 현금 '+usd(result.cash):p.length?'보유 종목 전체의 동일 기준 종가 및 양수 수량·평단을 확인해야 계산할 수 있습니다.':'수량·평단을 입력하면 손익과 위험을 계산합니다.';
  }
  $('positions').oninput=updatePortfolio;$('cash').oninput=updatePortfolio;
  $('save').onclick=()=>{capture();try{localStorage.setItem(positionKey,JSON.stringify({positions,cash:Number($('cash').value)}));$('positionStatus').textContent='보유 입력 저장 완료.';}catch{$('positionStatus').textContent='저장 실패.';}};
  $('results').onclick=e=>{const b=e.target.closest('[data-open]');if(b)openResearch?.(b.dataset.open);};
  function invalidate(){++seq;controller?.abort();quotes=[];$('run').disabled=false;$('results').replaceChildren();$('status').textContent='조건이 변경됐습니다. 다시 조회하세요.';updatePortfolio();}
  $('symbols').oninput=invalidate;$('benchmark').onchange=invalidate;
  $('form').onsubmit=async e=>{
    e.preventDefault();invalidate();const id=seq;let q;try{q=parseComparison($('symbols').value,$('benchmark').value);}catch(err){$('status').textContent=err.message;return;}
    symbols=q.map(x=>x.symbol);drawPositions();controller=new AbortController();const signal=controller.signal;
    $('run').disabled=true;$('status').textContent='공통 시장 일봉 조회 중…';const failures=[];
    try{
      const b=await bars(q[0].benchmark,100,signal);
      for(let i=0;i<q.length;i++){
        if(id!==seq)return;$('status').textContent=(i+1)+'/'+q.length+' '+q[i].symbol+' 조회 중…';
        try{const a=q[i].symbol===q[i].benchmark?b:await bars(q[i].symbol,100,signal);if(id!==seq)return;quotes.push(compareStock(q[i],a,b));}catch(err){if(id!==seq)return;failures.push(q[i].symbol+': '+err.message);}
      }
      if(id!==seq)return;quotes.sort((a,b)=>b.score-a.score||b.relative-a.relative);
      $('results').innerHTML=quotes.length?'<div class="rr-comparison-grid">'+quotes.map((x,i)=>'<button type="button" data-open="'+esc(x.symbol)+'" class="rr-compare-card"><div><span class="rr-eyebrow">#'+(i+1)+' · '+esc(x.asOf)+'</span><strong>'+esc(x.symbol)+' · '+esc(x.name)+'</strong></div><div class="rr-compare-score"><strong>'+x.score+'</strong><span>/100 기술 점수</span></div><div class="rr-compare-data"><span>종가 <b>'+usd(x.price)+'</b></span><span>일간 <b class="'+tone(x.change)+'">'+pct(x.change)+'</b></span><span>상대강도 <b>'+n(x.relative)+'%p</b></span><span>ATR <b>'+n(x.atr)+'%</b></span></div><small>심층 리서치 열기 ↗</small></button>').join('')+'</div>':'';
      $('status').textContent=quotes.length+'/'+q.length+'종목 비교 완료 · '+(quotes.length?quotes[0].source+' / '+quotes[0].asOf+' ET · ':'')+(failures.length?'미확인: '+failures.join(' / '):'동일 시장 기준');
      drawPositions();
    }catch(err){if(id===seq)$('status').textContent='공통 시장을 조회하지 못했습니다: '+err.message;}
    finally{if(id===seq)$('run').disabled=false;}
  };
  try{symbols=parseComparison($('symbols').value,$('benchmark').value).map(x=>x.symbol);}catch{}
  drawPositions();
}
