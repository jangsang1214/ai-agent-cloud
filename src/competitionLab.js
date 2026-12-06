import './competitionLab.css';

const STORAGE_KEY = 'atlas.db2027.researchLab.v1';

const defaultState = {
  project: 'AgentSure',
  overview: {
    problem: 92,
    evidence: 84,
    novelty: 96,
    riskModel: 73,
    insurance: 67,
    feasibility: 82
  },
  amrs: {
    permissionScope: 58,
    transactionSize: 45,
    merchantRisk: 35,
    agentReliability: 78,
    humanConfirmation: 40,
    reversibility: 72,
    behaviorAnomaly: 28
  },
  simulation: {
    transactions: 100000,
    incidentRatePct: 1.2,
    avgSeverity: 85000
  },
  insurance: {
    frequencyPct: 1.2,
    severity: 85000,
    riskLoadPct: 25,
    expensePct: 18,
    coverage: 1000000,
    deductible: 30000
  },
  judge: {
    problem: 92,
    novelty: 96,
    financial: 78,
    empirical: 73,
    insurance: 67,
    feasibility: 82,
    differentiation: 94
  },
  redTeam: [
    { id: 'chargeback', title: '기존 카드 Chargeback이면 충분한 것 아닌가?', severity: 'CRITICAL', defense: 54, missing: 'Agent-initiated authorized transaction의 책임 구조와 기존 chargeback 적용 범위 비교' },
    { id: 'platform', title: 'AI 플랫폼이 책임지면 보험이 필요 없는 것 아닌가?', severity: 'HIGH', defense: 61, missing: '플랫폼 약관·면책 구조와 잔존 위험의 독립성 근거' },
    { id: 'frequency', title: '사고율이 너무 낮아 보험시장이 형성되지 않는 것 아닌가?', severity: 'HIGH', defense: 48, missing: 'Proxy data 기반 frequency 추정과 최소 경제성 임계치' },
    { id: 'moral', title: '사용자의 도덕적 해이가 커지지 않는가?', severity: 'MEDIUM', defense: 72, missing: '자기부담금·권한로그·고의행위 면책 구조 정교화' }
  ]
};

const evidenceClaims = [
  { claim: 'AI Agent 결제는 인증·책임·사기 리스크를 새롭게 만든다.', source: 'IMF / Fed / BIS', score: 91, status: 'VERIFIED' },
  { claim: 'Visa·Mastercard는 Agentic Commerce 결제 인프라를 실제 상용화하고 있다.', source: 'Visa / Mastercard', score: 93, status: 'VERIFIED' },
  { claim: '기존 chargeback만으로 mandate violation을 완전히 해결하기 어렵다.', source: 'Needs legal/payment mapping', score: 58, status: 'NEEDS EVIDENCE' },
  { claim: 'Agent 행동 로그와 위임 범위를 이용해 위험점수화할 수 있다.', source: 'Model hypothesis', score: 64, status: 'MODEL TEST' }
];

const projects = [
  { name: 'AgentSure', problem: 92, novelty: 96, finance: 88, data: 72, feasibility: 82, overlap: 96 },
  { name: 'Deepfake Cover', problem: 88, novelty: 84, finance: 91, data: 90, feasibility: 88, overlap: 78 },
  { name: 'Climate Parametric', problem: 91, novelty: 61, finance: 95, data: 94, feasibility: 91, overlap: 35 },
  { name: 'Silver Finance', problem: 90, novelty: 58, finance: 96, data: 96, feasibility: 92, overlap: 30 }
];

const weights = {
  permissionScope: 0.18,
  transactionSize: 0.16,
  merchantRisk: 0.14,
  agentReliability: 0.16,
  humanConfirmation: 0.14,
  reversibility: 0.10,
  behaviorAnomaly: 0.12
};

const labels = {
  permissionScope: '권한 범위 초과 위험',
  transactionSize: '거래금액 위험',
  merchantRisk: '가맹점 위험',
  agentReliability: 'Agent 신뢰도',
  humanConfirmation: '사람 추가확인',
  reversibility: '거래 취소 가능성',
  behaviorAnomaly: '행동 이상도'
};

function clone(v){ return JSON.parse(JSON.stringify(v)); }

function loadState(){
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    return saved ? Object.assign(clone(defaultState), saved) : clone(defaultState);
  } catch {
    return clone(defaultState);
  }
}

function saveState(state){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function n(v, digits=0){
  return Number(v).toLocaleString('ko-KR', { maximumFractionDigits: digits });
}

function pct(v){ return Math.round(v) + '/100'; }

function band(score){
  if(score >= 85) return ['강함','good'];
  if(score >= 70) return ['검증 중','mid'];
  if(score >= 55) return ['취약','warn'];
  return ['위험','bad'];
}

function amrsScore(state){
  const a = state.amrs;
  return Math.round(
    a.permissionScope * weights.permissionScope +
    a.transactionSize * weights.transactionSize +
    a.merchantRisk * weights.merchantRisk +
    (100 - a.agentReliability) * weights.agentReliability +
    (100 - a.humanConfirmation) * weights.humanConfirmation +
    (100 - a.reversibility) * weights.reversibility +
    a.behaviorAnomaly * weights.behaviorAnomaly
  );
}

function amrsAction(score){
  if(score < 30) return ['AUTO APPROVE','자동 승인','good'];
  if(score < 60) return ['MONITOR','위험 모니터링','mid'];
  if(score < 80) return ['STEP-UP AUTH','사용자 추가 인증','warn'];
  return ['BLOCK','거래 차단','bad'];
}

function simulationRows(state){
  const tx = Math.max(1, Number(state.simulation.transactions));
  const rate = Math.max(0, Number(state.simulation.incidentRatePct)) / 100;
  const severity = Math.max(0, Number(state.simulation.avgSeverity));
  const scenarios = [
    ['통제 없음',0],
    ['단순 결제한도',0.16],
    ['AMRS',0.42],
    ['AMRS + Human Verification',0.58],
    ['AMRS + AgentSure',0.72]
  ];
  return scenarios.map(([name,reduction])=>{
    const incidents = tx * rate * (1 - reduction * 0.55);
    const expected = incidents * severity * (1 - reduction * 0.35);
    return {
      name,
      reduction: Math.round(reduction*100),
      incidents: Math.round(incidents),
      expected,
      var99: expected * 1.82,
      cvar99: expected * 2.26
    };
  });
}

function insuranceMetrics(state){
  const i = state.insurance;
  const freq = Math.max(0, Number(i.frequencyPct))/100;
  const sev = Math.max(0, Number(i.severity));
  const expected = freq * sev;
  const premium = expected * (1 + Number(i.riskLoadPct)/100 + Number(i.expensePct)/100);
  const lossRatio = premium > 0 ? expected / premium * 100 : 0;
  const score = amrsScore(state);
  const tier = score < 30 ? 'A' : score < 50 ? 'B' : score < 70 ? 'C' : score < 85 ? 'D' : 'E';
  return { expected, premium, lossRatio, tier };
}

function judgeScore(state){
  const j = state.judge;
  const w = {problem:.15,novelty:.15,financial:.20,empirical:.20,insurance:.15,feasibility:.10,differentiation:.05};
  return Object.keys(w).reduce((sum,k)=>sum + Number(j[k])*w[k],0);
}

function projectOverall(p){
  return Math.round(p.problem*.20+p.novelty*.20+p.finance*.20+p.data*.18+p.feasibility*.12+p.overlap*.10);
}

function scoreCard(title, score){
  const b=band(score);
  return '<div class="comp-score-card"><span>'+title+'</span><strong>'+score+'</strong><div class="comp-meter"><i style="width:'+score+'%"></i></div><small class="'+b[1]+'">'+b[0]+'</small></div>';
}

function renderOverview(root,state){
  const o=state.overview;
  const overall=Math.round((o.problem+o.evidence+o.novelty+o.riskModel+o.insurance+o.feasibility)/6);
  root.innerHTML =
    '<div class="comp-hero">'+
      '<div><p class="eyebrow">DB 금융·보험 공모전 2027</p><h2>AgentSure Validation Room</h2>'+
      '<p>AI Agent 위임결제의 책임 공백을 위험점수·예방·동적 보험으로 검증합니다.</p></div>'+
      '<div class="comp-overall"><span>VALIDATION SCORE</span><strong>'+overall+'</strong><small>현재 가설 기준 · 실증 전</small></div>'+
    '</div>'+
    '<div class="comp-score-grid">'+
      scoreCard('Problem',o.problem)+scoreCard('Evidence',o.evidence)+scoreCard('Novelty',o.novelty)+
      scoreCard('Risk Model',o.riskModel)+scoreCard('Insurance',o.insurance)+scoreCard('Feasibility',o.feasibility)+
    '</div>'+
    '<div class="comp-two-col">'+
      '<section class="comp-box"><div class="comp-box-head"><div><p class="eyebrow">핵심 가설</p><h3>보험으로 이전 가능한 독립 위험인가?</h3></div><span class="comp-badge warn">OPEN</span></div>'+
      '<p class="comp-big-question">“AI Agent 결제 사고가 충분히 크고, 측정 가능하며, 기존 카드 chargeback·보안 시스템으로 해결되지 않는가?”</p>'+
      '<div class="comp-flow"><span>Detection</span><b>→</b><span>Prevention</span><b>→</b><span>Pricing</span><b>→</b><span>Insurance</span></div></section>'+
      '<section class="comp-box"><div class="comp-box-head"><div><p class="eyebrow">Critical Issues</p><h3>지금 가장 약한 논리</h3></div></div>'+
      '<ol class="comp-issues"><li><strong>실제 Agent 사고 데이터 부족</strong><span>Proxy data + Monte Carlo로 frequency 추정 필요</span></li>'+
      '<li><strong>보험책임 범위 정의 부족</strong><span>authorized transaction과 mandate violation 경계 정리</span></li>'+
      '<li><strong>국내 규제 검토 필요</strong><span>전자금융거래·개인정보·보험상품 규제 매핑</span></li></ol></section>'+
    '</div>';
}

function renderEvidence(root){
  root.innerHTML =
    '<div class="comp-section-head"><div><p class="eyebrow">Evidence Agent</p><h2>주장을 근거에 묶기</h2><p>출처가 없는 문장은 PPT에 못 들어간다는 원칙으로 관리합니다.</p></div></div>'+
    '<div class="comp-table-wrap"><table class="comp-table"><thead><tr><th>Claim</th><th>Source</th><th>Evidence</th><th>Status</th></tr></thead><tbody>'+
    evidenceClaims.map(c=>{
      const cls=c.score>=80?'good':c.score>=65?'mid':'warn';
      return '<tr><td><strong>'+c.claim+'</strong></td><td>'+c.source+'</td><td><span class="comp-score-pill '+cls+'">'+c.score+'</span></td><td>'+c.status+'</td></tr>';
    }).join('')+
    '</tbody></table></div>'+
    '<div class="comp-note">다음 연결 포인트 · IMF/BIS/Fed/Visa/Mastercard 원문, 국내 전자금융거래법·약관, chargeback 규정, 카드 fraud proxy data.</div>';
}

function renderRisk(root,state){
  const score=amrsScore(state), action=amrsAction(score);
  root.innerHTML =
    '<div class="comp-section-head"><div><p class="eyebrow">Risk Agent</p><h2>Agent Mandate Risk Score</h2><p>각 거래가 사용자가 위임한 범위를 벗어날 위험을 0~100으로 계산합니다.</p></div>'+
    '<div class="comp-risk-result '+action[2]+'"><span>AMRS</span><strong>'+score+'</strong><small>'+action[0]+' · '+action[1]+'</small></div></div>'+
    '<div class="comp-slider-grid">'+
    Object.keys(labels).map(k=>{
      const val=state.amrs[k];
      const help=(k==='agentReliability'||k==='humanConfirmation'||k==='reversibility')?'높을수록 위험 감소':'높을수록 위험 증가';
      return '<label class="comp-slider"><span><strong>'+labels[k]+'</strong><em>'+val+'</em></span>'+
        '<input type="range" min="0" max="100" value="'+val+'" data-amrs="'+k+'"><small>'+help+' · 가중치 '+Math.round(weights[k]*100)+'%</small></label>';
    }).join('')+
    '</div>'+
    '<div class="comp-note">MVP 공식 · Permission 18% + Transaction 16% + Merchant 14% + Agent Reliability 16% + Human Confirmation 14% + Reversibility 10% + Anomaly 12%. 실제 데이터 확보 후 재학습 대상.</div>';

  root.querySelectorAll('[data-amrs]').forEach(input=>{
    input.addEventListener('input',()=>{
      state.amrs[input.dataset.amrs]=Number(input.value);
      saveState(state);
      renderRisk(root,state);
    });
  });
}

function renderSimulation(root,state){
  const s=state.simulation;
  const rows=simulationRows(state);
  root.innerHTML =
    '<div class="comp-section-head"><div><p class="eyebrow">Simulation Agent</p><h2>5개 통제 시나리오 비교</h2><p><strong>DEMO / SIMULATION</strong> · 아직 실제 사고율이 아니라 가정값입니다.</p></div></div>'+
    '<div class="comp-input-grid">'+
      '<label>거래 건수<input type="number" min="1000" step="1000" value="'+s.transactions+'" data-sim="transactions"></label>'+
      '<label>기초 사고율 (%)<input type="number" min="0" step="0.1" value="'+s.incidentRatePct+'" data-sim="incidentRatePct"></label>'+
      '<label>평균 사고금액 (원)<input type="number" min="0" step="1000" value="'+s.avgSeverity+'" data-sim="avgSeverity"></label>'+
    '</div>'+
    '<div class="comp-table-wrap"><table class="comp-table"><thead><tr><th>Scenario</th><th>사고 건수</th><th>Expected Loss</th><th>VaR 99%</th><th>CVaR 99%</th><th>감소</th></tr></thead><tbody>'+
    rows.map(r=>'<tr><td><strong>'+r.name+'</strong></td><td>'+n(r.incidents)+'</td><td>₩'+n(r.expected)+'</td><td>₩'+n(r.var99)+'</td><td>₩'+n(r.cvar99)+'</td><td>'+r.reduction+'%</td></tr>').join('')+
    '</tbody></table></div>'+
    '<div class="comp-note">현재 감소율은 구조 검증용 가정치입니다. 실제 제출본에서는 proxy dataset과 민감도 분석으로 대체해야 합니다.</div>';
  root.querySelectorAll('[data-sim]').forEach(input=>input.addEventListener('input',()=>{
    state.simulation[input.dataset.sim]=Number(input.value);
    saveState(state); renderSimulation(root,state);
  }));
}

function renderInsurance(root,state){
  const i=state.insurance, m=insuranceMetrics(state);
  root.innerHTML =
    '<div class="comp-section-head"><div><p class="eyebrow">Insurance Agent</p><h2>보험료·손해율 구조</h2><p>Frequency × Severity를 시작점으로 위험부가·사업비를 반영합니다.</p></div>'+
    '<div class="comp-risk-result"><span>Risk Tier</span><strong>'+m.tier+'</strong><small>AMRS '+amrsScore(state)+'</small></div></div>'+
    '<div class="comp-input-grid">'+
      '<label>사고빈도 (%)<input type="number" min="0" step="0.1" value="'+i.frequencyPct+'" data-ins="frequencyPct"></label>'+
      '<label>평균 손해액 (원)<input type="number" min="0" step="1000" value="'+i.severity+'" data-ins="severity"></label>'+
      '<label>Risk Load (%)<input type="number" min="0" step="1" value="'+i.riskLoadPct+'" data-ins="riskLoadPct"></label>'+
      '<label>사업비 (%)<input type="number" min="0" step="1" value="'+i.expensePct+'" data-ins="expensePct"></label>'+
      '<label>보상한도 (원)<input type="number" min="0" step="10000" value="'+i.coverage+'" data-ins="coverage"></label>'+
      '<label>자기부담금 (원)<input type="number" min="0" step="1000" value="'+i.deductible+'" data-ins="deductible"></label>'+
    '</div>'+
    '<div class="comp-metric-grid">'+
      '<div><span>Expected Loss / exposure</span><strong>₩'+n(m.expected)+'</strong></div>'+
      '<div><span>Indicative Premium</span><strong>₩'+n(m.premium)+'</strong></div>'+
      '<div><span>Expected Loss Ratio</span><strong>'+n(m.lossRatio,1)+'%</strong></div>'+
      '<div><span>Coverage / Deductible</span><strong>₩'+n(i.coverage)+' / ₩'+n(i.deductible)+'</strong></div>'+
    '</div>'+
    '<div class="comp-note">보험료는 연구용 indicative value입니다. 실제 요율은 credibility, exposure unit, expense structure, capital load, adverse selection을 추가해야 합니다.</div>';
  root.querySelectorAll('[data-ins]').forEach(input=>input.addEventListener('input',()=>{
    state.insurance[input.dataset.ins]=Number(input.value);
    saveState(state); renderInsurance(root,state);
  }));
}

function renderRedTeam(root,state){
  root.innerHTML =
    '<div class="comp-section-head"><div><p class="eyebrow">Red Team Agent</p><h2>아이디어를 일부러 죽이기</h2><p>Defense Score 80 미만의 핵심 반론은 제출 전 해결 대상입니다.</p></div></div>'+
    '<div class="comp-red-list">'+state.redTeam.map((r,idx)=>{
      const cls=r.defense>=80?'good':r.defense>=65?'mid':r.defense>=50?'warn':'bad';
      const status=r.defense>=80?'READY':'NOT READY';
      return '<article class="comp-red-card"><div class="comp-box-head"><div><span class="comp-severity '+r.severity.toLowerCase()+'">'+r.severity+'</span><h3>'+r.title+'</h3></div><span class="comp-badge '+cls+'">'+status+'</span></div>'+
      '<label class="comp-slider"><span><strong>Defense Score</strong><em>'+r.defense+'</em></span><input type="range" min="0" max="100" value="'+r.defense+'" data-red="'+idx+'"></label>'+
      '<p><strong>Missing Evidence</strong><br>'+r.missing+'</p></article>';
    }).join('')+'</div>';
  root.querySelectorAll('[data-red]').forEach(input=>input.addEventListener('input',()=>{
    state.redTeam[Number(input.dataset.red)].defense=Number(input.value);
    saveState(state); renderRedTeam(root,state);
  }));
}

function renderJudge(root,state){
  const j=state.judge, score=judgeScore(state);
  const weakest=Object.entries(j).sort((a,b)=>a[1]-b[1])[0];
  const names={problem:'문제 중요성',novelty:'참신성',financial:'금융적 타당성',empirical:'실증 수준',insurance:'보험상품 타당성',feasibility:'실현가능성',differentiation:'차별성'};
  const tier=score>=90?'대상 경쟁력':score>=84?'최우수상 경쟁권':score>=76?'입상 경쟁권':'보강 필요';
  root.innerHTML =
    '<div class="comp-section-head"><div><p class="eyebrow">Judge Agent</p><h2>DB 공모전 심사 시뮬레이션</h2><p>역대 상위권 패턴을 반영한 내부 평가 프레임입니다. 공식 심사기준을 대체하지 않습니다.</p></div>'+
    '<div class="comp-judge-score"><span>OVERALL</span><strong>'+n(score,1)+'</strong><small>'+tier+'</small></div></div>'+
    '<div class="comp-slider-grid">'+
    Object.keys(j).map(k=>'<label class="comp-slider"><span><strong>'+names[k]+'</strong><em>'+j[k]+'</em></span><input type="range" min="0" max="100" value="'+j[k]+'" data-judge="'+k+'"></label>').join('')+
    '</div>'+
    '<div class="comp-callout"><span>현재 최약점</span><strong>'+names[weakest[0]]+' · '+weakest[1]+'/100</strong><p>다음 리서치 사이클은 이 항목을 가장 먼저 올리는 것이 효율적입니다.</p></div>';
  root.querySelectorAll('[data-judge]').forEach(input=>input.addEventListener('input',()=>{
    state.judge[input.dataset.judge]=Number(input.value);
    saveState(state); renderJudge(root,state);
  }));
}

function renderCompare(root){
  const sorted=[...projects].map(p=>Object.assign({},p,{overall:projectOverall(p)})).sort((a,b)=>b.overall-a.overall);
  root.innerHTML =
    '<div class="comp-section-head"><div><p class="eyebrow">Project Comparison</p><h2>아이디어에 애착 갖지 않기</h2><p>AgentSure가 검증에서 밀리면 더 강한 후보로 교체합니다.</p></div></div>'+
    '<div class="comp-table-wrap"><table class="comp-table"><thead><tr><th>Project</th><th>Problem</th><th>Novelty</th><th>Finance</th><th>Data</th><th>Feasibility</th><th>낮은 중복도</th><th>Overall</th></tr></thead><tbody>'+
    sorted.map((p,i)=>'<tr class="'+(i===0?'is-leading':'')+'"><td><strong>'+p.name+'</strong></td><td>'+p.problem+'</td><td>'+p.novelty+'</td><td>'+p.finance+'</td><td>'+p.data+'</td><td>'+p.feasibility+'</td><td>'+p.overlap+'</td><td><strong>'+p.overall+'</strong></td></tr>').join('')+
    '</tbody></table></div>'+
    '<div class="comp-note">중복도 점수는 높을수록 역대 수상작과의 주제 중복이 낮다는 내부 평가입니다.</div>';
}

export function mountCompetitionLab(root){
  if(!root) return;
  const state=loadState();
  root.classList.add('competition-lab');
  root.innerHTML =
    '<div class="comp-shell">'+
      '<header class="comp-header"><div><p class="eyebrow">ATLAS · RESEARCH & VALIDATION INTELLIGENCE</p><h2>DB Competition Lab</h2><p>Project · DB 2027 / AgentSure</p></div>'+
      '<div class="comp-header-actions"><span class="comp-badge mid">VALIDATION IN PROGRESS</span><button class="ghost-btn" data-comp-reset type="button">연구값 초기화</button></div></header>'+
      '<nav class="comp-tabs" aria-label="Competition Lab">'+
        '<button class="active" data-comp-tab="overview">Overview</button>'+
        '<button data-comp-tab="evidence">Evidence</button>'+
        '<button data-comp-tab="risk">AMRS</button>'+
        '<button data-comp-tab="simulation">Simulation</button>'+
        '<button data-comp-tab="insurance">Insurance</button>'+
        '<button data-comp-tab="redteam">Red Team</button>'+
        '<button data-comp-tab="judge">Judge</button>'+
        '<button data-comp-tab="compare">Compare</button>'+
      '</nav>'+
      '<div class="comp-content" data-comp-content></div>'+
    '</div>';

  const content=root.querySelector('[data-comp-content]');
  const renderers={
    overview:()=>renderOverview(content,state),
    evidence:()=>renderEvidence(content),
    risk:()=>renderRisk(content,state),
    simulation:()=>renderSimulation(content,state),
    insurance:()=>renderInsurance(content,state),
    redteam:()=>renderRedTeam(content,state),
    judge:()=>renderJudge(content,state),
    compare:()=>renderCompare(content)
  };

  function select(tab){
    root.querySelectorAll('[data-comp-tab]').forEach(b=>b.classList.toggle('active',b.dataset.compTab===tab));
    renderers[tab]();
  }

  root.querySelectorAll('[data-comp-tab]').forEach(btn=>btn.addEventListener('click',()=>select(btn.dataset.compTab)));
  root.querySelector('[data-comp-reset]').addEventListener('click',()=>{
    localStorage.removeItem(STORAGE_KEY);
    Object.assign(state,clone(defaultState));
    select('overview');
  });
  select('overview');
}
