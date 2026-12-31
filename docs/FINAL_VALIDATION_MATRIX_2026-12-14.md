# AgentSure / K-Agent Residual Risk — Final Validation Matrix

Date: 2026-12-14
Status: VALIDATION PHASE COMPLETE
Decision: PIVOT, NOT KILL

## 1. What has been falsified

The following original claims should no longer be used:

1. "Existing card systems cannot understand agent mandates."
   - False as a general claim.
   - Visa Intelligent Commerce and Mastercard Agent Pay explicitly add agent identity, intent, controls and dispute evidence.

2. "AgentSure is a first-of-its-kind insurance product for bad agent purchases."
   - False.
   - Harbor × Crossmint announced insurance for agent bad purchases in October 2026.

3. "Mandate + accountable operator + insurance/guarantee is novel."
   - False as a general architecture.
   - A December 2026 SUERF policy brief proposes signed mandates, accountable operators and financial cover through insurance or guarantees.

4. "Insurance lowers expected accident loss."
   - Conceptually wrong.
   - Prevention can reduce accident loss. Insurance transfers and pools residual loss.

5. "Visa benchmark failure rate can be used as an insurance claim rate."
   - False.
   - It is a task-performance benchmark and stops before checkout/payment in its current scope.

## 2. What remains strongly supported

### Problem reality — PASS
Agent-delegated payments create a distinct authority / intent / accountability layer.

Primary evidence:
- Federal Reserve: delegated commerce introduces additional unintended-purchase risk, authentication changes and unresolved liability.
- BIS: valid credentials and delegated limits can still produce a transaction inconsistent with consumer intent.
- Korea FSC/KFTC: K-Agent work explicitly covers agent identity, delegated authority, transaction-condition verification, transaction history and dispute handling.

### Market reality — PASS, but early
- Crossmint has real agent checkouts across 1,000+ stores.
- Visa/BILL/Billtrust has a live B2B agent payment pilot.
- Most current high-control B2B use cases still execute already-approved payments.
- Consumer checkouts often retain a final human approval step.

Conclusion:
The market exists, but fully autonomous high-value exposure is not yet mature.

## 3. Data feasibility

### Public / reproducible research data available — PASS

A. EComAgentBench
- 662 validated tasks
- 6,645 typed rubrics
- public benchmark JSONL
- hidden-intent / clarification / constraint failures are attributable at requirement level

Use:
- mandate/intent-compliance modelling
- requirement-level failure taxonomy
- feature engineering for Mandate Compliance Score

Limitation:
- recommendation environment, not real payment claims

B. Agentic Commerce Bench (ACB)
- 20 fraud / loss classes
- production-grounded parameters
- 1,647 service operations
- 1,068 settlements used to ground parameters
- generated benchmark pool committed publicly
- sampled data release
- classes include over-limit, velocity, replay, overcharge, drip pricing, retry farming, intent/action mismatch

Use:
- post-control loss taxonomy
- detector false-positive / false-negative trade-off
- machine-speed payment risk
- residual classes not captured by identity-only controls

Limitations:
- benchmark sessions are synthetic
- source rail is mainly irreversible microtransactions
- measured spend scale is not representative of Korean B2B procurement

C. Visa Agentic Commerce Benchmark
- 22 models / 15 episodes / repeated runs
- strong external validation of heterogeneous intent-understanding risk

Use:
- external benchmark / triangulation

Limitation:
- private episodes
- current benchmark ends before checkout/payment

D. Crossmint real transaction report
Use:
- real order-size distribution
- human reconfirmation rate
- autonomy/adoption evidence

Limitation:
- no public claims or error-loss labels

### Final data verdict
Research-grade relative-risk modelling is feasible now.
Commercial actuarial pricing is not.

## 4. H1–H4 final status

### H1 — PASS
Distinct delegated-agent risk exists.

### H2 — CONDITIONAL PASS
Legacy fraud/chargeback frameworks do not fully answer mandate-compliant-but-intent-wrong outcomes.
However modern agentic controls materially reduce the gap.
The relevant object is post-control residual risk.

### H3 — PARTIAL PASS
Relative risk and failure types can be measured from public benchmarks and transaction/control data.
Absolute claim frequency and monetary severity remain uncalibrated.

### H4 — CONDITIONAL
Insurance / guarantee is rational only when:

risk-transfer value + capital/liquidity/volatility benefit
>
premium loading + friction + retained loss

It must be compared against:
- prevention only
- human step-up
- platform/operator guarantee
- self-insurance
- external insurance/surety

## 5. Legal / regulatory validation — Korea

Current law is not written specifically for AI agents.

Electronic Financial Transactions Act Article 9 already contains liability rules for electronic-finance incidents and allows different loss allocation in some corporate-user cases when the financial institution has taken adequate precautions.

The Enforcement Decree also treats delegation of an access medium to a third party as a potential gross-negligence category in the existing framework.

Do NOT state that these provisions directly decide AI-agent liability.

Why this matters:
- the legal mapping is genuinely unsettled;
- Korea is now developing an agent-payment protocol and considering a new payment-initiation business category;
- this creates a timely research window.

## 6. Competition / novelty validation

### Original AgentSure novelty — FAIL
Known overlaps:
- Harbor × Crossmint: insure bad purchases after agent controls
- Harbor: measure / block / insure residual agent risk
- SUERF: signed mandate + operator liability + insurance/guarantee
- Mandate/Ward-type products: intent-aware authorization, audit trails, behavior scoring
- payment networks: intent and mandate verification

### Surviving potential novelty — OPEN BUT VIABLE
Searches did not identify a public model that combines all of the following:

1. Korean K-Agent protocol context
2. transaction-level mandate-compliance measurement
3. post-control residual-risk estimation
4. B2B multi-rail exposure
5. dynamic required financial-cover / guarantee-limit sizing
6. comparison against self-insurance and platform guarantee

This is NOT proof of global novelty.
It is the strongest currently unrefuted research gap.

## 7. DB IFC fit

Official 17th criteria:
- Practicality 40
- Creativity 30
- Logic 30

16th award topics show that strong entries commonly combine:
- a clearly defined financial problem,
- quantitative/empirical methodology,
- model validation,
- product/policy implication.

Therefore:

Concept-only "AI agent insurance" — insufficient.
Quantitative residual-risk + guarantee sizing + Korean implementation — potentially competitive format.

## 8. Final surviving research object

Working research object, not final title:

"K-Agent 기반 AI 위임거래의 사전통제 이후 잔여위험을 정량화하고,
AI operator가 보유해야 할 financial cover / guarantee limit를
거래위험과 exposure에 따라 동적으로 산정하는 모형."

Important:
- Insurance is a possible implementation, not the predetermined conclusion.
- The model must be allowed to conclude self-insurance or platform guarantee is cheaper.

## 9. Final kill criteria

Kill or materially pivot the topic if empirical work shows any of the following:

1. modern mandate controls eliminate nearly all material residual errors;
2. residual losses are mostly reversible/refundable at trivial cost;
3. operator/platform guarantee dominates insurance at all plausible exposures;
4. public/proxy data cannot support a stable relative-risk model;
5. dynamic financial-cover sizing adds no explanatory/predictive value over simple spend limits;
6. Korean regulatory design makes another institution clearly responsible for nearly all relevant losses;
7. a substantially identical quantitative K-Agent guarantee model is found before submission.

## 10. What validation is still allowed to change later

Validation phase is complete enough to begin study/design, but new evidence can still falsify the project.

The next phase should NOT add unsupported claims.

Next phase:
- learn the final surviving structure,
- build the empirical model,
- run out-of-sample / sensitivity validation,
- compare risk-transfer alternatives,
- then write the paper/proposal.

## Primary sources / artifacts

- Federal Reserve, Payments in the Age of AI Agents, 2026-09-28
  https://www.federalreserve.gov/newsevents/speech/waller20260928a.htm
- BIS, Making AI-driven finance work for consumers, 2026-11
  https://www.bis.org/speeches/20261109-making-ai-driven-finance-work-consumers
- Korea policy briefing / FSC, AI and finance initiative, 2026-12-01
  https://m.korea.kr/briefing/pressReleaseView.do?newsId=156791777
- Visa Agentic Commerce Benchmark
  https://usa.visa.com/about-visa/newsroom/press-releases.releaseId.22936.html
- Visa/BILL/Billtrust B2B pilot
  https://corporate.visa.com/en/sites/visa-perspectives/newsroom/visa-bill-billtrust-launch-pilot.html
- Crossmint transaction report
  https://www.crossmint.com/agentic-commerce-hub/reports/where-agents-shop
- Harbor × Crossmint
  https://harbor.ai/blog/crossmint-harbor-agentic-payments-insurance
- Harbor risk / insurance platform
  https://harbor.ai/seed-announcement
- SUERF Know Your Agent
  https://www.suerf.org/publications/suerf-policy-notes-and-briefs/know-your-agent-accountability-for-payments-made-by-ai-agents/
- EComAgentBench
  https://github.com/Morizeyao/EComAgentBench_
- Agentic Commerce Bench
  https://github.com/BuildWithGordonAI/agentcommercebench
- Munich Re aiSure
  https://www.munichre.com/en/solutions/for-industry-clients/insure-ai/faq.html
- DB IFC 17th rules
  https://www.dbifc.co.kr/fec/fecInfo/handbook
- DB IFC winners
  https://www.dbifc.co.kr/fec/winners/winners
