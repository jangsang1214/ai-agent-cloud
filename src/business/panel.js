import './panel.css';
import {baseline,sanitize,simulate,scenario,sensitivity,priceTest,uncertainty,emptyArm,validate,wilson} from './model.js';

const fields={
 reach:['1년간 도달 가능한 고객','명','전체 시장이 아닌 실제 노출 가능한 중복 없는 고객 수',100000],
 existing:['이미 결제하는 고객 비율','%','기존 매출을 내고 있는 고객의 비율',1],
 conversion:['무료 고객의 구독 전환율','%','무료 고객 중 실제로 돈을 지불하는 비율',.1],
 paidConversion:['기존 결제 고객의 구독 전환율','%','기존 결제 이용자가 새 상품으로 이동하는 비율',.1],
 price:['월 구독료','원','고객이 실제 지불하는 월 요금',100],
 churn:['월 이탈률','%','매달 기존 구독자가 해지하는 비율',1],
 deduction:['정산·수수료 등 공제율','%','결제 수수료·세금·파트너 배분을 중복 없이 합산',1],
 variable:['구독자당 월 변동비','원','콘텐츠·음성·서버 등 별도 추가 원가',100],
 cac:['신규 구독자당 확보 비용','원','마케팅 및 유입 비용',100],
 fixed:['월 고정비','원','인건비·관리·고정 콘텐츠 비용',100000],
 setup:['초기 구축비','원','개발·파일럿·계약의 일회성 비용',1000000],
 cookieLoss:['전환한 기존 유료 고객의 월 기존 이익 감소','원','기존 결제 매출이 아니라 기여이익 감소액',100],
 spillover:['구독하지 않은 노출 유료 고객의 월 이익 감소','원','상품 노출 자체가 기존 지출을 줄이는 경우',10],
 elasticity:['가격 민감도','배','1이면 가격이 2배일 때 전환율은 절반(가정)',.1],
 uncertainty:['가정 변동 폭','%','각 입력을 독립적으로 가정 범위 내 변화시킴',5]
};
const fmt=n=>Math.round(n).toLocaleString('ko-KR');
const won=n=>{let z=Math.abs(n),s=n<0?'−':'';return s+(z>=1e8?(z/1e8).toFixed(2)+'억':z>=1e4?fmt(z/1e4)+'만':fmt(z))+'원'};
const pct=n=>(n*100).toFixed(1)+'%';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key='atlas.business.v1';
const newProject=(name='새 구독 사업')=>({name,x:{...baseline},evidence:{a:emptyArm(),b:emptyArm(),c:emptyArm(),source:'',randomized:false,priceB:9900,priceC:19900},notes:'',sources:[]});
function normalizeProject(p){
 const def=newProject();
 const e=p?.evidence??{};
 return {...def,name:String(p?.name||def.name).slice(0,100),x:sanitize(p?.x),notes:String(p?.notes||''),sources:Array.isArray(p?.sources)?p.sources.filter(s=>s&&typeof s==='object').map(s=>({name:String(s.name||''),url:String(s.url||''),note:String(s.note||'')})):[],evidence:{...def.evidence,source:String(e.source||''),randomized:e.randomized===true,priceB:e.priceB??9900,priceC:e.priceC??19900,...Object.fromEntries(['a','b','c'].map(k=>[k,Object.fromEntries(Object.keys(emptyArm()).map(f=>[f,typeof e[k]?.[f]==='number'||typeof e[k]?.[f]==='string'?e[k][f]:'']))]))}};
}
const statusClass=s=>s==='기준 충족'?'good':s==='기준 미달'?'bad':'neutral';
const metricText=g=>g.metric?(g.id==='H1'||g.id==='H4'?pct(g.metric.p)+' · 95% 구간 '+pct(g.metric.low)+' ~ '+pct(g.metric.high):fmt(g.metric.delta)+' · 95% 구간 '+fmt(g.metric.low)+' ~ '+fmt(g.metric.high)):'아직 측정하지 않음';
const steps=[['result','결과','01'],['inputs','숫자 수정','02'],['evidence','실측 검증','03'],['red','근거 · 레드팀','04']];
const armLabels={a:'A · 기존 서비스 유지',b:'B · 새 구독 상품',c:'C · 다른 구독 가격'};
const armFields={n:'무작위 배정된 고객 수',paid:'실제 결제 고객 수',renewEligible:'다음 달 갱신 대상 수',renewed:'실제 갱신 수',cookieMean:'기존 결제 기여이익 변화 평균 (원/명)',cookieSd:'기존 결제 변화의 표준편차 (원)',netMean:'전체 순기여이익 변화 평균 (원/명)',netSd:'전체 순기여이익 변화 표준편차 (원)',learningMean:'학습·성과 점수 변화 평균 (점)',learningSd:'성과 점수 변화 표준편차 (점)'};
const redTeam=[
 ['수요 착시','무료 설문 응답은 결제가 아니다.','동일 상품의 실제 결제 또는 환불 가능한 선주문으로 측정.'],
 ['기존 매출 잠식','구독이 원래 유료 구매를 대체할 수 있다.','A/B 무작위 배정 후 기존 결제 기여이익과 전체 순기여이익을 동시 측정.'],
 ['가격 함정','높은 가격이 매출을 보장하지 않는다.','동일 상품·같은 노출 조건으로 가격만 달리해 비교.'],
 ['유지율 하락','첫 달 호기심이 반복 결제로 이어지지 않을 수 있다.','2개월 이상 갱신과 실제 사용·성과 측정.'],
 ['비용 누락','라이선스, 음성, 번역, 결제 수수료 등 추가 비용이 발생할 수 있다.','파트너별 정산 견적을 확보해 공제율과 변동비를 중복 없이 반영.'],
 ['해외 확장 오류','국내 수요를 해외 수요로 환산할 수 없다.','국가별 별도 표본, 가격·콘텐츠 권리 검증.']
];
function download(name,content,type){
 const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function chart(monthly){
 const nums=monthly.map(m=>m.cumulative),min=Math.min(0,...nums),max=Math.max(0,...nums),scale=(max-min)||1;
 const py=v=>112-(v-min)/scale*88, px=i=>12+i*296/11;
 const points=nums.map((v,i)=>px(i)+','+py(v)).join(' ');
 return '<svg class="bi-chart" viewBox="0 0 320 138" role="img" aria-label="12개월 누적 순이익 그래프"><line x1="12" x2="308" y1="'+py(0)+'" y2="'+py(0)+'" stroke="#8b98a8" stroke-dasharray="4 4"/><polyline points="'+points+'" fill="none" stroke="#2f79fa" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+nums.map((n,i)=>'<circle cx="'+px(i)+'" cy="'+py(n)+'" r="2.5" fill="#2f79fa"><title>'+ (i+1)+'개월 '+won(n)+'</title></circle>').join('')+'<text x="12" y="130">1개월</text><text x="278" y="130">12개월</text></svg>';
}
function result(p){
 const m=simulate(p.x),{total:t}=m,mc=uncertainty(p.x),scores=validate(p.evidence),verified=scores.filter(s=>s.status==='기준 충족').length;
 const scenarios=[['보수적',-1],['기준',0],['낙관적',1]].map(([l,d])=>({label:l,profit:simulate(scenario(p.x,d)).total.profit}));
 const max=Math.max(1,...scenarios.map(s=>Math.abs(s.profit)));
 const s=sensitivity(p.x).slice(0,3),prices=priceTest(p.x),best=prices.reduce((a,b)=>b.profit>a.profit?b:a);
 return `<div class="bi-verdict"><div><span class="bi-pill">가정 기반 · 실측 ${verified}/7</span><h2>${t.profit>=0?'가정상 수익 가능':'현재 가정으로는 적자'}</h2><p>실제 사업성은 결제·기존 매출·순기여이익을 측정해야 판단할 수 있어요.</p></div><button data-goto="evidence" class="bi-btn bi-white">실측 검증하기 →</button></div>
 <div class="bi-kpis"><article><small>첫해 추가 순이익</small><strong class="${t.profit>=0?'bi-positive':'bi-negative'}">${won(t.profit)}</strong><p>초기비·수수료·기존 이익 감소 포함</p></article><article><small>기존 결제 이익 감소</small><strong>${won(t.loss)}</strong><p>구독 전환자 및 비전환자 포함</p></article><article><small>12개월 말 구독자</small><strong>${fmt(t.active)}명</strong><p>이탈 반영 · 신규 ${fmt(t.newSubscribers)}명</p></article></div>
 <div class="bi-grid">
 <article class="bi-card"><h3>매출이 이익이 되기까지</h3><p class="bi-muted">첫해 예상 · 원화 기준</p><div class="bi-ledger">${[['구독 총 결제액',t.gross],['정산·수수료 등',-(t.gross-t.retained)],['기존 결제 이익 감소',-t.loss],['운영·유입비',-t.costs],['초기 구축비',-m.x.setup],['추가 순이익',t.profit]].map(([l,v],i)=>`<div class="${i===5?'bi-total':''}"><span>${l}</span><b>${won(v)}</b></div>`).join('')}</div></article>
 <article class="bi-card"><h3>언제 초기비를 회수하나?</h3><div class="bi-big">${m.payback?m.payback+'개월차':'12개월 내 미회수'}</div>${chart(m.monthly)}<p class="bi-muted">월 손익분기: ${m.breakeven===null?'단위경제성 부족':fmt(Math.ceil(m.breakeven))+'명'} (12개월 노출 규모 유지 가정)</p></article>
 <article class="bi-card"><h3>최악을 먼저 확인</h3><p class="bi-muted">전환·비용 등 가정 ±${m.x.uncertainty}%</p>${scenarios.map(s=>`<div class="bi-bar-row"><span>${s.label}</span><div class="bi-track"><i style="width:${Math.abs(s.profit)/max*100}%;background:${s.profit>=0?'#31ae85':'#d95a65'}"></i></div><b>${won(s.profit)}</b></div>`).join('')}<div class="bi-callout">600회 가정 시뮬레이션 중 흑자 비중 <b>${pct(mc.positive)}</b><br>중앙값 ${won(mc.median)} · 하위 10% ${won(mc.p10)}<br><small>실제 성공 확률이 아닙니다. 독립적인 가정 분포의 결과입니다.</small></div></article>
 <article class="bi-card"><h3>무엇부터 검증할까?</h3><p class="bi-muted">각 입력값을 독립적으로 ±20% 조정한 영향 순위</p>${s.map((v,i)=>`<div class="bi-priority"><span>${i+1}</span><div><b>${fields[v.key][0]}</b><small>연간 이익 변화 폭 ${won(v.impact)}</small></div></div>`).join('')}<button class="bi-btn bi-light" data-goto="inputs">가정 조정하기</button></article>
 </div><article class="bi-card bi-wide"><h3>가격별 예상 이익 비교</h3><p class="bi-muted">같은 상품·다른 가격. 가격 민감도 ${m.x.elasticity}을 가정한 비교로, 실제 가격 실험을 대체할 수 없습니다.</p><div class="bi-scroll"><table><thead><tr><th>월 가격</th><th>신규 구독</th><th>첫해 순이익</th></tr></thead><tbody>${prices.map(v=>`<tr class="${v.price===best.price?'bi-highlight':''}"><td>${fmt(v.price)}원 ${v.price===best.price?'· 가정상 최대':''}</td><td>${fmt(v.newSubscribers)}명</td><td>${won(v.profit)}</td></tr>`).join('')}</tbody></table></div></article>`;
}
function inputs(p){
 const field=k=>{const [label,unit,help,step]=fields[k];return `<label class="bi-field"><span>${label}</span><div class="bi-number"><input data-field="${k}" type="number" min="0" step="${step}" value="${p.x[k]}" /><span>${unit}</span></div><small>${help}</small></label>`};
 return `<div class="bi-section-head"><h2>내 사업의 숫자 바꾸기</h2><p>모르는 숫자는 일단 가정으로 두세요. 검증 전에는 사실이 아닙니다.</p></div><article class="bi-card"><h3>고객과 구독 가격</h3><div class="bi-form">${['reach','existing','conversion','paidConversion','price','churn'].map(field).join('')}</div></article><article class="bi-card"><h3>기존 매출을 보호하는 조건</h3><div class="bi-form">${['cookieLoss','spillover'].map(field).join('')}</div></article><details class="bi-card"><summary>비용 및 고급 시나리오 설정</summary><div class="bi-form">${['deduction','variable','cac','fixed','setup','elasticity','uncertainty'].map(field).join('')}</div></details><div class="bi-bottom-action"><button class="bi-btn bi-primary" data-goto="result">결과 다시 보기 →</button><span>입력값은 이 기기에 자동 저장됩니다.</span></div>`;
}
function evidence(p){
 const e=p.evidence,tests=validate(e),arm=k=>`<details class="bi-card" ${k==='b'?'open':''}><summary>${armLabels[k]}</summary><div class="bi-form">${Object.entries(armFields).map(([f,l])=>`<label class="bi-field"><span>${l}</span><input type="number" step="any" ${f.endsWith('Mean')?'':'min="0"'} data-arm="${k}" data-measure="${f}" placeholder="미측정" value="${esc(e[k][f])}" /></label>`).join('')}</div></details>`;
 return `<div class="bi-section-head"><h2>가설을 실측으로 바꾸기</h2><p>설문은 관심도, 결제는 수요. 아래 실험 데이터가 있어야 검증 결과를 낼 수 있어요.</p></div><article class="bi-card"><h3>실험 설계</h3><p>A: 기존 서비스 유지 · B: 새 구독 · C: 다른 가격의 동일 상품. 같은 기간, 고객을 무작위 배정하고 배정 고객 전체 기준으로 계산하세요. 학습 성과는 동일한 사전·사후 시험을 사용합니다.</p><label class="bi-field"><span>실험 출처·대상·기간·방법</span><textarea data-evidence="source" rows="3" placeholder="예: 2027년 1월, 학부모 대상, 무작위 배정...">${esc(e.source)}</textarea></label><label class="bi-check"><input type="checkbox" data-evidence="randomized" ${e.randomized?'checked':''}> 무작위 배정 및 동일 관찰 기간을 확인함</label><div class="bi-form">${['B','C'].map(k=>`<label class="bi-field"><span>${k} 월 가격 (원)</span><input type="number" min="1" data-evidence="price${k}" value="${esc(e['price'+k])}"/></label>`).join('')}</div></article>
 <article class="bi-card"><h3>검증 현황</h3><p class="bi-muted">예시 결정 기준: 각 비교군 최소 200명, 결제율 3%, 갱신율 60% (갱신 대상 30명 이상), 기존 이익 감소 허용 −200원/배정 고객. 독립 표본·95% 구간. 기준은 연구 전 사전 확정 필요.</p><div id="bi-gates">${gates(tests)}</div></article>${['a','b','c'].map(arm).join('')}<p class="bi-muted">입력 자료의 진위는 자동 확인하지 않습니다. 복수 가설의 동시검정, 표본 설계 및 외부 재현은 별도 연구가 필요합니다.</p>`;
}
function gates(tests){return tests.map(g=>`<div class="bi-gate"><div><b>${g.id} · ${g.title.replace('쿠키','기존 결제')}</b><small>${metricText(g)}</small></div><span class="bi-status ${statusClass(g.status)}">${g.status}</span></div>`).join('')}
function red(p){return `<div class="bi-section-head"><h2>반대하는 사람부터 설득한다</h2><p>가설을 사실로 제출하지 않도록 모든 핵심 리스크를 노출합니다.</p></div><div class="bi-grid">${redTeam.map(([t,r,a],i)=>`<article class="bi-card"><span class="bi-pill bi-red-pill">리스크 ${i+1}</span><h3>${t}</h3><p>${r}</p><div class="bi-callout"><b>검증 방법</b><br>${a}</div></article>`).join('')}</div><article class="bi-card"><h3>근거 수집함</h3><p class="bi-muted">출처와 링크는 사용자가 등록합니다. 외부 자료가 사업의 실제 수요를 입증하지는 않습니다.</p><div class="bi-form"><label class="bi-field"><span>문서 제목</span><input id="bi-source-name" placeholder="보고서·조사"></label><label class="bi-field"><span>출처 URL</span><input id="bi-source-url" type="url" placeholder="https://..."></label></div><label class="bi-field"><span>자료가 설명하는 것 / 한계</span><textarea id="bi-source-note" rows="2"></textarea></label><button class="bi-btn bi-primary" data-action="add-source">근거 등록</button><div class="bi-sources">${p.sources.map((s,i)=>`<div class="bi-gate"><div><b>${esc(s.name)}</b><small>${esc(s.url)}</small><small>${esc(s.note)}</small></div><button class="bi-btn bi-light" data-remove="${i}">삭제</button></div>`).join('')||'<p class="bi-muted">등록된 근거 없음</p>'}</div></article><article class="bi-card"><h3>사업 메모</h3><textarea data-notes rows="5" placeholder="가설, 의사결정, 조사 결과를 기록하세요.">${esc(p.notes)}</textarea></article>`;}
export function mountBusiness(root){
 if(!root)return;
 let list,active=0,tab='result',storageOk=true;
 try{const raw=JSON.parse(localStorage.getItem(key)||'null');list=raw?.list?.length?raw.list.map(normalizeProject):[newProject()];active=Math.min(Math.max(0,Number(raw?.active)||0),list.length-1);}catch{list=[newProject()];}
 const save=()=>{try{localStorage.setItem(key,JSON.stringify({list,active}));storageOk=true;}catch{storageOk=false;const hint=root.querySelector('[data-save-status]');if(hint)hint.textContent='저장 불가 · 백업 필요';}};
 const project=()=>list[active];
 function render(){
  const p=project();
  root.innerHTML=`<div class="bi-shell"><header class="bi-head"><div><span class="bi-kicker">ATLAS / BUSINESS INTELLIGENCE</span><h1>사업 검증</h1><p>아이디어를 숫자로. 숫자를 검증으로.</p></div><span class="bi-save" data-save-status>${storageOk?'● 기기 저장':'저장 불가'}</span></header><div class="bi-project"><label><span>현재 프로젝트</span><select data-project>${list.map((v,i)=>`<option value="${i}" ${i===active?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label><button class="bi-btn bi-light" data-action="new">+ 새 사업</button><details class="bi-menu"><summary>관리 ⋯</summary><div><button data-action="rename">이름 변경</button><button data-action="report">분석 보고서 받기</button><button data-action="export">JSON 백업</button><button data-action="import">JSON 불러오기</button><input type="file" data-import accept=".json,application/json" hidden></div></details></div><nav class="bi-tabs" aria-label="사업 검증 메뉴">${steps.map(([id,label,num])=>`<button data-goto="${id}" class="${tab===id?'active':''}" aria-pressed="${tab===id}"><small>${num}</small>${label}</button>`).join('')}</nav><div class="bi-content">${({result,inputs,evidence,red})[tab](p)}</div><footer class="bi-footer">ATLAS BI · 시나리오와 실측은 분리 · 모든 금액은 원화 · 데이터는 이 브라우저에 저장</footer></div>`;
 }
 function updateGate(){const el=root.querySelector('#bi-gates');if(el)el.innerHTML=gates(validate(project().evidence))}
 root.addEventListener('click',event=>{
  const b=event.target.closest('button');if(!b)return;
  if(b.dataset.goto){tab=b.dataset.goto;render();root.scrollIntoView({block:'start',behavior:'smooth'});return;}
  if(b.dataset.remove!==undefined){project().sources.splice(Number(b.dataset.remove),1);save();render();return;}
  const p=project(),action=b.dataset.action;
  if(action==='new'||action==='rename'){const n=prompt('사업 이름',action==='new'?'새 사업':p.name);if(!n?.trim())return;if(action==='new'){list.push(newProject(n.trim()));active=list.length-1;tab='inputs';}else p.name=n.trim().slice(0,100);save();render();}
  if(action==='export')download('ATLAS-BI-'+p.name+'.json',JSON.stringify(p,null,2),'application/json');
  if(action==='import')root.querySelector('[data-import]')?.click();
  if(action==='report'){
    const m=simulate(p.x),t=m.total,lines=['# '+p.name+' | ATLAS BI','가정 기반 분석 — 검증된 수익 예측 아님','첫해 추가 순이익: '+won(t.profit),'구독 총액: '+won(t.gross),'기존 결제 이익 감소: '+won(t.loss),'신규 구독: '+fmt(t.newSubscribers)+'명','## 입력 가정',...Object.entries(p.x).map(([k,v])=>'- '+fields[k][0]+': '+fmt(v)+' '+fields[k][1]),'## 실측 가설',...validate(p.evidence).map(g=>'- '+g.id+' '+g.title+': '+g.status+' / '+metricText(g)),'실험 출처: '+p.evidence.source,'## 근거',...p.sources.map(s=>'- '+s.name+' '+s.url+' '+s.note),'## 메모',p.notes];
    download('ATLAS-BI-'+p.name+'.md',lines.join('\n'),'text/markdown;charset=utf-8');
  }
  if(action==='add-source'){const name=root.querySelector('#bi-source-name').value.trim(),url=root.querySelector('#bi-source-url').value.trim(),note=root.querySelector('#bi-source-note').value.trim();if(!name||!url){alert('문서 제목과 URL을 입력하세요.');return;}try{if(!['https:','http:'].includes(new URL(url).protocol))throw 0;}catch{alert('올바른 http/https URL을 입력하세요.');return;}p.sources.push({name,url,note});save();render();}
 });
 root.addEventListener('input',event=>{
  const el=event.target,p=project();
  if(el.dataset.arm){p.evidence[el.dataset.arm][el.dataset.measure]=el.value;updateGate();save();}
  if(el.dataset.evidence){p.evidence[el.dataset.evidence]=el.type==='checkbox'?el.checked:el.value;updateGate();save();}
  if(el.hasAttribute('data-notes')){p.notes=el.value;save();}
 });
 root.addEventListener('change',async event=>{
  const el=event.target;
  if(el.dataset.field){project().x=sanitize({...project().x,[el.dataset.field]:el.value});el.value=project().x[el.dataset.field];save();}
  if(el.hasAttribute('data-project')){active=Number(el.value);tab='result';save();render();}
  if(el.hasAttribute('data-import')&&el.files?.[0]){try{const p=JSON.parse(await el.files[0].text());if(!p||!p.x||typeof p.x!=='object')throw 0;list.push(normalizeProject(p));active=list.length-1;tab='result';save();render();}catch{alert('ATLAS BI 프로젝트 JSON이 아닙니다.');}}
 });
 save();render();
}
