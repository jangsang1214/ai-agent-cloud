import './panel.css';
import {baseline,sanitize,emptyArm} from './model.js';
import {growthDefaults,cleanGrowth,forecast,requiredConversion,maxDisplacement,stress,priceGrid,riskSimulation,sensitivity36,sampleSize,meanSampleSize,hypothesisMeta,thresholdsDefault,cleanThresholds,checkEvidence,decide,redTeamReview,researchBrief,cleanSource,marketDefaults,cleanMarket,marketFunnel,defaultTiers,cleanTiers,tierForecast} from './strategy.js';
const fields={
 reach:['첫해 실제 도달 고객','명','전체 시장이 아닌 중복 없는 고객',100000],
 existing:['기존 유료 고객 비율','%','도달 고객 중 기존 결제자',1],
 conversion:['무료 고객 구독 전환율','%','실제 결제 전환 가정',.1],
 paidConversion:['기존 유료 고객 구독 전환율','%','기존 결제자의 전환',.1],
 price:['월 구독료','원','동일 상품의 월 결제액',100],
 churn:['월 해지율','%','매달 활성 구독자 중 이탈',1],
 deduction:['정산·세금·수수료 공제율','%','중복 없이 합산',1],
 variable:['월 구독자당 추가 원가','원','혜택 비용 제외',100],
 cac:['신규 구독자당 확보 비용','원','마케팅 등',100],
 fixed:['월 고정비','원','인건비·관리 등',100000],
 setup:['초기 구축비','원','일회성 비용',1000000],
 cookieLoss:['전환한 기존 고객 월 이익 감소','원','기존 매출이 아닌 기여이익 감소',100],
 spillover:['비전환 고객 월 이익 감소','원','상품 노출에 따른 기존 이익 감소',10],
 elasticity:['가격 민감도','배','1이면 가격 2배에 전환율 절반이라는 가정',.1],
 uncertainty:['가정 변동 폭','%','시뮬레이션의 가정 범위',5],
 market:['3년간 접근 가능한 순고객 한도','명','중복 없이 실제 접근 가능한 사람 · 가정',100000],
 reachGrowth:['연간 도달 증가율','%','2·3년차 신규 도달 성장',5],
 fixedGrowth:['연간 고정비 증가율','%','2·3년차 비용 증가',1],
 discount:['연간 할인율','%','증분 현금흐름 할인',1],
 benefitCost:['구독자당 월 혜택 원가','원','추가 무료 이용권·리워드 정산 비용',100],
 spillPersistence:['비전환 잠식 지속 기간','개월','노출 후 영향 지속 가정',1],
 cashBudget:['허용 초기·운전자금','원','최대 가용 예산',1000000],
 correlation:['위험 동반 변화 강도','0~1','불황에서 수요·비용 악화 동반 정도',.05]
};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number.isFinite(n)?Math.round(n).toLocaleString('ko-KR'):'—';
const won=n=>{if(!Number.isFinite(n))return'—';const z=Math.abs(n),s=n<0?'−':'';return s+(z>=1e8?(z/1e8).toFixed(2)+'억':z>=1e4?fmt(z/1e4)+'만':fmt(z))+'원'};
const pct=n=>Number.isFinite(n)?(n*100).toFixed(1)+'%':'—';
const prot={outcome:'',window:'',date:'',preregistered:false,thresholds:null,baseRate:3,targetRate:5,sd:1000,effect:200};
const ready={rights:'unknown',costs:'unknown',safety:'unknown'};
const key='atlas.business.v1'; // non-destructive V1 migration
const make=(name='새 사업')=>({name,idea:'',customer:'',region:'',x:{...baseline},growth:{...growthDefaults},marketSizing:{...marketDefaults},tiers:defaultTiers.map(t=>({...t})),thresholds:{...thresholdsDefault},plan:{...prot},readiness:{...ready},evidence:{a:emptyArm(),b:emptyArm(),c:emptyArm(),source:'',randomized:false,priceB:9900,priceC:19900},notes:'',sources:[],competitors:[]});
const str=(v,n=5000)=>String(v??'').slice(0,n);
function competitor(c={}){
 return {name:str(c.name,150),type:str(c.type,80),feature:str(c.feature,1500),price:str(c.price,150),gap:str(c.gap,1500),url:cleanSource({url:c.url}).url,checked:str(c.checked,40)};
}
export function normalizeProject(p={}){
 const d=make(),e=p.evidence||{};
 return {...d,name:str(p.name||d.name,100),idea:str(p.idea),customer:str(p.customer,250),region:str(p.region,150),notes:str(p.notes,20000),x:sanitize(p.x),growth:cleanGrowth(p.growth),marketSizing:cleanMarket(p.marketSizing),tiers:cleanTiers(p.tiers),thresholds:cleanThresholds(p.thresholds),plan:{...prot,...Object.fromEntries(Object.keys(prot).filter(k=>!['preregistered','thresholds'].includes(k)).map(k=>[k,typeof p.plan?.[k]==='number'||typeof p.plan?.[k]==='string'?p.plan[k]:prot[k]])),preregistered:p.plan?.preregistered===true,thresholds:p.plan?.thresholds?cleanThresholds(p.plan.thresholds):null},readiness:Object.fromEntries(Object.keys(ready).map(k=>[k,p.readiness?.[k]==='confirmed'?'confirmed':'unknown'])),sources:Array.isArray(p.sources)?p.sources.filter(s=>s&&typeof s==='object').slice(0,300).map(cleanSource).filter(s=>s.name):[],competitors:Array.isArray(p.competitors)?p.competitors.filter(s=>s&&typeof s==='object').slice(0,100).map(competitor).filter(s=>s.name):[],evidence:{...d.evidence,source:str(e.source),randomized:e.randomized===true,priceB:e.priceB??9900,priceC:e.priceC??19900,...Object.fromEntries(['a','b','c'].map(k=>[k,Object.fromEntries(Object.keys(emptyArm()).map(f=>[f,['number','string'].includes(typeof e[k]?.[f])?e[k][f]:'']))]))}};
}
const tabs=[['result','판단'],['research','시장·경쟁'],['inputs','재무'],['evidence','검증'],['red','레드팀']];
const kindLabels={context:'공개 맥락',estimate:'가정·추정',candidate:'검토 후보',measurement:'사용자 실측 기록'};
const statusClass=s=>s==='기준 충족'?'good':s==='기준 미달'?'bad':'neutral';
const metricText=g=>g.metric?(g.id==='H1'||g.id==='H4'?pct(g.metric.p)+' · 95% '+pct(g.metric.low)+' ~ '+pct(g.metric.high):fmt(g.metric.delta)+' · 95% '+fmt(g.metric.low)+' ~ '+fmt(g.metric.high)):'아직 실측 없음';
const download=(name,content,type)=>{const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
const block=(title,body,sub='')=>`<article class="bi-card"><h3>${title}</h3>${sub?`<p class="bi-muted">${sub}</p>`:''}${body}</article>`;
const field=(p,k,group='x')=>{const [label,unit,help,step]=fields[k];return `<label class="bi-field"><span>${label}</span><div class="bi-number"><input type="number" data-group="${group}" data-field="${k}" step="${step}" value="${p[group][k]}" /><span>${unit}</span></div><small>${help}</small></label>`};
const btn=(text,action,extra='')=>`<button class="bi-btn bi-light" data-action="${action}" ${extra}>${text}</button>`;
const go=(text,target,cls='bi-light')=>`<button class="bi-btn ${cls}" data-goto="${target}">${text}</button>`;
const txt=(label,key,value,placeholder='',multiline=false,attr='data-meta')=>`<label class="bi-field"><span>${label}</span>${multiline?`<textarea ${attr}="${key}" rows="3" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`:`<input ${attr}="${key}" value="${esc(value)}" placeholder="${esc(placeholder)}">`}</label>`;
const kpi=(label,value,note='')=>`<article><small>${label}</small><strong>${value}</strong><p>${note}</p></article>`;
function chart(rows){
 const nums=[rows[0].balance-rows[0].operating,...rows.map(r=>r.balance)],min=Math.min(0,...nums),max=Math.max(0,...nums),scale=(max-min)||1;
 const py=v=>112-(v-min)/scale*90,px=i=>12+i*296/(nums.length-1);
 return `<svg class="bi-chart" viewBox="0 0 320 138" role="img" aria-label="36개월 누적 증분 현금흐름"><line x1="12" x2="308" y1="${py(0)}" y2="${py(0)}" stroke="#8b98a8" stroke-dasharray="4 4"/><polyline points="${nums.map((v,i)=>px(i)+','+py(v)).join(' ')}" fill="none" stroke="#2f79fa" stroke-width="3" stroke-linecap="round"/>${[0,12,24,36].filter(i=>i<nums.length).map(i=>`<circle cx="${px(i)}" cy="${py(nums[i])}" r="3" fill="#2f79fa"><title>${i}개월 ${won(nums[i])}</title></circle><text x="${Math.min(px(i),290)}" y="130">${i}월</text>`).join('')}</svg>`;
}
function derived(p,full=true){
 const f=forecast(p.x,p.growth),gates=checkEvidence(p.evidence,p.thresholds,p.plan),risk=riskSimulation(p.x,p.growth,full?1000:300),decision=decide(p,{forecast:f,gates,risk});
 return {f,gates,risk,decision};
}
function dashboard(p){
 const {f,gates,risk,decision}=derived(p),t=f.total,critical=gates.filter(g=>['H1','H3','H4','H6'].includes(g.id)&&g.status==='기준 충족').length,top=sensitivity36(p.x,p.growth).slice(0,3);
 return `<div class="bi-verdict bi-${decision.level}"><div><span class="bi-pill">의사결정 · 실측 핵심 ${critical}/4</span><h2>${decision.title}</h2><p>${decision.reason}</p><p><b>다음 행동:</b> ${decision.next}</p></div>${go('검증 시작','evidence','bi-white')}</div>
 <div class="bi-kpis">${kpi('36개월 누적 증분 손익',won(t.profits),'가정 기반 · 초기비 포함')}${kpi('최대 필요 자금',won(t.peakFunding),'최대 누적 적자')}${kpi('첫해 기존 이익 감소',won(f.years[0].loss),'잠식 및 비전환 영향')}</div>
 <div class="bi-grid">${block('지금 가장 중요한 3가지',top.map((v,i)=>`<div class="bi-priority"><span>${i+1}</span><div><b>${fields[v.key]?.[0]||v.key}</b><small>36개월 손익 영향 폭 ${won(v.impact)} · ±20% (혜택 최소 500원)</small></div></div>`).join('')+go('가정 수정','inputs'),'변수가 움직였을 때 가장 큰 영향을 주는 항목')}
 ${block('근거 현황',`<div class="bi-big">${p.sources.filter(s=>s.kind==='context').length}개 공개 근거</div><p>${p.competitors.length}개 경쟁 대안 · ${gates.filter(g=>g.status==='기준 충족').length}/7 실측 기준 충족</p><p>공개 자료는 맥락일 뿐, 사업의 결제·잠식·유지 실측은 별도입니다.</p>${go('시장·경쟁 확인','research')}`)}
 ${block('36개월 누적 현금흐름',chart(f.rows)+`<p>회수: ${t.payback===null?'기간 내 미회수':t.payback+'개월'} · NPV ${won(t.npv)}</p><p class="bi-muted">가정에 따른 세전 증분 현금흐름 대용치. 운전자본·법인세·금융비용 제외.</p>`)}
 ${block('하방 위험',`<div class="bi-big">${pct(risk.downside)}</div><p>1,000개 가정 조합 중 36개월 적자 비중</p><div class="bi-ledger"><div><span>하위 10%</span><b>${won(risk.p10)}</b></div><div><span>중앙값</span><b>${won(risk.median)}</b></div><div><span>상위 10%</span><b>${won(risk.p90)}</b></div></div><p class="bi-muted">실제 실패 확률이 아니라 가정 분포의 결과.</p>`)}</div>
 ${block('다음 실행',`<div class="bi-actions">${go('시장 조사','research')}${go('수익 구조 수정','inputs')}${go('검증 실험','evidence')}${go('레드팀','red')}${btn('보고서 받기','report')}</div>`)}`;
}
function finance(p){
 const {f,risk}=derived(p),t=f.total,req=requiredConversion(p.x,p.growth),max=maxDisplacement(p.x,p.growth),prices=priceGrid(p.x,p.growth),best=prices.reduce((a,b)=>b.profits>a.profits?b:a,prices[0]);
 const matrix=[.5,1,1.5].map(k=>[.5,1,1.5].map(j=>forecast({...p.x,conversion:p.x.conversion*k,cookieLoss:p.x.cookieLoss*j},p.growth,12).total.profits));
 return `<div class="bi-section-head"><h2>돈을 버는 조건은?</h2><p>숫자를 조정한 뒤 결과를 비교하세요. 모두 가정이며, 매출과 순증분 손익은 다릅니다.</p></div>
 <div class="bi-kpis">${kpi('1년차 증분 손익',won(f.years[0].profit),'초기비 포함')}${kpi('36개월 NPV',won(t.npv),'설정 할인율 적용')}${kpi('추가 자금 부족액',won(t.fundingGap),'설정 예산 대비')}</div>
 ${block('핵심 숫자',`<div class="bi-form">${['reach','price','conversion','paidConversion','existing','churn'].map(k=>field(p,k)).join('')}</div><button class="bi-btn bi-primary" data-action="recalc">다시 계산</button>`)}
 <details class="bi-card" data-keep="costs"><summary>비용·잠식·성장 고급 설정</summary><div class="bi-form">${['deduction','variable','cac','fixed','setup','cookieLoss','spillover','elasticity','uncertainty'].map(k=>field(p,k)).join('')}${Object.keys(growthDefaults).map(k=>field(p,k,'growth')).join('')}</div><button class="bi-btn bi-primary" data-action="recalc">다시 계산</button></details>
 ${block('3개년 손익 및 시장 포화',`<div class="bi-scroll"><table><thead><tr><th>연도</th><th>총 결제</th><th>증분 손익</th><th>기존 이익 감소</th><th>연말 구독자</th><th>신규 도달</th></tr></thead><tbody>${f.years.map(y=>`<tr><td>${y.year}년차</td><td>${won(y.gross)}</td><td>${won(y.profit)}</td><td>${won(y.loss)}</td><td>${fmt(y.active)}</td><td>${fmt(y.reach)}</td></tr>`).join('')}</tbody></table></div><p>3년 중복 없는 도달 ${fmt(t.reach)} / 설정 시장 ${fmt(f.g.market)}명. 구독 혜택 총 원가 ${won(t.benefits)}.</p>${chart(f.rows)}${btn('36개월 CSV','csv')}`)}
 <div class="bi-grid">${block('손익분기 역산',`<div class="bi-ledger"><div><span>첫해 무료 고객 최소 전환율</span><b>${req===null?'해 없음':req.toFixed(2)+'%'}</b></div><div><span>기존 전환자당 최대 월 이익 감소</span><b>${max===null?'산정 불가':won(max)}</b></div><div><span>구독자 월 기여이익 (혼합)</span><b>${won(t.activeUnit)}</b></div><div><span>단순 LTV / CAC</span><b>${t.ltvCac===null?'산정 불가':t.ltvCac.toFixed(2)+'배'}</b></div></div><p class="bi-muted">나머지 가정 고정. LTV는 일정 이탈률 기반·고정비 및 비전환 영향 제외.</p>`)}
 ${block('시나리오 비교',`<div class="bi-ledger">${stress(p.x,p.growth).map(s=>`<div><span>${s.label}</span><b>${won(s.profits)}</b></div>`).join('')}<div><span>상위 10% 필요자금</span><b>${won(risk.funding90)}</b></div></div><p class="bi-muted">수요·비용이 동시에 나빠질 수 있는 상관 가정 반영. 실제 확률 아님.</p>`)}
 </div>${block('무료 고객 전환 × 기존 결제 잠식',`<p class="bi-muted">첫해 순증분 손익. 행은 무료 고객 전환율, 열은 전환한 기존 고객 월 이익 감소의 가정 배수.</p><div class="bi-scroll"><table><thead><tr><th>전환 / 잠식</th><th>0.5배</th><th>1배</th><th>1.5배</th></tr></thead><tbody>${matrix.map((row,i)=>`<tr><th>${[.5,1,1.5][i]}배</th>${row.map(v=>`<td class="${v>=0?'bi-cell-good':'bi-cell-bad'}">${won(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`)}
 ${block('가격별 예상 손익',`<p class="bi-muted">동일 상품·가격만 달리하는 가정. 다른 혜택·플랜은 별도 프로젝트로 비교하세요. 실제 탄력성 실측 없음.</p><div class="bi-scroll"><table><thead><tr><th>월 요금</th><th>1년 손익</th><th>3년 손익</th><th>3년 가입자</th></tr></thead><tbody>${prices.map(v=>`<tr class="${best?.price===v.price?'bi-highlight':''}"><td>${fmt(v.price)}원</td><td>${won(v.year1)}</td><td>${won(v.profits)}</td><td>${fmt(v.newSubscribers)}</td></tr>`).join('')}</tbody></table></div>`)}
 ${tierSection(p)}`;
}
function marketSizing(p){
 const m=marketFunnel(p.marketSizing),labels={population:'기간이 일치하는 순고객 모수 (명)',segment:'목표 고객 비율 (%)',fit:'제품 적합 고객 비율 (%)',channel:'3년 접근 채널 비율 (%)',firstYear:'첫해 도달 가능한 비율 (%)'};
 return block('시장 규모 계산 (TAM → SAM → 접근 가능 고객)',`<p class="bi-muted">모수는 동일 기간의 중복 없는 고객 수. MAU·다운로드·사교육비를 순고객으로 환산하지 않습니다. 실제 대상·적합·도달 비율은 별도 검증해야 합니다.</p><div class="bi-form">${Object.entries(labels).map(([k,l])=>`<label class="bi-field"><span>${l}</span><input type="number" step="any" min="0" data-sizing="${k}" value="${esc(p.marketSizing[k])}" placeholder="미확인"></label>`).join('')}</div>${m?`<div class="bi-ledger"><div><span>전체 관련 모수</span><b>${fmt(m.population)}명</b></div><div><span>목표 고객</span><b>${fmt(m.target)}명</b></div><div><span>제품 적합 고객</span><b>${fmt(m.sam)}명</b></div><div><span>3년 접근 한도</span><b>${fmt(m.accessible)}명</b></div><div><span>첫해 도달</span><b>${fmt(m.year1)}명</b></div></div>${btn('이 가정을 재무에 적용','apply-market')}`:'<p class="bi-muted">실제 또는 명시적 가정 모수를 입력하면 계산됩니다.</p>'}${btn('시장 규모 다시 계산','recalc')}`);
}
function tierSection(p){
 const r=tierForecast(p.x,p.growth,p.tiers),labels={name:'플랜 이름',price:'월 가격 (원)',share:'신규 구독 배분 (%)',churn:'월 이탈률 (%)',benefit:'월 혜택 비용 (원/활성)',loss:'월 기존 이익 감소 (원/기존 활성)'};
 return `<details class="bi-card" data-keep="tiers"><summary>여러 구독 요금제 동시 설계</summary><p class="bi-muted">동일 신규 가입자를 요금제별로 한 번만 나눕니다. 공통비와 잠식도 중복 계산하지 않습니다. 신규 총 전환율은 기본 가정과 같고 플랜별 가격 탄력성·전환 이동은 별도 실측이 필요합니다.</p>${p.tiers.map((t,i)=>`<div class="bi-source"><h4>플랜 ${i+1}</h4><div class="bi-form">${Object.entries(labels).map(([k,l])=>`<label class="bi-field"><span>${l}</span><input type="${k==='name'?'text':'number'}" step="any" data-tier="${i}" data-tier-field="${k}" value="${esc(t[k])}"></label>`).join('')}</div></div>`).join('')}<p>신규 고객 배분 합계: ${r.share}% (100% 필요)</p><button class="bi-btn bi-primary" data-action="recalc">요금제 비교 계산</button>${r.valid?`<div class="bi-kpis bi-two">${kpi('전체 1년 증분 손익',won(r.total.year1),'공통비 한 번만 반영')}${kpi('전체 36개월 증분 손익',won(r.total.profit),'신규 가입 중복 없음')}</div><div class="bi-scroll"><table><thead><tr><th>플랜</th><th>총 신규</th><th>36개월 결제액</th><th>직접 기여이익</th><th>36개월 말 활성</th></tr></thead><tbody>${r.tiers.map(t=>`<tr><td>${esc(t.name)}</td><td>${fmt(t.join)}</td><td>${won(t.gross)}</td><td>${won(t.contribution)}</td><td>${fmt(t.active)}</td></tr>`).join('')}</tbody></table></div><p>전체 기존 이익 감소 ${won(r.total.loss)} · 최대 필요 자금 ${won(r.total.peakFunding)}.</p><p class="bi-muted">플랜별 직접 기여이익은 공통비·비전환 잠식·초기비 제외. 전체 손익에는 모두 반영.</p>`:'<p class="bi-muted">배분 합계를 정확히 100%로 조정하세요.</p>'}</details>`;
}
function research(p){
 return `<div class="bi-section-head"><h2>시장과 경쟁을 파악한다</h2><p>아이디어, 고객, 지역을 기록한 뒤 공식 근거를 수집하세요. 출처가 있다고 해서 사업 수요가 입증되는 것은 아닙니다.</p></div>
 ${block('사업 아이디어',txt('누구의 어떤 문제를 해결하나요?','idea',p.idea,'예: 기존 독서에 학습 기능을 추가한 구독 상품',true)+`<div class="bi-form">${txt('목표 고객','customer',p.customer,'예: 학부모·학생')}${txt('시장/지역','region',p.region,'예: 한국')}</div><div class="bi-actions">${btn('심층 리서치 질문 복사','brief')}${btn('리서치 JSON 양식','template')}</div><p class="bi-muted">ChatGPT에 복사한 질문을 붙여 넣고, 검색한 자료를 아래 JSON으로 등록할 수 있습니다. 자동으로 외부에 사업 내용을 보내지 않습니다.</p>`)}
 ${marketSizing(p)}
 ${block('공개 학술 문헌 검색',`<label class="bi-field"><span>공개 검색어 (비공개 아이디어를 입력하지 마세요)</span><input id="bi-query" placeholder="예: extensive reading language learning"></label><button class="bi-btn bi-primary" data-action="search">Crossref 검색</button><div id="bi-search-results" aria-live="polite"></div><p class="bi-muted">Crossref의 실제 서지 메타데이터 검색. 결과는 검토 후보이며, 논문 내용·품질·사업 수요가 확인된 것은 아닙니다.</p>`)}
 ${block('시장 근거 · 출처 저장소',`<p class="bi-muted">공개 수치·추정·실측 기록을 구분합니다. 수치·단위·기간·범위 자료를 모델 입력에 자동 섞지 않습니다.</p>
 <div class="bi-sources">${p.sources.length?p.sources.map((s,i)=>`<div class="bi-source"><div class="bi-source-head"><span class="bi-status neutral">${kindLabels[s.kind]}</span><small>${esc(s.checked||'확인일 미기재')}</small></div><h4>${esc(s.name)}</h4>${s.metric?`<div class="bi-source-value">${esc(s.metric)} · ${esc(s.value)} ${esc(s.unit)}</div>`:''}<p>${esc((s.period?s.period+' · ':'')+s.scope)}</p><p>${esc(s.note)}</p><div class="bi-actions">${s.url?`<a class="bi-link" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">원문 확인</a>`:''}${btn('제거','remove-source',`data-index="${i}"`)}</div></div>`).join(''):'<p class="bi-muted">자료를 등록하세요.</p>'}</div>
 <details><summary>출처 직접 추가 / JSON 등록</summary><div class="bi-form">${[['name','출처 제목'],['url','공식 URL'],['metric','지표'],['value','값'],['unit','단위'],['period','기간'],['scope','모수/범위'],['checked','확인일']].map(([k,l])=>`<label class="bi-field"><span>${l}</span><input id="bi-source-${k}"></label>`).join('')}<label class="bi-field"><span>근거 유형</span><select id="bi-source-kind">${Object.entries(kindLabels).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label></div><label class="bi-field"><span>설명과 한계</span><textarea id="bi-source-note" rows="3"></textarea></label><button class="bi-btn bi-primary" data-action="add-source">등록</button><label class="bi-field"><span>조사 결과 JSON 배열</span><textarea id="bi-source-json" rows="3" placeholder='[{"name":"보고서","url":"https://...","kind":"context","note":"한계"}]'></textarea></label>${btn('JSON 가져오기','source-import')}</details>`)}
 ${block('경쟁 대안 비교',`<p class="bi-muted">제품 기능과 가격은 확인된 사실, 차별성은 가설로 분리하세요.</p><div class="bi-grid">${p.competitors.map((c,i)=>`<div class="bi-source"><span class="bi-status neutral">${esc(c.type||'미분류')}</span><h4>${esc(c.name)}</h4><p><b>확인된 기능:</b> ${esc(c.feature||'미확인')}</p><p><b>가격·수익모델:</b> ${esc(c.price||'미확인')}</p><p><b>차별 가설:</b> ${esc(c.gap||'미검증')}</p><small>${esc(c.checked)}</small><div class="bi-actions">${c.url?`<a class="bi-link" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">공식 출처</a>`:''}${btn('제거','remove-competitor',`data-index="${i}"`)}</div></div>`).join('')||'<p class="bi-muted">경쟁 대안을 등록하세요.</p>'}</div><details><summary>경쟁사 추가</summary><div class="bi-form">${[['name','제품/기업'],['type','직접/간접/대체'],['price','가격·수익모델'],['url','공식 URL'],['checked','확인일']].map(([k,l])=>`<label class="bi-field"><span>${l}</span><input id="bi-comp-${k}"></label>`).join('')}</div><label class="bi-field"><span>확인된 기능</span><textarea id="bi-comp-feature" rows="2"></textarea></label><label class="bi-field"><span>우리 차별 가설</span><textarea id="bi-comp-gap" rows="2"></textarea></label><button class="bi-btn bi-primary" data-action="add-competitor">등록</button></details>`)}`;
}
const armFields={n:'배정 고객 수',paid:'실제 결제 고객 수',renewEligible:'갱신 대상 수',renewed:'갱신 고객 수',cookieMean:'기존 결제 기여이익 변화 평균 (원/인)',cookieSd:'기존 결제 변화 표준편차 (원)',netMean:'전체 순기여이익 변화 평균 (원/인)',netSd:'전체 순기여이익 변화 표준편차 (원)',learningMean:'고객 성과 변화 평균 (점)',learningSd:'성과 변화 표준편차 (점)'};
const armNames={a:'A · 기존 상품 유지',b:'B · 새 구독',c:'C · 다른 가격 동일 상품'};
const thresholdLabels={demand:'결제율 최소 기준 (%)',retention:'갱신율 최소 기준 (%)',cookieFloor:'기존 이익 감소 허용 하한 (원/배정 고객)',minSample:'군당 최소 표본 수'};
const gateRows=gates=>gates.map(g=>`<div class="bi-gate"><div><b>${g.id} · ${hypothesisMeta.find(h=>h[0]===g.id)?.[1]||esc(g.title)}</b><small>${metricText(g)}</small><small>${hypothesisMeta.find(h=>h[0]===g.id)?.[3]||''}</small></div><span class="bi-status ${statusClass(g.status)}">${esc(g.status)}</span></div>`).join('');
function evidence(p){
 const e=p.evidence,plan=p.plan,gates=checkEvidence(e,p.thresholds,plan),n=sampleSize(plan.baseRate,plan.targetRate),m=meanSampleSize(plan.sd,plan.effect);
 return `<div class="bi-section-head"><h2>가설을 검증하는 실험실</h2><p>실제 결제, 기존 이익 감소, 갱신과 순기여이익을 동시에 측정합니다. 설문 응답만으로 기준을 통과하지 않습니다.</p></div>
 ${block('1. 실험 기준 먼저 확정',`<p class="bi-muted">A/B/C 무작위 배정, 같은 관찰기간, 동일한 고객군과 상품. 다중 가설은 탐색적으로 해석하고 주 평가항목은 사전등록하세요.</p><div class="bi-form">${Object.entries(thresholdLabels).map(([k,l])=>`<label class="bi-field"><span>${l}</span><input type="number" step="any" data-threshold="${k}" value="${p.thresholds[k]}"></label>`).join('')}</div>${txt('주 평가항목','outcome',plan.outcome,'예: 60일 배정 고객당 순기여이익',false,'data-plan')}${txt('관찰 기간·대상','window',plan.window,'예: 60일, 동일 적격 고객, 무작위 배정',true,'data-plan')}<p class="bi-muted">${plan.preregistered?'등록 기록: '+esc(plan.date)+' · 수정시 재등록 필요':'사전등록 기록 없음'}</p><button class="bi-btn bi-primary" data-action="preregister">기준 확정 기록</button><p class="bi-muted">브라우저 기록은 외부 타임스탬프가 아니며 위변조를 막지 않습니다. 실험 시작 전 별도 기록을 보관하세요.</p>`)}
 ${block('2. 필요한 표본 규모',`<div class="bi-form">${[['baseRate','비교군 결제율 (%)'],['targetRate','감지할 결제율 (%)'],['sd','순기여이익 변화 표준편차 (원)'],['effect','최소 감지할 기여이익 차이 (원)']].map(([k,l])=>`<label class="bi-field"><span>${l}</span><input type="number" step="any" data-plan="${k}" value="${esc(plan[k])}"></label>`).join('')}</div><div class="bi-kpis bi-two">${kpi('결제율 비교 군당 표본',n===null?'입력 확인':fmt(n)+'명','양측 5% · 검정력 80% 근사')}${kpi('기여이익 비교 군당 표본',m===null?'입력 확인':fmt(m)+'명','독립군 · 동일 분산 근사')}</div><button class="bi-btn bi-light" data-action="recalc">표본수 다시 계산</button><p class="bi-muted">가설·탈락·비열등 한계·다중검정에 따라 별도 표본 설계 필요.</p>`)}
 ${block('3. 실제 데이터 입력',txt('실험 출처·기간·방법','source',e.source,'실험 기록, 데이터 출처 및 배정 방법',true,'data-evidence')+`<label class="bi-check"><input type="checkbox" data-evidence="randomized" ${e.randomized?'checked':''}> 무작위 배정 및 동일 관찰 기간 확인</label><div class="bi-form">${['B','C'].map(k=>`<label class="bi-field"><span>${k} 월 가격 (원)</span><input type="number" min="1" data-evidence="price${k}" value="${esc(e['price'+k])}"></label>`).join('')}</div><p class="bi-muted">원본 개인정보는 등록하지 마세요. 배정 고객 전체 기준의 집계값만 입력합니다.</p><div class="bi-actions">${btn('실험 CSV 양식','experiment-template')}${btn('집계 CSV 불러오기','experiment-import')}<input type="file" data-experiment accept=".csv,text/csv" hidden></div>`)}
 ${['a','b','c'].map(k=>`<details class="bi-card" ${k==='b'?'open':''}><summary>${armNames[k]}</summary><div class="bi-form">${Object.entries(armFields).map(([f,l])=>`<label class="bi-field"><span>${l}</span><input type="number" step="any" data-arm="${k}" data-measure="${f}" placeholder="미측정" value="${esc(e[k][f])}"></label>`).join('')}</div></details>`).join('')}
 ${block('4. 현재 가설 검증 결과',`<div id="bi-gates">${gateRows(gates)}</div><p class="bi-muted">95% Wilson/독립군 평균 차이 정규근사. 입력값 진위는 자동 확인하지 못합니다. 사전등록이 없으면 탐색적 결과로만 표시합니다. 해외 수요는 별도 실험이 필요합니다.</p>`)}`;
}
function red(p){
 const {f,gates,decision}=derived(p,false);
 return `<div class="bi-section-head"><h2>반대하는 사람이 먼저 검토한다</h2><p>다음은 계산과 등록 자료에 따른 규칙 기반 검토입니다. 실제 전문가 또는 독립 AI의 의견으로 표시하지 않습니다.</p></div><div class="bi-verdict bi-${decision.level}"><div><h2>${decision.title}</h2><p>${decision.reason}</p></div>${go('검증하기','evidence','bi-white')}</div><div class="bi-grid">${redTeamReview(p,f,gates).map(v=>block(v.role,`<span class="bi-status neutral">${esc(v.status)}</span><h4>${esc(v.question)}</h4><p>${esc(v.action)}</p>`)).join('')}</div>
 ${block('출시 전 필수 운영 조건',`<p class="bi-muted">실제 담당자 문서로 확인했을 때만 체크하세요. 자기 확인이며 외부 인증이 아닙니다.</p>${[['rights','권리·계약 및 정산 조건 확인'],['costs','실제 공급사 비용·운영 견적 확인'],['safety','개인정보·고객 보호 및 동의 조건 확인']].map(([k,l])=>`<label class="bi-check"><input type="checkbox" data-ready="${k}" ${p.readiness[k]==='confirmed'?'checked':''}> ${l}</label>`).join('')}${btn('판단 새로 계산','recalc')}`)}
 ${block('사업 메모 및 보고서',txt('결정 근거·해야 할 일','notes',p.notes,'현재까지 확인된 내용, 미검증 가설, 다음 실험',true)+`<div class="bi-actions">${btn('의사결정 보고서 다운로드','report')}${btn('36개월 재무 CSV','csv')}${btn('프로젝트 JSON 백업','export')}</div>`)}`;
}
function report(p){
 const {f,gates,risk,decision}=derived(p),t=f.total;
 return ['# '+p.name+' | ATLAS BUSINESS OS','작성: '+new Date().toLocaleDateString('ko-KR'),'**가정 기반 추정과 실제 실험은 분리. 자동 조사 결과는 후보이며 법인세·운전자본·금융비용은 미반영.**','## 의사결정',decision.title+' — '+decision.reason,decision.next,'## 사업','아이디어: '+p.idea,'대상: '+p.customer+' / '+p.region,'## 36개월 재무','- 누적 손익: '+won(t.profits),'- NPV: '+won(t.npv),'- 최대 필요자금: '+won(t.peakFunding),'- 자금 부족액: '+won(t.fundingGap),'- 하방 가정 적자 비중: '+pct(risk.downside)+' (실제 확률 아님)','| 연도 | 총결제 | 증분 손익 | 잠식 | 활성 |','|---|---:|---:|---:|---:|',...f.years.map(y=>`| ${y.year} | ${won(y.gross)} | ${won(y.profit)} | ${won(y.loss)} | ${fmt(y.active)} |`),'## 모든 가정',...Object.entries({...p.x,...p.growth}).map(([k,v])=>'- '+fields[k][0]+': '+v+' '+fields[k][1]),'## 시장 규모 가정',JSON.stringify(p.marketSizing),'## 동시 요금제 검토',JSON.stringify(p.tiers),'3년 증분 손익: '+(tierForecast(p.x,p.growth,p.tiers).valid?won(tierForecast(p.x,p.growth,p.tiers).total.profit):'배분 오류'),'## 검증',...gates.map(g=>'- '+g.id+' '+g.title+': '+g.status+' / '+metricText(g)),'- 실험 출처: '+p.evidence.source,'- 사전등록: '+(p.plan.preregistered?p.plan.date:'없음'),'## 공개 근거 및 한계',...p.sources.map(s=>'- ['+kindLabels[s.kind]+'] '+s.name+' '+s.url+' | '+s.metric+' '+s.value+' '+s.unit+' '+s.period+' '+s.scope+' | '+s.note+' | 확인일 '+s.checked),'## 경쟁 대안',...p.competitors.map(c=>'- '+c.name+' '+c.url+' | '+c.feature+' | 가격 '+c.price+' | 차별 가설 '+c.gap),'## 레드팀',...redTeamReview(p,f,gates).map(r=>'- '+r.role+': '+r.question+' / '+r.status+' / '+r.action),'## 메모',p.notes].join('\n');
}
const csvFields=['month','reach','reachTotal','newFree','newPaid','active','free','paid','gross','retained','displaced','spill','benefits','variable','cac','fixed','contribution','operating','balance','npv'];
const experimentFields=['arm',...Object.keys(armFields)];
function parseExperiment(text){
 const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/).map(line=>line.split(',').map(v=>v.trim()));
 if(lines[0]?.join(',')!==experimentFields.join(',')||lines.length!==4)throw Error('양식 헤더 및 A/B/C 3개 행을 확인하세요.');
 const result={};for(const r of lines.slice(1)){const k=r[0].toLowerCase();if(!['a','b','c'].includes(k)||result[k]||r.length!==experimentFields.length)throw Error('군 또는 열이 올바르지 않습니다.');result[k]=Object.fromEntries(experimentFields.slice(1).map((f,i)=>{const v=r[i+1];if(v!==''&&!Number.isFinite(Number(v)))throw Error('수치만 입력하세요.');return[f,v];}));}
 return result;
}
export function mountBusiness(root){
 if(!root)return;
 let list,active=0,tab='result',storageOk=true,searchRequest=0,searchRows=[];
 try{const raw=JSON.parse(localStorage.getItem(key)||'null');list=raw?.list?.length?raw.list.map(normalizeProject):[make()];active=Math.min(Math.max(0,Math.trunc(Number(raw?.active)||0)),list.length-1);}catch{list=[make()];}
 const p=()=>list[active],save=()=>{try{localStorage.setItem(key,JSON.stringify({list,active}));storageOk=true;}catch{storageOk=false;const hint=root.querySelector('[data-save-status]');if(hint)hint.textContent='저장 불가 · 백업 필요';}};
 const view={result:dashboard,research,inputs:finance,evidence,red};
 function render(){
  searchRequest++;
  const opened=new Set([...root.querySelectorAll('details[data-keep][open]')].map(e=>e.dataset.keep));
  root.innerHTML=`<div class="bi-shell"><header class="bi-head"><div><span class="bi-kicker">ATLAS / BUSINESS OS</span><h1>사업 검증 <span class="bi-version">2.0</span></h1><p>아이디어에서 의사결정까지</p></div><span class="bi-save" data-save-status>${storageOk?'기기 저장':'저장 불가'}</span></header><div class="bi-project"><label><span>프로젝트</span><select data-project>${list.map((v,i)=>`<option value="${i}" ${i===active?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label>${btn('+ 새 사업','new')}<details class="bi-menu"><summary>관리</summary><div>${btn('이름 변경','rename')}${btn('보고서 받기','report')}${btn('JSON 백업','export')}${btn('JSON 불러오기','import')}<input type="file" data-import accept=".json,application/json" hidden></div></details></div><nav class="bi-tabs bi-tabs-v2" aria-label="사업 검증">${tabs.map(([id,label])=>`<button data-goto="${id}" class="${tab===id?'active':''}" aria-pressed="${tab===id}">${label}</button>`).join('')}</nav><div class="bi-content">${view[tab](p())}</div><footer class="bi-footer">ATLAS BUSINESS OS · 가정과 실측 분리 · 기기 저장 · 외부 자동 전송 없음</footer></div>`;
  for(const el of root.querySelectorAll('details[data-keep]'))if(opened.has(el.dataset.keep))el.open=true;
 }
 const get=id=>root.querySelector('#'+id)?.value.trim()||'';
 const updateGates=()=>{const el=root.querySelector('#bi-gates');if(el)el.innerHTML=gateRows(checkEvidence(p().evidence,p().thresholds,p().plan));};
 const readFields=(prefix,keys)=>Object.fromEntries(keys.map(k=>[k,get(prefix+k)]));
 function commitFields(){
  const project=p();
  for(const el of root.querySelectorAll('[data-field][data-group]')){
   const k=el.dataset.group;
   if(el.value!==''&&Number.isFinite(Number(el.value)))project[k]=(k==='x'?sanitize:cleanGrowth)({...project[k],[el.dataset.field]:el.value});
  }
  for(const el of root.querySelectorAll('[data-threshold]')){
   const k=el.dataset.threshold;
   if(el.value!==''&&Number.isFinite(Number(el.value))&&Number(el.value)!==project.thresholds[k]){project.thresholds=cleanThresholds({...project.thresholds,[k]:el.value});project.plan.preregistered=false;}
  }
  for(const el of root.querySelectorAll('[data-sizing]'))project.marketSizing=cleanMarket({...project.marketSizing,[el.dataset.sizing]:el.value});
  const tiers=project.tiers.map(t=>({...t}));for(const el of root.querySelectorAll('[data-tier]'))tiers[Number(el.dataset.tier)][el.dataset.tierField]=el.value;project.tiers=cleanTiers(tiers);
  save();
 }
 async function search(){
  const q=get('bi-query'),el=root.querySelector('#bi-search-results');if(!q){el.textContent='공개 검색어를 입력하세요.';return;}
  const seq=++searchRequest,controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);el.textContent='Crossref 실제 문헌 메타데이터 검색 중…';
  try{
   const res=await fetch('https://api.crossref.org/works?query.bibliographic='+encodeURIComponent(q.slice(0,160))+'&rows=6&select=DOI,title,published,container-title,URL',{signal:controller.signal});if(!res.ok)throw Error('HTTP '+res.status);
   const data=await res.json();if(seq!==searchRequest)return;
   searchRows=(data.message?.items||[]).map(s=>cleanSource({name:s.title?.[0]||s.DOI,url:s.URL||('https://doi.org/'+s.DOI),note:'Crossref 서지 메타데이터에서 검색된 후보. 원문 읽기 및 적용 가능성 검토 필요.',period:s.published?.['date-parts']?.[0]?.join('-')||'',scope:s['container-title']?.[0]||'',kind:'candidate',checked:new Date().toISOString().slice(0,10)}));
   el.innerHTML=searchRows.length?searchRows.map((s,i)=>`<div class="bi-source"><h4>${esc(s.name)}</h4><p>${esc(s.period+' '+s.scope)}</p><div class="bi-actions"><a class="bi-link" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">원문</a>${btn('후보 저장','save-search',`data-index="${i}"`)}</div></div>`).join(''):'검색 결과 없음';
  }catch{if(seq===searchRequest)el.innerHTML='<p>네트워크 또는 Crossref 응답 문제로 검색하지 못했습니다. 수동 출처 등록 또는 심층 리서치 질문을 활용하세요.</p>';}finally{clearTimeout(timeout);}
 }
 root.addEventListener('click',async ev=>{
  const b=ev.target.closest('button');if(!b||!root.contains(b))return;
  commitFields();
  if(b.dataset.goto&&view[b.dataset.goto]){tab=b.dataset.goto;render();root.scrollIntoView({block:'start',behavior:'smooth'});return;}
  const project=p(),a=b.dataset.action,i=Number(b.dataset.index);
  if(a==='new'||a==='rename'){const n=prompt('사업명',a==='new'?'새 사업':project.name);if(!n?.trim())return;if(a==='new'){list.push(make(n.trim().slice(0,100)));active=list.length-1;tab='research';}else project.name=n.trim().slice(0,100);save();render();}
  if(a==='recalc'){save();render();}
  if(a==='apply-market'){const m=marketFunnel(project.marketSizing);if(m){project.x=sanitize({...project.x,reach:m.year1});project.growth=cleanGrowth({...project.growth,market:m.accessible});tab='inputs';save();render();}}
  if(a==='export')download('ATLAS-'+project.name+'.json',JSON.stringify(project,null,2),'application/json');
  if(a==='import')root.querySelector('[data-import]')?.click();
  if(a==='report')download('ATLAS-'+project.name+'-의사결정.md',report(project),'text/markdown;charset=utf-8');
  if(a==='csv'){const f=forecast(project.x,project.growth);download('ATLAS-'+project.name+'-36개월.csv','\uFEFF'+[csvFields.join(','),...f.rows.map(r=>csvFields.map(k=>Math.round(r[k]*100)/100).join(','))].join('\n'),'text/csv;charset=utf-8');}
  if(a==='brief'){const value=researchBrief(project);try{await navigator.clipboard.writeText(value);b.textContent='복사 완료';}catch{download('ATLAS-research.txt',value,'text/plain;charset=utf-8');}}
  if(a==='template')download('ATLAS-source-template.json',JSON.stringify([cleanSource({name:'공식 보고서 제목',url:'https://example.com',kind:'context',note:'범위와 한계',checked:'YYYY-MM-DD'})],null,2),'application/json');
  if(a==='add-source'){const s=cleanSource(readFields('bi-source-',Object.keys(cleanSource())));if(!s.name||!s.url){alert('제목과 유효한 URL을 입력하세요.');return;}project.sources.push(s);save();render();}
  if(a==='source-import'){try{const raw=JSON.parse(get('bi-source-json'));if(!Array.isArray(raw)||raw.length>100)throw Error();const ss=raw.filter(s=>s&&typeof s==='object').map(cleanSource);if(!ss.length||ss.some(s=>!s.name||!s.url))throw Error();project.sources.push(...ss);save();render();}catch{alert('제목·HTTP(S) URL이 포함된 JSON 배열을 확인하세요.');}}
  if(a==='remove-source'&&Number.isInteger(i)){project.sources.splice(i,1);save();render();}
  if(a==='add-competitor'){const c=competitor(readFields('bi-comp-',Object.keys(competitor())));if(!c.name||!c.url){alert('제품명과 공식 URL을 입력하세요.');return;}project.competitors.push(c);save();render();}
  if(a==='remove-competitor'&&Number.isInteger(i)){project.competitors.splice(i,1);save();render();}
  if(a==='search')await search();
  if(a==='save-search'&&searchRows[i]){const s=searchRows[i];if(!project.sources.some(v=>v.url===s.url)){project.sources.push(s);save();}b.textContent='저장됨';b.disabled=true;}
  if(a==='preregister'){if(!String(project.plan.outcome).trim()||!String(project.plan.window).trim()){alert('주 평가항목과 기간/대상을 먼저 기재하세요.');return;}if(Object.values(project.evidence.a).some(v=>v!=='')||Object.values(project.evidence.b).some(v=>v!=='')||Object.values(project.evidence.c).some(v=>v!=='')){alert('이미 실측 데이터가 입력되어 있습니다. 사후등록은 검증으로 인정하지 않습니다. 새 프로젝트/새 실험을 시작하세요.');return;}project.plan={...project.plan,date:new Date().toISOString(),thresholds:{...project.thresholds},preregistered:true};save();render();}
  if(a==='experiment-template')download('ATLAS-experiment-template.csv',[experimentFields.join(','),...['A','B','C'].map(k=>[k,...Array(experimentFields.length-1).fill('')].join(','))].join('\n'),'text/csv;charset=utf-8');
  if(a==='experiment-import')root.querySelector('[data-experiment]')?.click();
 });
 root.addEventListener('input',ev=>{
  const el=ev.target,project=p();
  if(el.dataset.field&&el.dataset.group&&el.value!==''&&Number.isFinite(Number(el.value))){const k=el.dataset.group;project[k]=(k==='x'?sanitize:cleanGrowth)({...project[k],[el.dataset.field]:el.value});save();}
  if(el.dataset.sizing){project.marketSizing=cleanMarket({...project.marketSizing,[el.dataset.sizing]:el.value});save();}
  if(el.dataset.tier){const next=project.tiers.map(t=>({...t}));next[Number(el.dataset.tier)][el.dataset.tierField]=el.value;project.tiers=cleanTiers(next);save();}
  if(el.dataset.meta){project[el.dataset.meta]=el.value;save();}
  if(el.dataset.arm){project.evidence[el.dataset.arm][el.dataset.measure]=el.value;updateGates();save();}
  if(el.dataset.evidence){project.evidence[el.dataset.evidence]=el.type==='checkbox'?el.checked:el.value;updateGates();save();}
  if(el.dataset.plan){project.plan[el.dataset.plan]=el.value;if(['outcome','window'].includes(el.dataset.plan))project.plan.preregistered=false;updateGates();save();}
  if(el.dataset.ready){project.readiness[el.dataset.ready]=el.checked?'confirmed':'unknown';save();}
 });
 root.addEventListener('change',async ev=>{
  const el=ev.target,project=p();
  if(el.dataset.field&&el.dataset.group){const k=el.dataset.group;project[k]=(k==='x'?sanitize:cleanGrowth)({...project[k],[el.dataset.field]:el.value});el.value=project[k][el.dataset.field];save();}
  if(el.dataset.threshold){project.thresholds=cleanThresholds({...project.thresholds,[el.dataset.threshold]:el.value});el.value=project.thresholds[el.dataset.threshold];project.plan.preregistered=false;updateGates();save();}
  if(el.hasAttribute('data-project')){active=Number(el.value);tab='result';save();render();}
  if(el.hasAttribute('data-import')&&el.files?.[0]){try{const file=el.files[0];if(file.size>2e6)throw Error();const data=JSON.parse(await file.text());if(!data?.x||typeof data.x!=='object')throw Error();list.push(normalizeProject(data));active=list.length-1;tab='result';save();render();}catch{alert('올바른 ATLAS 프로젝트 JSON이 아닙니다.');}}
  if(el.hasAttribute('data-experiment')&&el.files?.[0]){try{const file=el.files[0];if(file.size>100000)throw Error('집계 CSV만 지원합니다.');const data=parseExperiment(await file.text());Object.assign(project.evidence,data);save();render();}catch(err){alert(err.message||'CSV 양식을 확인하세요.');}}
 });
 save();render();
}
