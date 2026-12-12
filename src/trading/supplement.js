import { SKILLS,MODES,metrics,sizeTrade,thresholdEvent,sessionAlertKey,ionqReview,qldReview,materialEvent } from './engine.js';
const fmt=(n,d=2)=>Number.isFinite(n)?n.toFixed(d):'미확인';
const money=n=>Number.isFinite(n)?'$'+fmt(n):'미확인';
const pct=n=>Number.isFinite(n)?fmt(n)+'%':'미확인';
const day=n=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(n);
const stamp=n=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'short',timeStyle:'short'}).format(n);
const ionqTemplate={period:'',source:'',asOf:'',organicGrowthPct:null,platformGrowthPct:null,skyWaterRevenue:null,rpo:null,priorGuidanceMid:null,guidanceMid:null,adjustedEbitdaLoss:null,cashAssets:null,quarterOperatingCashBurn:null,priorSharesOutstanding:null,sharesOutstanding:null};
const eventTemplate={symbol:'',kind:'',eventId:'',source:'',asOf:'',material:false,whatChanged:'',whyImportant:'',thesis:'mixed',action:'wait'};
const eventTypes={'earnings-guidance':'실적·가이던스','major-contract-ma':'계약·M&A','regulation-litigation-policy':'규제·소송·정책','demand-backlog':'수요·백로그','analyst-consensus':'애널리스트 컨센서스'};
export function mountSupplement(root,{symbol,mode}){
  const wrapper=document.createElement('div'); wrapper.className='atlas-supplement';
  wrapper.innerHTML=`
    <details><summary>적용 스킬 4종 · 전략 체크리스트</summary><ul data-a="skills"></ul><ul data-a="check"></ul></details>
    <section class="research-result"><h3>일봉 기술 맥락</h3><div data-a="metrics"></div></section>
    <section data-a="qld" class="research-result" hidden><h3>QLD · 일일 2배 레버리지와 하락 대응</h3><div class="research-controls"><label>관심 가격 USD <input data-a="level" type="number" min="0" step=".01" placeholder="선택 입력"></label></div><div data-a="qldOut"></div><p class="muted">일일 2배 목표는 다일 수익률 2배를 보장하지 않습니다. 가격 도달과 실제 진입 확인을 구분합니다.</p></section>
    <section data-a="ionq" class="research-result" hidden><h3>IONQ · 실적 · 성장의 질 · 희석 위험</h3><p>11월 5일 실적과 이후 공식 IR/SEC 자료 비교. 금액 USD 백만, 주식수는 같은 단위. organic growth와 연결·플랫폼 성장률을 분리합니다.</p><div data-a="ionqOut"></div><details><summary>공식 실적 자료 입력</summary><button class="ghost-btn" data-a="ionqTemplate" type="button">JSON 템플릿</button><textarea data-a="ionqInput" rows="6" placeholder="공식 숫자만 입력"></textarea><button class="ghost-btn" data-a="ionqApply" type="button">실적 계산</button><p data-a="ionqStatus" role="status"></p></details></section>
    <section class="research-result"><h3>중요 이벤트 · 신규 후보만</h3><div data-a="eventOut"></div><button class="ghost-btn" data-a="eventMark" type="button" disabled>확인한 사건 기록</button><details><summary>출처가 있는 중요 사건 추가 검토</summary><p>USD 가격 기준과 별개로 실적·가이던스, 대형 계약/M&A, 규제·소송·정책, 수요·백로그, 중대 리레이팅만. 출처와 사실 변화, 중요성, 논리 영향 및 행동 검토를 입력합니다.</p><button class="ghost-btn" data-a="eventTemplate" type="button">JSON 템플릿</button><textarea data-a="eventInput" rows="6" placeholder="출처와 사건 ID 포함"></textarea><button class="ghost-btn" data-a="eventApply" type="button">사건 검토</button><p data-a="eventStatus" role="status"></p></details><p class="muted">이 브라우저에서만 중복 기록을 저장합니다. 자동 푸시 알림 또는 독립 뉴스 검증은 연결되지 않았습니다.</p></section>
    <details><summary>포지션 · 현금 보호 · 리스크 계산기 (USD)</summary><p>수량은 가용 현금과 허용 손실 중 작은 한도로 제한합니다. 생활비·예약 현금·미래 수입은 투자 가능 현금으로 잡지 않습니다. 갭과 슬리피지로 계획보다 큰 손실이 가능합니다.</p><div class="research-controls">${[['shares','보유 주수',''],['avg','평단',''],['cash','가용 현금',''],['reserved','보호할 현금',''],['risk','최대 허용 손실',''],['entry','진입가',''],['stop','손절/무효화가',''],['target','목표가',''],['slip','주당 슬리피지',''],['fees','왕복 수수료','']].map(([id,label,v])=>`<label>${label}<input data-a="${id}" type="number" min="0" step=".01" value="${v}" placeholder="입력"></label>`).join('')}</div><button class="ghost-btn" data-a="usePlan" type="button" disabled>확인된 조건부 구조 가격 불러오기</button><div data-a="sizeOut"></div><p class="muted">수동 가정 계산이며 자동 매수 신호가 아닙니다. 세금·환율 제외.</p></details>
    <p class="muted">리서치 전용 · 실제 주문 없음 · 투자수익 보장 없음</p>`;
  root.append(wrapper);
  const $=k=>wrapper.querySelector('[data-a="'+k+'"]');
  const show=(k,items)=>{$(k).replaceChildren(...items.map(([a,b])=>{let p=document.createElement('p'),t=document.createElement('b');t.textContent=a+' ';p.append(t,document.createTextNode(b));return p;}));};
  const list=(k,items)=>$(k).replaceChildren(...items.map(item=>{let li=document.createElement('li');li.textContent=item;return li;}));
  const value=k=>$(k).value.trim()===''?NaN:Number($(k).value);
  let bars=[],peer=[],source='',snapshot=null,plan=null,ionq=null,event=null,activeEvent=null;
  function render(){
    const ticker=symbol(),m=mode(),cfg=MODES[m.toLowerCase()],d=bars.at(-1);
    $('qld').hidden=m!=='QLD'; $('ionq').hidden=ticker!=='IONQ'; list('skills',SKILLS); list('check',ticker==='IONQ'&&m==='WATCH'?[...cfg.checklist,...MODES.ionq.checklist]:cfg.checklist);
    const x=d?metrics(bars,peer):null;
    show('metrics',x?[
      ['완료 일봉',money(d.close)+' · '+day(d.timestamp)+' ET · '+source+' (실시간 아님)'],
      ['추세','SMA20 '+money(x.sma20)+' · SMA50 '+money(x.sma50)+' · 25일 괴리 '+pct(x.dev)],
      ['위험','RSI '+fmt(x.rsi)+' · ATR '+money(x.atr)+' · 실현 변동성 '+pct(x.vol)+' · 고점 대비 '+pct(x.drawdown)],
      ['거래량 · 상대강도',fmt(x.rvol)+'× (20일 일봉) · '+fmt(x.rs)+'%p (20일)']
    ]:[['일봉 미조회','실제 일봉 조회 후 표시합니다.']]);
    if(m==='QLD'){
      const q=qldReview({level:value('level')},bars,peer);
      show('qldOut', [['QQQ 60일 고점 대비',pct(q.drawdown)],['관심 가격',money(q.level)+' · '+(q.touched===null?'미확인':q.touched?'완료 일봉에서 도달 (진입 확인 별도)':'완료 일봉 미도달')],...(q.stress||[]).map(v=>['QQQ 일일 '+v.qqq+'% 가정',money(v.qldIllustrative)+' (QLD 단순 2배 스트레스, 예측 아님)'])]);
    }
    if(ticker==='IONQ'){
      const r=ionqReview(ionq??snapshot?.ionq);
      show('ionqOut',r?[
        ['공식 자료 입력',r.period+' · '+r.source+' · '+stamp(r.asOf)+' KST (사용자 입력 검증 필요)'],
        ['성장', 'organic '+pct(r.organic)+' · 플랫폼 '+pct(r.platform)+' · SkyWater 매출 '+fmt(r.skywater)+'M · RPO '+fmt(r.rpo)+'M'],
        ['가이던스',fmt(r.guidance)+'M · 이전 중간값 대비 '+pct(r.guidanceChange)],
        ['현금·희석','현금/투자자산 '+fmt(r.cash)+'M · 실제 영업현금 소진 '+fmt(r.burn)+'M · 조정 EBITDA 손실 '+fmt(r.ebitdaLoss)+'M · 단순 runway '+fmt(r.runway)+'분기 · 발행주식수 변화 '+pct(r.dilution)],
        ['해석 제한','현금 runway는 같은 소진율 가정이며 M&A·CAPEX·자금조달 등은 별도 확인합니다. 인수효과와 organic을 혼동하지 않습니다.']
      ]:[['공식 수치 미확인','최신 공시를 입력하기 전 추정하지 않습니다.']]);
    }
    const manual=materialEvent(event??snapshot?.event,ticker);
    const diff=d&&Date.now()-d.timestamp<5*86400000?thresholdEvent(bars):null;
    const candidates=[manual&&{...manual,sessionDate:day(manual.time)},diff&&{...diff,symbol:ticker,sessionDate:day(diff.time),session:'regular'}].filter(Boolean);
    let seen=[];try{seen=JSON.parse(localStorage.getItem('atlas.events.v1')||'[]');if(!Array.isArray(seen))seen=[];}catch{}
    const pending=candidates.filter(c=>!seen.includes(sessionAlertKey(c)));activeEvent=pending[0]??null;
    show('eventOut',activeEvent?(
      activeEvent.kind==='daily-price'?[['가격 변동 후보',ticker+' '+pct(activeEvent.change)+' · '+activeEvent.sessionDate+' ET. 원인 뉴스 별도 확인 필요.']]:[
      ['변화',eventTypes[activeEvent.kind]+' · '+activeEvent.whatChanged],['중요성',activeEvent.whyImportant],['논리 · 행동 검토',({stronger:'강화',weaker:'약화',mixed:'혼재'})[activeEvent.thesis]+' · '+({'buy-review':'매수 검토',wait:'대기','reduce-review':'비중축소 검토'})[activeEvent.action]],['출처',activeEvent.source+' · '+stamp(activeEvent.time)+' KST · 입력값 독립 검증 필요']]
    ):[['신규 후보 미표시','기준에 맞는 신규 입력 또는 완료 일봉의 ±5% 변동 후보 없음. 미확인 데이터는 변동 없음으로 간주하지 않습니다.']]);
    $('eventMark').disabled=!activeEvent;$('usePlan').disabled=!plan;renderSize();
  }
  function renderSize(){
    const v=value, d=bars.at(-1),r=sizeTrade({entry:v('entry'),stop:v('stop'),target:v('target'),cash:v('cash'),reserved:v('reserved'),riskBudget:v('risk'),slippage:v('slip'),fees:v('fees')});
    show('sizeOut',[['포지션',d&&Number.isFinite(v('shares'))&&v('shares')>=0&&v('avg')>0?money(v('shares')*d.close)+' · 평가손익 '+money(v('shares')*(d.close-v('avg')))+' ('+pct((d.close/v('avg')-1)*100)+') · 완료 일봉 기준':'보유 주수·평단과 일봉 필요'],['수량 · 위험',r?r.qty+'주 · 투입 '+money(r.cost)+' · 계획 손실 '+money(r.maxPlannedLoss)+' · 잔여 현금 '+money(r.remaining)+' · 손익비 '+fmt(r.rr)+'R':'유효한 진입가·손절가·목표가·현금·보호금·리스크·비용 입력 필요']]);
  }
  function apply(k,callback){try{const data=JSON.parse($(k+'Input').value);if(!data||Array.isArray(data)||typeof data!=='object')throw Error();callback(data);$(k+'Status').textContent='입력 적용 (출처 독립 검증 필요)';}catch{$(k+'Status').textContent='필수 출처·시각·숫자·JSON 구조를 확인하세요.';}render();}
  $('ionqTemplate').onclick=()=>$('ionqInput').value=JSON.stringify(ionqTemplate,null,2);
  $('eventTemplate').onclick=()=>$('eventInput').value=JSON.stringify({...eventTemplate,symbol:symbol(),kind:'earnings-guidance'},null,2);
  $('ionqApply').onclick=()=>apply('ionq',x=>{ionq=null;if(!ionqReview(x))throw Error();ionq=x;});
  $('eventApply').onclick=()=>apply('event',x=>{event=null;if(!materialEvent(x,symbol()))throw Error();event=x;});
  $('eventMark').onclick=()=>{if(!activeEvent)return;try{let prior=JSON.parse(localStorage.getItem('atlas.events.v1')||'[]');if(!Array.isArray(prior))prior=[];localStorage.setItem('atlas.events.v1',JSON.stringify([...new Set([...prior,sessionAlertKey(activeEvent)])].slice(-500)));$('eventStatus').textContent='검토 기록 완료 (이 기기에서만 유지).';}catch{$('eventStatus').textContent='기록 저장 실패.';}render();};
  $('level').oninput=render;wrapper.querySelectorAll('input:not([data-a="level"])').forEach(el=>el.oninput=renderSize);
  $('usePlan').onclick=()=>{if(!plan)return;$('entry').value=plan.reference;$('stop').value=plan.invalidation;$('target').value=plan.target;renderSize();};
  return {reset(){bars=[];peer=[];source='';snapshot=null;plan=null;ionq=null;event=null;for(const k of ['ionqInput','eventInput','ionqStatus','eventStatus','shares','avg','entry','stop','target','level'])$(k).value!==undefined?$(k).value='':$(k).textContent='';render();},daily(b,p,s){bars=b;peer=p;source=String(s||'출처 미표기');render();},snapshot(s,r){snapshot=s;plan=r;render();}};
}
