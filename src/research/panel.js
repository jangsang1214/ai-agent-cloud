import {parseQuestion} from '../evaluation/model.js';
import {buildResearch,verifyEvidence,evidenceKinds,researchChecklist,sourceLinks} from './model.js';
import {analystTeam,exportReport} from './studio.js';
import {updateJournal} from './workspace.js';
import './panel.css';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=(x,d=2)=>Number.isFinite(x)?x.toFixed(d):'—';
const usd=x=>Number.isFinite(x)?'$'+n(x):'—';
const pct=x=>Number.isFinite(x)?n(x,1)+'%':'—';
const signed=x=>Number.isFinite(x)?(x>0?'+':'')+pct(x):'—';
const prob=x=>pct(x*100);
const sourceLabel=x=>x==='market-history'?'Market History':x==='massive'?'Massive':x;
const compact=x=>Number.isFinite(x)?new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(x):'—';
const link=(name,url)=>{try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password?'<a target="_blank" rel="noopener noreferrer" href="'+esc(u.href)+'">'+esc(name)+' ↗</a>':esc(name);}catch{return esc(name);}};
const quick=['IONQ','QLD','NVDA','GOOGL','ETN','CEG','PWR','UNH'];
const notesKey='atlas.research.notes.v1';
function readNotes(){try{const x=JSON.parse(localStorage.getItem(notesKey)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{};}catch{return {};}}
const metric=(label,value,detail='',tone='')=>'<article class="rr-metric"><span>'+esc(label)+'</span><strong class="'+tone+'">'+esc(value)+'</strong>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</article>';
function candles(r){
  const a=r.prices,lo=Math.min(...a,r.support,r.zone?.[0]??Infinity),hi=Math.max(...a,r.resistance,r.zone?.[2]??-Infinity),range=hi-lo||1;
  const y=v=>12+100*(hi-v)/range,x=i=>12+376*i/(a.length-1);
  const line=a.map((p,i)=>x(i).toFixed(2)+','+y(p).toFixed(2)).join(' ');
  const zone=r.zone?'<rect x="12" y="'+y(r.zone[2]).toFixed(2)+'" width="376" height="'+(y(r.zone[0])-y(r.zone[2])).toFixed(2)+'" fill="#e2bf7130"/>':'';
  return '<svg viewBox="0 0 400 125" role="img" aria-label="최근 30거래일 종가와 20일 고저점, 확인된 일봉 OTE 구간">'+zone+
    [r.support,r.resistance].map(v=>'<line x1="12" x2="388" y1="'+y(v).toFixed(2)+'" y2="'+y(v).toFixed(2)+'" stroke="#8090a4" stroke-dasharray="4 4" opacity=".55"/>').join('')+
    '<polyline points="'+line+'" fill="none" stroke="#82e3b2" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="388" cy="'+y(a.at(-1)).toFixed(2)+'" r="4" fill="#82e3b2"/></svg>';
}
function reportMarkup(report){
  const {evaluation:r,forecast:f,validation:v,scope:s,statStatus,options:o}=report;
  const mark=statStatus==='relative-pass'?'표본 내 기준 상회 · 추가 검증 필요':statStatus==='weak'?'신뢰 근거 부족 · 매매 신호 사용 금지':'유사 사례 표본 부족';
  const statClass=statStatus==='relative-pass'?'good':'warn';
  const h=o.horizon===1?'다음 거래일':o.horizon+'거래일';
  const chart='<div class="rr-chart">'+candles(r)+'<div class="rr-chart-key">종가 <i></i> 20일 고저점 <i></i> OTE (있을 때)</div></div>';
  return '<div class="rr-report-head"><div><p class="rr-eyebrow">RESEARCH REPORT · '+esc(r.asOf)+' ET</p><h2>'+esc(r.question.symbol)+' <small>'+esc(r.question.name)+'</small></h2><p>'+esc(sourceLabel(s.source))+' · 완료 일봉 '+s.sessions+'개 · '+esc(r.question.benchmark)+' 비교 · 실시간 아님</p></div><span class="rr-tag '+(r.status==='positive'?'good':r.status==='caution'?'bad':'warn')+'">'+esc(r.headline)+'</span></div>'+
  '<div class="rr-metrics">'+metric('일봉 기술 점수',r.score+'/100','확률과 별개')+metric('마지막 종가',usd(r.price),r.asOf+' ET')+metric('하루 변동',signed(r.change),'전 거래일',r.change>=0?'rr-up':'rr-down')+metric('20일 상대강도',signed(r.metrics.relativeStrength20).replace('%','%p'),r.question.benchmark+' 대비')+'</div>'+
  '<div class="rr-callout"><strong>핵심 해석</strong><p>'+esc(r.summary)+'</p></div>'+
  '<div class="rr-report-grid"><section class="rr-card"><div class="rr-section-title"><div><p class="rr-eyebrow">01 · TECHNICAL</p><h3>가격 구조와 조건</h3></div><span class="rr-tag">일봉</span></div>'+chart+'<div class="rr-levels">'+metric('20일 저점',usd(r.support))+metric('20일 고점',usd(r.resistance))+(r.zone?metric((r.zoneDirection==='bull'?'상승':'하락')+' OTE',usd(r.zone[0])+'–'+usd(r.zone[2]),'중앙 70.5% '+usd(r.zone[1])):metric('일봉 OTE','미확인','확정 스윙 부족'))+'</div>'+
  '<div class="rr-condition"><span>유동성 스윕</span><strong>'+esc(r.sweep?(r.sweep.direction==='bull'?'상승':'하락')+' '+usd(r.sweep.level):'확인 없음')+'</strong></div><div class="rr-condition"><span>구조 돌파(BOS/MSS)</span><strong>'+esc(r.breakout?r.breakout.kind+' '+usd(r.breakout.level)+(r.breakout.retest?' · 리테스트 확인':' · 리테스트 미확인'):'확정 돌파 없음')+'</strong></div><div class="rr-condition"><span>거래량 / ATR</span><strong>'+n(r.metrics.volumeRatio20)+'배 / '+pct(r.metrics.atrPct)+'</strong></div><p class="rr-help">20일 고저점·OTE는 기술 참고 구간이지 목표가나 주문 지시가 아닙니다. VP/VWAP·장중 구조는 실제 장중 자료가 필요합니다.</p></section>'+
  '<section class="rr-card"><div class="rr-section-title"><div><p class="rr-eyebrow">02 · ANALOG</p><h3>'+h+' 과거 유사 사례</h3></div><span class="rr-tag '+statClass+'">'+(f?f.n+'개 사례':'자료 부족')+'</span></div><p class="rr-status '+statClass+'">'+esc(mark)+'</p>'+
  (f?'<div class="rr-analog-grid">'+metric('상승 추정 빈도',prob(f.pUp),'종가 기준')+metric('+'+o.target+'% 터치 빈도',prob(f.pTouch),'기간 중 고가 기준')+metric('중앙 수익률',signed(f.median),'과거 사례')+metric('평균 수익률',signed(f.mean),'과거 사례')+'</div><div class="rr-range"><label>과거 수익률 분포 · 하위 10% / 중앙 / 상위 10%</label><div><span class="rr-down">'+signed(f.p10)+'</span><strong>'+signed(f.median)+'</strong><span class="rr-up">'+signed(f.p90)+'</span></div><div class="rr-range-line"></div><div><small>'+usd(f.base*(1+f.p10/100))+'</small><small>'+usd(f.base*(1+f.median/100))+'</small><small>'+usd(f.base*(1+f.p90/100))+'</small></div></div>':'<div class="rr-unavailable"><strong>예측값을 표시하지 않아요</strong><p>장기 이력과 최소 25개 비중복 유사 사례가 필요합니다. 무료 조회 제한 시 최근 일봉만 도착할 수 있어요.</p></div>')+
  '<p class="rr-help">과거 유사 사례의 가산 평활 빈도이며 확정 예측이나 보장 구간이 아닙니다. 차트 점수와 혼합하지 않아요.</p></section></div>'+
  '<section class="rr-card"><div class="rr-section-title"><div><p class="rr-eyebrow">CONDITIONAL SCENARIOS</p><h3>다음에 확인할 세 가지 흐름</h3></div><span class="rr-tag">조건부 · 목표가 아님</span></div><div class="rr-start-grid rr-scenarios"><article><span class="rr-up">상승</span><h3>'+usd(r.resistance)+' 상단 재확인</h3><p>20일 고점 위 종가 안착·리테스트, 상대강도 및 거래량 동반 여부를 확인합니다.</p></article><article><span>혼조</span><h3>범위 내부 움직임</h3><p>고저점 사이 움직임만으로 추세 전환을 단정하지 않습니다. 공시·수급 확인 필요.</p></article><article><span class="rr-down">하락</span><h3>'+usd(r.support)+' 하단 재확인</h3><p>20일 저점 아래 종가 이탈 및 유지 여부를 확인합니다. 기존 상승 가정은 재평가 대상입니다.</p></article></div></section>'+
  '<section class="rr-card"><div class="rr-section-title"><div><p class="rr-eyebrow">03 · VALIDATION</p><h3>과거 검증 성적표</h3></div><span class="rr-tag '+statClass+'">'+esc(mark)+'</span></div>'+
  (v?'<div class="rr-metrics">'+metric('방향 적중률',prob(v.performance.accuracy),v.performance.n+'개 비중복 평가')+metric('Brier 점수',n(v.performance.brier,3),'기준 '+n(v.performance.baselineBrier,3)+' · 낮을수록 좋음')+metric('전략 누적 수익률',signed(v.net),' '+v.trades+'회 청산',v.net>=0?'rr-up':'rr-down')+metric('최대 낙폭',signed(v.maxDrawdown),'종가 기준 · 매수보유 '+signed(v.buyHold))+'</div><p class="rr-help">검증 '+esc(v.start)+' ~ '+esc(v.end)+' · 앞 60% 학습 이후 순차 검증 · 상승 추정 60% 이상 및 기대 수익률이 비용보다 클 때만 다음 시가 진입, '+h+' 종가 청산 · 왕복 0.20% 반영 · 세금·환율·슬리피지·상장폐지 편향 미반영.</p>':'<p class="rr-help">장기 데이터가 충분하지 않아 순차 표본 외 검증을 계산하지 못했습니다. 적중률·수익률을 추정해서 채우지 않습니다.</p>')+'</section>'+
  '<details class="rr-card rr-detail"><summary>기술 점수 세부 근거 및 데이터 범위</summary><div class="rr-factor-grid">'+r.factors.map(f=>'<div><span>'+esc(f.label)+' · 비중 '+f.weight+'%</span><strong>'+f.score+'/100</strong><div class="rr-factor-track"><i style="width:'+f.score+'%"></i></div><small>'+esc(f.detail)+'</small></div>').join('')+'</div><p class="rr-help">'+esc(s.start)+' ~ '+esc(s.end)+' · '+s.sessions+'개 매칭 세션 · 제외된 이전 구간 '+s.excluded+'개 · '+esc(s.adjustment==='raw'?'분할·배당 미조정 가격':s.adjustment)+' · 거래소 휴장/분할 독립 확인은 별도 필요.</p>'+r.warnings.map(w=>'<p class="rr-help">'+esc(w)+'</p>').join('')+'</details>';
}
const financialNames={revenue:'보고 매출',cash:'현금 및 현금성 자산',operatingCashFlow:'영업현금흐름',capex:'자본 지출',netIncome:'당기손익',shares:'보통주 발행 잔액',weightedDilutedShares:'가중평균 희석 주식수',debtCurrent:'유동 장기부채',debtNoncurrent:'비유동 장기부채',equity:'자본'};
function evidenceMarkup(e){
  if(e.state!=='received')return '<article class="rr-evidence-item"><div><strong>'+esc(e.label)+'</strong><span class="rr-tag warn">'+esc(e.state==='unconfigured'?'미연결':e.state==='empty'?'자료 없음':'조회 실패')+'</span></div><p class="rr-help">'+esc(e.message||'현재 신뢰할 수 있는 응답이 없습니다.')+'</p></article>';
  const {items,source,retrievedAt,url}=e.data;
  const row=(name,info,href)=>'<div class="rr-evidence-row"><strong>'+ (href?link(name,href):esc(name))+'</strong><small>'+esc(info)+'</small></div>';
  let rows='';
  if(e.kind==='news')rows=items.slice(0,5).map(x=>row(x.headline,(x.publisher||source)+' · '+x.publishedAt.slice(0,10)+' UTC',x.url)).join('');
  if(e.kind==='filings')rows=items.slice(0,5).map(x=>row(x.form,x.filingDate+' 제출'+(x.reportDate?' · 보고 '+x.reportDate:''),x.url)).join('');
  if(e.kind==='fundamentals')rows=items.map(x=>row(financialNames[x.metric]||x.metric,(x.unit==='USD'?'$':'')+compact(x.value)+(x.unit==='shares'?'주':'')+' · '+(x.start?x.start+' ~ ':'')+x.end+' · 공시 '+x.filed+' · '+(x.form||''))).join('');
  if(e.kind==='macro')rows=items.slice(0,3).map(x=>row(x.date,'2년 '+pct(x.y2)+' · 10년 '+pct(x.y10))).join('');
  return '<article class="rr-evidence-item"><div><strong>'+esc(e.label)+'</strong><span class="rr-tag good">수신 '+items.length+'건</span></div><p class="rr-help">'+esc(source)+' · 조회 '+esc(retrievedAt.slice(0,10))+' UTC '+(url?link('출처',url):'')+'</p>'+rows+'</article>';
}
async function json(url,signal){
  const r=await fetch(url,{signal,cache:'no-store'});if(!r.ok)throw Error(r.status===429?'조회 제한 · 잠시 후 다시 시도':r.status===503?'데이터 연결 또는 권한 필요':'데이터를 받지 못했습니다 (HTTP '+r.status+')');return r.json();
}
function timeout(signal,ms){return AbortSignal.any([signal,AbortSignal.timeout(ms)]);}
export function mountResearchOverview(root,{openTool}={}){
  root.innerHTML='<div class="rr-intro"><div><p class="rr-eyebrow"><i></i> ATLAS RESEARCH STUDIO</p><h1>한 종목을 깊게 연구하세요.</h1><p>종목명만 입력하면 차트, 과거 검증, 확인해야 할 뉴스를 연결합니다.</p></div><span class="rr-tag">개인 연구용 · 주문 없음</span></div>'+
  '<section class="rr-card rr-query"><form data-rr="form"><label>어떤 종목을 연구할까요?<input data-rr="query" maxlength="240" placeholder="예: 아이온큐 전망, QLD, NVDA" autocomplete="off" value="IONQ"></label><label>연구 기간<select data-rr="horizon"><option value="1">다음 거래일</option><option value="5">5거래일</option><option value="10">10거래일</option></select></label><label>상승 목표<select data-rr="target"><option value="2">+2%</option><option value="5" selected>+5%</option><option value="10">+10%</option></select></label><button class="eval-submit" type="submit" data-rr="run">리서치 실행 →</button></form><div class="eval-quick"><span>빠른 종목</span>'+quick.map(x=>'<button type="button" data-rr-symbol="'+x+'">'+x+'</button>').join('')+'</div><p class="rr-help">미국 상장 주식·ETF · 완료 일봉 최대 500개 요청 · 무료 한도에 따라 범위 축소 가능</p></section>'+
  '<section data-rr="status" class="rr-status-area" aria-live="polite" hidden></section><section class="rr-card" data-rr="director" hidden><div class="rr-section-title"><div><p class="rr-eyebrow">RESEARCH TEAM · 6 MODULES</p><h3>6개 관점 종합 분석</h3></div><button class="eval-ghost" data-rr="export" type="button">보고서 저장</button></div><p data-rr="directorSummary" class="rr-status warn"></p><div class="rr-roles" data-rr="roles"></div><p class="rr-help" data-rr="journalStatus" role="status"></p><div class="rr-note-actions"><button type="button" class="eval-ghost" data-rr-tool="journalDesk">예측 검증 일지 →</button><button type="button" class="eval-ghost" data-rr-tool="compareDesk">종목 비교·보유 →</button></div><p class="rr-help">독립 규칙 기반 분석 모듈입니다. 6개의 외부 AI 모델이 토론하는 방식이 아니며, 수신하지 않은 데이터를 임의 평가하지 않습니다.</p></section><section data-rr="report" hidden></section>'+
  '<section class="rr-card" data-rr="evidence" hidden><div class="rr-section-title"><div><p class="rr-eyebrow">04 · EVIDENCE</p><h3>공시·뉴스·거시 원문</h3></div><button class="eval-ghost" data-rr="loadEvidence" type="button">근거 가져오기</button></div><p class="rr-help">설정된 기존 API에서 원문 목록을 수집합니다. 기사 및 공시 내용의 중대성·가이던스를 자동 확정하지 않으며 기술 점수에 섞지 않습니다.</p><div data-rr="evidenceOut" class="rr-evidence-grid" aria-live="polite"></div><div data-rr="checklist" class="rr-checklist"></div><div data-rr="links" class="rr-links"></div></section>'+
  '<section class="rr-card" data-rr="notebook" hidden><div class="rr-section-title"><div><p class="rr-eyebrow">05 · RESEARCH NOTE</p><h3>내 투자 논리 기록</h3></div><span class="rr-tag">이 브라우저에 저장</span></div><label for="rrNote">확인한 근거, 반대 시나리오, 다음 확인 조건</label><textarea id="rrNote" data-rr="note" rows="4" maxlength="4000" placeholder="예: 가이던스 원문 확인 후 판단. 기술적 무효화 조건…"></textarea><div class="rr-note-actions"><button class="eval-ghost" data-rr="save" type="button">메모 저장</button><span data-rr="noteStatus" role="status"></span></div></section>'+
  '<section data-rr="start" class="rr-start"><p class="rr-eyebrow">한 번의 리서치, 세 가지 질문</p><div class="rr-start-grid"><article><span>01</span><h3>지금 구조가 어떤가?</h3><p>기술 점수 · OTE · 유동성 · 거래량</p></article><article><span>02</span><h3>과거엔 어땠나?</h3><p>유사 사례와 표본 외 검증 · 비용과 낙폭</p></article><article><span>03</span><h3>무엇을 더 확인해야 하나?</h3><p>공시·뉴스 원문 · 사업 위험 · 나의 기록</p></article></div></section>'+
  '<section class="rr-tools"><div class="rr-section-title"><div><p class="rr-eyebrow">DEEPER WORKSPACE</p><h3>고급 연구 도구</h3></div></div><div class="rr-start-grid rr-tool-grid">'+[['researchDesk','장중 트레이딩','분봉·실제 체결 VP·VWAP·리테스트'],['quantDesk','퀀트 실험실','유니버스 스캔·백테스트·예측 일지'],['globalDesk','글로벌 학습','국가별 검증·데이터 가져오기'],['competitionLab','공모전 연구실','AgentSure · DB 금융공모전 연구']].map(([id,name,desc])=>'<button type="button" data-rr-tool="'+id+'"><strong>'+name+' <span>↗</span></strong><small>'+desc+'</small></button>').join('')+'</div></section>'+
  '<p class="rr-help">재정 자문가가 아닌 연구 도구입니다. 기술 점수·유사 사례·수신된 사실은 별개입니다. 자동 매매 및 보장 수익 없음.</p>';
  const $=k=>root.querySelector('[data-rr="'+k+'"]');
  let sequence=0,controller=null,current=null,researchSymbol=null,evidenceController=null,loaded=null,evidenceState=[];
  function renderDirector(){if(!current)return;const t=analystTeam(current,evidenceState);$('director').hidden=false;$('directorSummary').textContent=t.summary+(t.gaps.length?' · 미수신: '+t.gaps.join(', '):'');$('roles').innerHTML=t.roles.map(x=>'<article class="rr-role"><span class="rr-eyebrow">'+esc(x.name)+'</span><strong class="rr-tag '+x.tone+'">'+esc(x.headline)+'</strong><p>'+esc(x.body)+'</p><small>다음 확인: '+esc(x.next)+'</small></article>').join('');}
  function record(){try{$('journalStatus').textContent=updateJournal(current,loaded.a);}catch{$('journalStatus').textContent='일지 저장 실패 · 브라우저 저장 공간 확인';}}
  $('export').onclick=()=>{if(!current)return;const blob=new Blob([exportReport(current,evidenceState,$('note').value)],{type:'text/markdown;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='ATLAS-'+current.evaluation.question.symbol+'-'+current.evaluation.asOf+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  function reset(){
    ++sequence;controller?.abort();evidenceController?.abort();current=null;researchSymbol=null;loaded=null;evidenceState=[];
    for(const k of ['report','director','evidence','notebook','status'])$(k).hidden=true;
    $('start').hidden=false;$('run').disabled=false;$('loadEvidence').disabled=false;
    $('report').replaceChildren();$('evidenceOut').replaceChildren();
  }
  function status(message,choices=[]){$('status').hidden=false;$('status').innerHTML='<strong>'+esc(message)+'</strong>'+choices.map(x=>'<button type="button" class="eval-ghost" data-rr-symbol="'+esc(x)+'">'+esc(x)+'</button>').join('');}
  async function run(raw){
    reset();const id=sequence;controller=new AbortController();
    const q=parseQuestion(raw);
    if(q.error){status(q.error,q.choices||[]);return;}
    $('run').disabled=true;$('start').hidden=true;
    const cfg=()=>({horizon:Number($('horizon').value),target:Number($('target').value)});
    status(q.symbol+' 및 '+q.benchmark+' 실제 일봉을 조회하고 있어요…');
    async function get(symbol){
      const url='/api/bars?'+new URLSearchParams({symbol,days:'500'});
      try{return await json(url,timeout(controller.signal,14000));}
      catch(e){if(controller.signal.aborted||id!==sequence||/조회 제한/.test(e.message))throw e;return json('/api/bars?'+new URLSearchParams({symbol,days:'100'}),timeout(controller.signal,14000));}
    }
    try{
      const [a,b]=await Promise.all(q.symbol===q.benchmark?[get(q.symbol).then(x=>x),Promise.resolve(null)]:[get(q.symbol),get(q.benchmark)]);
      if(id!==sequence)return;
      current=buildResearch(q,a,b??a,cfg());loaded={q,a,b:b??a};researchSymbol=q.symbol;
      $('report').innerHTML=reportMarkup(current);$('report').hidden=false;$('status').hidden=true;
      $('evidence').hidden=false;$('notebook').hidden=false;$('evidenceOut').textContent='아직 요청하지 않은 근거입니다. 버튼을 누르면 연결된 데이터만 조회합니다.';
      $('checklist').innerHTML='<strong>반드시 확인할 질문 · 아직 검증하지 않음</strong><ul>'+researchChecklist(q.symbol).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';
      $('links').innerHTML=sourceLinks(q.symbol).map(([name,url])=>link(name,url)).join('');
      renderDirector();record();
      const saved=readNotes()[q.symbol];$('note').value=typeof saved?.text==='string'?saved.text:'';$('noteStatus').textContent=saved?.updated?'저장 '+new Date(saved.updated).toLocaleString('ko-KR'):'';
      $('loadEvidence').click();
    }catch(e){if(id===sequence){status(e.name==='TimeoutError'?'조회 시간 초과 · 다시 시도해 주세요.':(e.message||'실제 일봉 확인 실패')+' · 연습 데이터로 대체하지 않습니다.');$('start').hidden=false;}}
    finally{if(id===sequence)$('run').disabled=false;}
  }
  $('form').onsubmit=e=>{e.preventDefault();run($('query').value.trim());};
  $('query').addEventListener('input',reset);
  for(const k of ['horizon','target'])$(k).addEventListener('change',()=>{
    if(!loaded)return; // in-progress fetch uses the latest selected settings
    try{current=buildResearch(loaded.q,loaded.a,loaded.b,{horizon:Number($('horizon').value),target:Number($('target').value)});$('report').innerHTML=reportMarkup(current);$('status').hidden=true;renderDirector();record();}
    catch(e){current=null;$('report').hidden=true;$('director').hidden=true;status(e.message);}
  });
  $('loadEvidence').onclick=async()=>{
    if(!current)return;const id=sequence,symbol=researchSymbol;
    evidenceController?.abort();evidenceController=new AbortController();const signal=evidenceController.signal;
    $('loadEvidence').disabled=true;$('evidenceOut').textContent='기존 데이터 연결 상태 확인 중…';
    try{
      const cfg=await json('/api/data?kind=status',timeout(signal,10000));
      if(id!==sequence||signal.aborted)return;
      if(!Array.isArray(cfg.feeds))throw Error('연결 설정 확인 실패');
      const result=await Promise.all(evidenceKinds.map(async e=>{
        if(!cfg.feeds.find(f=>f.kind===e.kind)?.configured)return {...e,state:'unconfigured',message:'기존 데이터 연결 또는 이용권한이 필요합니다. 원문 링크에서 직접 확인할 수 있어요.'};
        try{const d=verifyEvidence(e.kind,symbol,await json('/api/data?'+new URLSearchParams({kind:e.kind,symbol}),timeout(signal,20000)));return {...e,state:d.items.length?'received':'empty',data:d};}
        catch(err){return {...e,state:'failed',message:err.message||'자료 수신 실패'};}
      }));
      if(id===sequence&&!signal.aborted){evidenceState=result;$('evidenceOut').innerHTML=result.map(evidenceMarkup).join('');renderDirector();}
    }catch(e){if(id===sequence&&!signal.aborted){evidenceState=evidenceKinds.map(x=>({...x,state:'failed',message:e.message}));$('evidenceOut').textContent='근거 조회 실패: '+e.message+' · 원문 링크를 이용해 확인하세요.';renderDirector();}}
    finally{if(id===sequence)$('loadEvidence').disabled=false;}
  };
  $('save').onclick=()=>{
    if(!researchSymbol)return;
    try{const all=readNotes();all[researchSymbol]={text:$('note').value.slice(0,4000),updated:new Date().toISOString()};localStorage.setItem(notesKey,JSON.stringify(all));$('noteStatus').textContent='저장 완료 · '+researchSymbol;}
    catch{$('noteStatus').textContent='저장 실패 · 브라우저 저장 공간 확인';}
  };
  root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.rrSymbol){$('query').value=b.dataset.rrSymbol;run(b.dataset.rrSymbol);}if(b.dataset.rrTool)openTool?.(b.dataset.rrTool,researchSymbol||parseQuestion($('query').value).symbol);});
  return {selectSymbol(symbol,{auto=false}={}){reset();$('query').value=symbol;if(auto)run(symbol);}};
}
