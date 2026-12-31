import './competitionLab.css';

const STORAGE_KEY = 'atlas.db2027.researchLab.v1';

const defaultState = {
  project: 'AgentSure',
  overview: {
    problem: 92,
    evidence: 90,
    novelty: 68,
    riskModel: 66,
    insurance: 55,
    feasibility: 70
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
    novelty: 68,
    financial: 70,
    empirical: 52,
    insurance: 55,
    feasibility: 72,
    differentiation: 68
  },
  redTeam: [
    { id: 'chargeback', title: '기존 Chargeback이면 충분한 것 아닌가?', severity: 'CRITICAL', defense: 78, missing: '레거시 chargeback의 공백은 확인했지만 최신 Agentic Disputes까지 포함한 잔여손실을 더 입증해야 함' },
    { id: 'agenticControls', title: 'Visa·Mastercard가 Mandate를 직접 검증하면 보험이 남는가?', severity: 'CRITICAL', defense: 58, missing: '의도불일치 자체는 남지만 post-control 실제 손실 빈도·심도는 아직 없음' },
    { id: 'competitor', title: 'Harbor·Crossmint가 이미 AI의 잘못된 구매를 보험화했는데 차별점이 있는가?', severity: 'CRITICAL', defense: 30, missing: '범용 Agent 보험이 아닌 한국 B2B 권한기반 보증·동적요율·K-Agent 연계로 연구 차별화 필요' },
    { id: 'platform', title: 'AI 플랫폼이 배상하면 별도 보험이 필요 없는 것 아닌가?', severity: 'HIGH', defense: 61, missing: 'AI Agent Provider의 계약상 책임·면책·구상 구조와 보험 피보험이익 정의' },
    { id: 'frequency', title: '잔여사고율이 너무 낮아 보험시장이 형성되지 않는 것 아닌가?', severity: 'HIGH', defense: 48, missing: 'Agentic control 적용 후 residual frequency·severity proxy와 최소 경제성 임계치' },
    { id: 'moral', title: '사용자의 도덕적 해이가 커지지 않는가?', severity: 'MEDIUM', defense: 72, missing: '자기부담금·권한로그·고의행위 면책 구조 정교화' }
  ]
};

const evidenceClaims = [
  { claim: '한국 K-Agent는 에이전트 신원, 이용자 위임권한, 거래조건 검증, 거래이력 관리를 핵심 규격으로 개발·검증 중이다.', source: '금융위원회 / 금융결제원 2026-12', score: 96, status: 'G1 근거' },
  { claim: 'K-Agent 실증은 단계별 승인과 에이전트 행동·판단 근거 기록을 통해 사후 책임성을 확보하는 방향이다.', source: '금융위 AX 추진방안 / BKL', score: 93, status: 'G1 근거' },
  { claim: 'EComAgentBench는 662 tasks·6,645 rubric으로 hidden intent failure를 requirement 수준에서 측정할 수 있다.', source: 'EMNLP 2026 / EComAgentBench', score: 96, status: 'G2 데이터' },
  { claim: 'ACB는 20개 agentic payment risk class와 3,000-session held-out test를 제공하며 일부 post-control 위험은 측정 가능하다.', source: 'Agentic Commerce Bench 2026', score: 96, status: 'G2 데이터' },
  { claim: 'ACB에서는 10% review budget에서 pooled recall 0.44였고 8/20 class는 clean flag rate와 구별되지 않았다.', source: 'Agentic Commerce Bench 2026', score: 95, status: '측정 한계 확인' },
  { claim: '단순 거래금액 summary만으로는 ACB 위험 class를 분리하지 못해 exposure-only 기준만으로는 부족하다.', source: 'ACB benchmark validity audit', score: 94, status: 'G4-A 근거' },
  { claim: 'EU PSD2는 PISP에 전문배상책임보험 또는 비교가능 보증을 요구하고 EBA는 최소금액을 위험프로필+활동유형+활동규모로 계산한다.', source: 'EBA/GL/2017/08 / PSD2', score: 99, status: 'G3 PASS' },
  { claim: '한국은 AI 결제를 포괄할 지급지시업 신설과 2027년 샌드박스를 추진 중이어서 PISP 규제선례와 비교연구가 가능하다.', source: '금융위원회 2026-12', score: 96, status: '국내 적용성' },
  { claim: 'MANDATE는 이미 dynamic limit·agent trust·drift monitor·liability matrix를 제시했다.', source: 'SSRN 2026 MANDATE', score: 97, status: '창의성 반박' },
  { claim: 'Harbor와 Redberry는 개별 AI agent risk를 측정해 보험 appetite·limit·retention·price에 연결하는 방향을 공개했다.', source: 'Harbor / Redberry 2026', score: 97, status: '창의성 반박' },
  { claim: 'SUERF는 AI operator가 처리하는 spending 규모에 맞춰 보험 또는 보증을 보유해야 한다고 제안했다.', source: 'SUERF 2026 Know Your Agent', score: 98, status: '창의성 반박' },
  { claim: 'ACB 5-fold에서 exposure-only 대비 execution telemetry가 adverse-session 분류력을 크게 높였지만 static agent 설정은 거의 개선하지 못했다.', source: 'ATLAS empirical test / ACB v2', score: 88, status: 'G4 PARTIAL PASS' },
  { claim: '미관측 risk-family 일반화는 structural/evasive에서 강했지만 fraud/agent-semantic 계열에서는 개선이 작았다.', source: 'ATLAS leave-one-family-out / ACB v2', score: 86, status: 'UNCERTAINTY LOAD REQUIRED' },
  { claim: '따라서 연구기여는 dynamic cover 자체가 아니라 공개·재현가능한 K-Agent execution telemetry 기반 residual-risk 보정항의 증분설명력 검증이어야 한다.', source: 'Red-team synthesis', score: 82, status: 'CORE SURVIVES' }
];

const hypothesisResults = [
  { id:'G1', title:'K-Agent 로그만으로 위험을 관측할 수 있는가?', verdict:'PARTIAL PASS', tone:'mid', note:'공식 계획상 신원·위임권한·거래조건·거래이력·판단근거를 기록. 최종 공개 스키마는 아직 없음' },
  { id:'G2', title:'통제 후 잔여위험을 정량 구분할 수 있는가?', verdict:'PARTIAL PASS', tone:'mid', note:'ACB는 20개 위험유형 중 12개에서 chance 초과 신호를 확인했지만 8개는 여전히 탐지 곤란' },
  { id:'G3', title:'필요 financial cover를 산정할 금융논리가 있는가?', verdict:'PASS', tone:'good', note:'EU PSD2/EBA가 지급지시업에 위험프로필·활동유형·거래규모 기반 PII/보증 최소금액 산식을 이미 사용' },
  { id:'G4', title:'AI-specific 위험항이 exposure-only 기준보다 추가가치가 있는가?', verdict:'PARTIAL PASS', tone:'mid', note:'ACB 5-fold에서 exposure B0 AUROC 0.537 → 실행 telemetry B1 0.666. 정적 agent 설정만 추가한 모델은 0.541로 거의 개선 없음' }
];

const validationDimensions = [
  { title:'K-Agent 관측가능성', verdict:'PARTIAL PASS', note:'신원·권한·조건·이력·판단기록이 정책상 핵심이나 세부 필드규격은 아직 개발·검증 중' },
  { title:'잔여위험 존재', verdict:'PASS', note:'정상 identity/mandate 이후에도 intent mismatch·retry·overcharge·partial execution 등 잔여위험이 확인됨' },
  { title:'정량 데이터', verdict:'PASS / PROXY', note:'EComAgentBench 662 tasks·6,645 rubrics, ACB 3,000 test sessions·20 classes 활용 가능. 실제 보험청구 데이터는 아님' },
  { title:'단순 금액기준의 한계', verdict:'PASS', note:'ACB validity audit에서 amount summaries 같은 nuisance feature만으로 위험 class를 분리하지 못함' },
  { title:'AI-specific 신호의 추가가치', verdict:'PARTIAL PASS', note:'자체 5-fold 검증: B0 AUROC/AUPRC 0.537/0.302, static-agent Bpre 0.541/0.302, execution-telemetry B1 0.666/0.520. 실행 로그가 핵심' },
  { title:'미관측 위험군 일반화', verdict:'MIXED', note:'leave-one-family-out에서 S/E는 AUROC +0.153/+0.145, F/A는 +0.047/+0.034. 경제적 사기·의미오류는 별도 uncertainty load 필요' },
  { title:'보증한도 규제선례', verdict:'PASS', note:'EBA PISP/AISP PII·comparable guarantee 산식은 risk profile + activity type + activity size를 사용' },
  { title:'원안/1차피벗 창의성', verdict:'FAIL', note:'MANDATE·Harbor·Redberry·SUERF가 dynamic limit·risk score·financial cover의 핵심 구성요소를 이미 제시' },
  { title:'최종 연구갭', verdict:'NARROW BUT VIABLE', note:'K-Agent 맥락에서 공개 benchmark로 residual-risk factor를 보정하고 EBA-style exposure baseline 대비 financial-cover 산식의 증분가치를 검증하는 연구로 한정' }
];

const strategicVerdict = {
  status:'GO — CORE SURVIVES FIRST EMPIRICAL TEST',
  title:'“실행 telemetry 기반 K-Agent Residual Risk → 주기적 Minimum Financial Cover”를 검증한다.',
  body:'첫 5-fold 검증에서 exposure-only보다 실행 telemetry가 유의미한 증분정보를 보였지만, 정적 agent 설정만으로는 거의 개선되지 않았다. 따라서 보증한도는 거래마다 AI 스펙만 보고 바꾸는 구조가 아니라, 누적 실행·retry·가격편차·회수난이도 등의 관측 로그로 operator의 다음 기간 financial cover를 재산정하는 구조로 좁힌다. 실제 claim data가 없으므로 현재 결과는 residual-risk proxy 검증이다.'
};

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
    ['Mandate 기반 통제',0.42],
    ['Mandate + Human Verification',0.58]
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
  const deductible = Math.max(0, Number(i.deductible));
  const coverage = Math.max(0, Number(i.coverage));
  const expectedGross = freq * sev;
  const coveredPerClaim = Math.min(Math.max(sev - deductible, 0), coverage);
  const expectedPayout = freq * coveredPerClaim;
  const premium = expectedPayout * (1 + Number(i.riskLoadPct)/100 + Number(i.expensePct)/100);
  const expectedRetained = Math.max(0, expectedGross - expectedPayout);
  const expectedTotalCost = expectedRetained + premium;
  const loadingCost = Math.max(0, expectedTotalCost - expectedGross);
  const lossRatio = premium > 0 ? expectedPayout / premium * 100 : 0;
  const score = amrsScore(state);
  const tier = score < 30 ? 'A' : score < 50 ? 'B' : score < 70 ? 'C' : score < 85 ? 'D' : 'E';
  return { expectedGross, expectedPayout, premium, expectedRetained, expectedTotalCost, loadingCost, lossRatio, tier };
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
    '<div class="comp-note"><strong>H2 판정 · 조건부 통과</strong><br>레거시 chargeback·비인가거래 보호만으로는 위임범위 초과를 항상 해결하지 못한다는 근거는 강함. 그러나 Visa VIC·Mastercard Agent Pay가 의도·권한·한도를 직접 검증하므로, 이 최신 통제 이후에도 남는 residual risk가 경제적으로 중요한지는 아직 미검증. Evidence 점수는 출처 강도이지 가설의 참일 확률이 아님.</div>';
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
      '<div><span>Gross Expected Loss</span><strong>₩'+n(m.expectedGross)+'</strong></div>'+
      '<div><span>Expected Insurance Payout</span><strong>₩'+n(m.expectedPayout)+'</strong></div>'+
      '<div><span>Indicative Premium</span><strong>₩'+n(m.premium)+'</strong></div>'+
      '<div><span>Risk-transfer Loading Cost</span><strong>₩'+n(m.loadingCost)+'</strong></div>'+
    '</div>'+
    '<div class="comp-note"><strong>H4 교정:</strong> 보험은 총 사고손실을 줄이지 않습니다. 예방통제 이후의 손실 중 일부를 보험자에게 이전하고 변동성을 낮추는 역할입니다. 따라서 보험의 경제성은 premium loading보다 pooling·자본절감·유동성·회복가치가 큰지 비교해야 합니다. 현재 값은 연구용 가정이며 실제 요율이 아닙니다.</div>';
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
  const tier=score>=85?'제출 준비도 높음':score>=70?'핵심 보강 필요':score>=55?'피벗·실증 필요':'주제 재설계 필요';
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


function simpleOverall(state){
  const o=state.overview;
  return Math.round((o.problem+o.evidence+o.novelty+o.riskModel+o.insurance+o.feasibility)/6);
}

function simpleVerdict(){
  return {
    label:'피벗 후 진행',
    tone:'warn',
    copy:'범용 “AI가 잘못 사면 보상” 보험은 이미 시장에 등장했습니다. 통제 이후 B2B 잔여위험을 대상으로 한 권한기반 보증·보험으로 좁혀야 합니다.'
  };
}

function topWeaknesses(state){
  const items=[
    {label:'차별화',score:state.redTeam.find(x=>x.id==='competitor')?.defense ?? 0,why:'Harbor·Crossmint와 다른 연구·상품 구조를 명확히 해야 해요.'},
    {label:'실제 잔여사고 데이터',score:state.redTeam.find(x=>x.id==='frequency')?.defense ?? 0,why:'통제 이후 사고가 얼마나 자주·크게 나는지 아직 모릅니다.'},
    {label:'최신 Agent 통제 이후 보험 필요성',score:state.redTeam.find(x=>x.id==='agenticControls')?.defense ?? 0,why:'Visa·Mastercard 통제 후 남는 손실만 보험 대상으로 좁혀야 해요.'},
    {label:'보험상품 완성도',score:state.judge.insurance,why:'보장범위·면책·보험료가 아니라 먼저 피보험이익과 책임주체를 확정해야 해요.'},
    {label:'실증 수준',score:state.judge.empirical,why:'benchmark와 실제 loss data를 구분해야 해요.'}
  ];
  return items.sort((a,b)=>a.score-b.score).slice(0,3);
}

function renderSimpleHome(root,state,navigate){
  const verdict=simpleVerdict(state);
  root.innerHTML=
    '<div class="simple-home">'+
      '<section class="simple-status-card '+verdict.tone+'">'+
        '<div class="simple-status-top"><span>AgentSure</span><span>H1 → H4 검증 완료</span></div>'+
        '<p class="simple-label">지금 결론</p>'+
        '<div class="simple-verdict">'+verdict.label+'</div>'+
        '<p class="simple-verdict-copy">'+verdict.copy+'</p>'+
        '<button class="simple-primary" data-go-validate>검증 근거 보기</button>'+
      '</section>'+
      '<section class="simple-section"><div class="simple-section-title"><span>가설 검증</span><small>결론보다 이유가 중요</small></div>'+
        '<div class="simple-task-list">'+hypothesisResults.map(h=>'<div class="simple-task static"><span class="simple-task-num">'+h.id+'</span><div><strong>'+h.title+'</strong><small>'+h.note+'</small></div><span class="comp-badge '+h.tone+'">'+h.verdict+'</span></div>').join('')+'</div>'+
      '</section>'+
      '<section class="simple-section"><div class="simple-section-title"><span>이번 레드팀에서 뒤집힌 것</span></div>'+
        '<div class="simple-final-message"><strong>보험은 손실을 없애지 않는다.</strong><p>예방통제가 사고를 줄이고, 보험은 그 뒤에 남은 손실을 다른 위험집단과 나눠 부담합니다. 그래서 H4는 “손실 감소”가 아니라 “위험 이전의 경제성”으로 다시 정의했습니다.</p></div>'+
        '<div class="simple-final-message"><strong>세계 최초 아이디어도 아니다.</strong><p>Harbor·Crossmint가 이미 agent bad purchase 보험을 발표했습니다. 이제 창의성은 보험의 존재 자체가 아니라 <b>어떤 잔여위험을 어떻게 측정하고 한국 금융구조에 맞게 설계하느냐</b>에서 만들어야 합니다.</p></div>'+
      '</section>'+
    '</div>';
  root.querySelectorAll('[data-go-validate]').forEach(b=>b.addEventListener('click',()=>navigate('validate')));
}

function renderSimpleValidation(root,state,navigate,step=0){
  const steps=[
    {title:'근거가 진짜 있나?',sub:'출처 없는 주장은 빼고, 확인된 근거만 남겨요.'},
    {title:'어떤 거래가 위험한가?',sub:'AI가 사용자의 허용 범위를 벗어날 가능성을 간단히 봐요.'},
    {title:'막으면 얼마나 줄어드나?',sub:'통제를 넣었을 때 손실이 얼마나 달라지는지 비교해요.'},
    {title:'보험으로 만들 수 있나?',sub:'사고 빈도와 손해액으로 보험료 구조를 확인해요.'}
  ];
  const current=steps[step];
  let body='';

  if(step===0){
    const verified=evidenceClaims.filter(c=>c.score>=80).length;
    const open=evidenceClaims.length-verified;
    body='<div class="simple-proof-list">'+evidenceClaims.map(c=>{
      const ok=c.score>=80;
      return '<div class="simple-proof"><span class="'+(ok?'proof-ok':'proof-warn')+'">'+(ok?'✓':'!')+'</span><div><strong>'+c.claim+'</strong><small>'+c.source+'</small></div><b>'+c.status+'</b></div>';
    }).join('')+'</div>'+
    '<div class="simple-tip"><strong>H2는 조건부 통과.</strong> 근거가 강한 주장 '+verified+'개, 아직 열려 있는 주장 '+open+'개예요. 다음 핵심은 <strong>Visa·Mastercard의 Agent 전용 통제 이후에도 남는 손실</strong>을 찾는 것입니다.</div>';
  }

  if(step===1){
    const score=amrsScore(state), action=amrsAction(score);
    body='<div class="simple-risk-score"><span>현재 거래 위험도</span><strong>'+score+'</strong><small>'+action[1]+'</small></div>'+
      '<div class="simple-control-list">'+
        simpleRange('permissionScope','AI가 허용범위를 벗어날 가능성',state.amrs.permissionScope,'낮음','높음')+
        simpleRange('transactionSize','결제금액 위험',state.amrs.transactionSize,'작음','큼')+
        simpleRange('humanConfirmation','사용자 확인 정도',state.amrs.humanConfirmation,'없음','강함')+
      '</div>'+
      '<div class="simple-tip">숫자를 움직여보면 <strong>언제 추가 인증이 필요한지</strong> 바로 보여요.</div>';
  }

  if(step===2){
    const rows=simulationRows(state);
    const base=rows[0], protectedRow=rows[rows.length-1];
    body='<div class="simple-input-pair">'+
      '<label>거래 몇 건으로 볼까?<input type="number" value="'+state.simulation.transactions+'" min="1000" step="1000" data-simple-sim="transactions"></label>'+
      '<label>사고율을 몇 %로 볼까?<input type="number" value="'+state.simulation.incidentRatePct+'" min="0" step="0.1" data-simple-sim="incidentRatePct"></label>'+
      '</div>'+
      '<div class="simple-before-after"><div><span>통제 없음</span><strong>₩'+n(base.expected)+'</strong><small>예상 손실</small></div><b>→</b><div class="after"><span>AgentSure 적용</span><strong>₩'+n(protectedRow.expected)+'</strong><small>예상 손실</small></div></div>'+
      '<div class="simple-tip"><strong>현재 숫자는 가정값</strong>이에요. 실제 데이터가 들어오면 이 부분만 자동으로 바뀌게 됩니다.</div>';
  }

  if(step===3){
    const m=insuranceMetrics(state);
    body='<div class="simple-input-pair">'+
      '<label>사고가 얼마나 자주?<input type="number" value="'+state.insurance.frequencyPct+'" min="0" step="0.1" data-simple-ins="frequencyPct"><small>%</small></label>'+
      '<label>한 번 사고 나면 평균 얼마?<input type="number" value="'+state.insurance.severity+'" min="0" step="1000" data-simple-ins="severity"><small>원</small></label>'+
      '</div>'+
      '<div class="simple-insurance-answer"><span>예상 보험료 구조</span><strong>약 ₩'+n(m.premium)+'</strong><small>현재 가정 기준 · 실제 상품 요율 아님</small></div>'+
      '<div class="simple-tip"><strong>보험을 붙여도 Gross Expected Loss는 ₩'+n(m.expectedGross)+' 그대로</strong>입니다. 보험은 예상 지급액 ₩'+n(m.expectedPayout)+'을 이전하는 대신 loading 비용 약 ₩'+n(m.loadingCost)+'이 듭니다. 이 비용보다 자본·변동성·회복 측면의 가치가 커야 H4가 성립합니다.</div>';
  }

  root.innerHTML=
    '<div class="simple-wizard">'+
      '<div class="simple-story-progress">'+steps.map((_,i)=>'<i class="'+(i<=step?'on':'')+'"></i>').join('')+'</div>'+
      '<div class="simple-wizard-head"><span>'+(step+1)+' / '+steps.length+'</span><h2>'+current.title+'</h2><p>'+current.sub+'</p></div>'+
      '<div class="simple-wizard-body">'+body+'</div>'+
      '<div class="simple-wizard-actions">'+
        (step>0?'<button class="simple-secondary" data-prev>이전</button>':'<button class="simple-secondary" data-home>홈</button>')+
        '<button class="simple-primary" data-next>'+(step===steps.length-1?'결과 보기':'다음')+'</button>'+
      '</div>'+
    '</div>';

  root.querySelector('[data-home]')?.addEventListener('click',()=>navigate('home'));
  root.querySelector('[data-prev]')?.addEventListener('click',()=>renderSimpleValidation(root,state,navigate,step-1));
  root.querySelector('[data-next]')?.addEventListener('click',()=>{
    if(step===steps.length-1) navigate('result');
    else renderSimpleValidation(root,state,navigate,step+1);
  });
  root.querySelectorAll('[data-simple-amrs]').forEach(input=>input.addEventListener('input',()=>{
    state.amrs[input.dataset.simpleAmrs]=Number(input.value);saveState(state);renderSimpleValidation(root,state,navigate,step);
  }));
  root.querySelectorAll('[data-simple-sim]').forEach(input=>input.addEventListener('change',()=>{
    state.simulation[input.dataset.simpleSim]=Number(input.value);saveState(state);renderSimpleValidation(root,state,navigate,step);
  }));
  root.querySelectorAll('[data-simple-ins]').forEach(input=>input.addEventListener('change',()=>{
    state.insurance[input.dataset.simpleIns]=Number(input.value);saveState(state);renderSimpleValidation(root,state,navigate,step);
  }));
}

function simpleRange(key,title,value,left,right){
  return '<label class="simple-range"><div><strong>'+title+'</strong><em>'+value+'</em></div><input type="range" min="0" max="100" value="'+value+'" data-simple-amrs="'+key+'"><small><span>'+left+'</span><span>'+right+'</span></small></label>';
}

function renderSimpleResult(root,state,navigate){
  const score=judgeScore(state);
  const verdict=simpleVerdict(state);
  const weak=topWeaknesses(state);
  const readiness=score>=85?'제출 준비도 높음':score>=70?'핵심 보강 필요':score>=55?'피벗·실증 필요':'주제 재설계 필요';
  root.innerHTML=
    '<div class="simple-result">'+
      '<section class="simple-result-hero '+verdict.tone+'"><span>내부 Submission Readiness</span><strong>'+n(score,1)+'</strong><h2>'+readiness+'</h2><p>수상확률이 아니라 현재 연구 완성도를 보는 내부 지표입니다.</p></section>'+
      '<section class="simple-section"><div class="simple-section-title"><span>다음 필수 작업</span><small>점수가 아니라 반증을 없애야 합니다</small></div>'+
        '<div class="simple-task-list">'+weak.map((w,i)=>'<div class="simple-task static"><span class="simple-task-num">'+(i+1)+'</span><div><strong>'+w.label+'</strong><small>'+w.why+'</small></div><span class="simple-mini-score">'+w.score+'</span></div>').join('')+'</div>'+
      '</section>'+
      '<section class="simple-section"><div class="simple-section-title"><span>현재 전략 결론</span></div>'+
        '<div class="simple-final-message"><strong>'+strategicVerdict.status+' · '+strategicVerdict.title+'</strong><p>'+strategicVerdict.body+'</p></div>'+
      '</section>'+
      '<button class="simple-primary" data-recheck>검증 근거 다시 보기</button>'+
      '<button class="simple-text-btn" data-advanced>상세 분석 보기</button>'+
    '</div>';
  root.querySelector('[data-recheck]').addEventListener('click',()=>navigate('validate'));
  root.querySelector('[data-advanced]').addEventListener('click',()=>navigate('advanced'));
}

function renderAdvanced(root,state,navigate){
  root.innerHTML=
    '<div class="simple-advanced-head"><button class="simple-back" data-back>‹ 쉬운 화면으로</button><div><span>상세 분석</span><small>필요할 때만 보세요</small></div></div>'+
    '<nav class="comp-tabs" aria-label="Competition Lab advanced">'+
      '<button class="active" data-advanced-tab="overview">요약</button>'+
      '<button data-advanced-tab="evidence">근거</button>'+
      '<button data-advanced-tab="risk">위험점수</button>'+
      '<button data-advanced-tab="simulation">시뮬레이션</button>'+
      '<button data-advanced-tab="insurance">보험</button>'+
      '<button data-advanced-tab="redteam">반박</button>'+
      '<button data-advanced-tab="judge">심사</button>'+
      '<button data-advanced-tab="compare">후보비교</button>'+
    '</nav>'+
    '<div class="comp-content" data-advanced-content></div>';
  root.querySelector('[data-back]').addEventListener('click',()=>navigate('result'));
  const content=root.querySelector('[data-advanced-content]');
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
    root.querySelectorAll('[data-advanced-tab]').forEach(b=>b.classList.toggle('active',b.dataset.advancedTab===tab));
    renderers[tab]();
  }
  root.querySelectorAll('[data-advanced-tab]').forEach(b=>b.addEventListener('click',()=>select(b.dataset.advancedTab)));
  select('overview');
}


export function mountCompetitionLab(root){
  if(!root) return;
  const state=loadState();
  root.classList.add('competition-lab','competition-lab-simple');
  root.innerHTML =
    '<div class="comp-shell simple-shell">'+
      '<header class="simple-topbar"><div><p class="eyebrow">ATLAS · DB 2027</p><h2>AgentSure</h2></div>'+
      '<button class="simple-more" data-advanced-open type="button">상세</button></header>'+
      '<main class="simple-main" data-simple-main></main>'+
      '<nav class="simple-bottom-nav" aria-label="Research Lab">'+
        '<button class="active" data-simple-nav="home"><span>⌂</span><b>홈</b></button>'+
        '<button data-simple-nav="validate"><span>✓</span><b>검증</b></button>'+
        '<button data-simple-nav="result"><span>◎</span><b>결과</b></button>'+
      '</nav>'+
    '</div>';

  const main=root.querySelector('[data-simple-main]');

  function navigate(view){
    root.querySelectorAll('[data-simple-nav]').forEach(b=>b.classList.toggle('active',b.dataset.simpleNav===view));
    if(view==='home') renderSimpleHome(main,state,navigate);
    if(view==='validate') renderSimpleValidation(main,state,navigate,0);
    if(view==='result') renderSimpleResult(main,state,navigate);
    if(view==='advanced') {
      root.querySelectorAll('[data-simple-nav]').forEach(b=>b.classList.remove('active'));
      renderAdvanced(main,state,navigate);
    }
    main.scrollIntoView({behavior:'smooth',block:'start'});
  }

  root.querySelectorAll('[data-simple-nav]').forEach(btn=>btn.addEventListener('click',()=>navigate(btn.dataset.simpleNav)));
  root.querySelector('[data-advanced-open]').addEventListener('click',()=>navigate('advanced'));
  navigate('home');
}
