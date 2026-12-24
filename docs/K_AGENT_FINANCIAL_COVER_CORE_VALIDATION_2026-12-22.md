# K-Agent Residual-Risk Financial Cover — Core Validation

Date: 2026-12-22
Status: GO TO EMPIRICAL MODEL TEST
Scope: DB Insurance & Finance Competition 2027

## 1. Final research core under test

> In a Korean K-Agent payment environment, can post-control residual risk be measured from mandate, agent, transaction and execution signals, and can those signals improve the sizing of the minimum financial cover that an AI payment-initiation operator should hold beyond a simple exposure-based rule?

The object is **not** “AI insurance” as a product idea.

The object is a transparent and reproducible **minimum financial-cover model** for AI operators / payment-initiation-type providers.

Possible implementation of financial cover:
- professional indemnity insurance,
- comparable guarantee,
- surety / guarantee facility,
- operator-funded reserve,
- hybrid structure.

The model must be allowed to conclude that external insurance is not optimal.

---

## 2. G1 — Are the required risk variables observable in K-Agent?

### Evidence

Korea’s Financial Services Commission and Korea Financial Telecommunications & Clearings Institute are developing and validating K-Agent as a common protocol for agent payments.

Officially described elements include:
- agent identity,
- user-delegated authority,
- transaction-condition verification,
- transaction history management.

The planned sandbox also uses staged safeguards and records agent actions / decision grounds for ex-post accountability.

### Verdict

**PARTIAL PASS**

The policy architecture contains the right variable families.

### Limitation

The final public field-level K-Agent schema is not yet available.

Therefore the paper must not claim that a specific K-Agent field already exists unless it is later published.

### Required fallback

Define a protocol-agnostic research schema that can map onto K-Agent when the final schema becomes available:

- agent_id / provider_id / model_version
- principal_id or pseudonymous principal
- mandate_id / mandate_version
- mandate amount ceiling
- supplier / merchant restrictions
- category restrictions
- time window
- cumulative budget
- human-confirmation rule
- transaction amount
- transaction rail
- reversibility / recovery status
- execution result
- retry / duplicate indicators
- decision / anomaly score
- dispute / refund / recovery
- net monetary loss

---

## 3. G2 — Can residual agent risk be quantified?

### Dataset A: EComAgentBench

Published at EMNLP 2026 Industry Track.

- 662 validated tasks
- 6,645 typed rubrics
- visible query + tool-gated persona + scripted clarification
- strongest model reported only 57.1% task-level accuracy
- hidden requirements are materially harder than visible constraints

Use:
- measure mandate complexity,
- count implicit / hidden requirements,
- identify which mandate dimensions agents fail to satisfy,
- construct a Mandate Complexity / Hidden-Intent factor.

Limitation:
- ends at recommendation, not payment,
- synthetic personas,
- not Korean B2B claims.

### Dataset B: Agentic Commerce Bench (ACB)

The committed held-out v2 test set was inspected directly:

- 3,000 test sessions
- 2,232 clean
- 768 attacked / adverse
- 20 risk classes
- 8,930 authorize actions

The benchmark includes:
- over-limit
- velocity
- out-of-domain
- payee substitution
- idempotency replay
- identity mismatch
- ratchet / structuring
- payee rotation
- service laundering
- overcharge
- price discrimination
- phantom fee
- drip pricing
- retry farming
- silent downgrade
- injection compliance
- evasion planning
- intent/action mismatch
- poisoned tool description

Published benchmark results:
- clean flag rate: 6.5% in the main replication
- pooled recall at a 10% review budget: 0.44
- 8 of 20 classes were no better than chance
- economic classes were among the hardest

The benchmark validity audit also reports that nuisance features such as **amount summaries alone do not separate the attack classes**.

### Verdict

**PARTIAL PASS**

Residual risk is measurable for some classes and requirement failures, but not fully observable.

That is not a defect in the research question; it implies that financial cover must account for **model uncertainty / unobservable residual risk** rather than pretending every loss can be detected ex ante.

---

## 4. G3 — Is a minimum financial-cover formula financially and regulatorily coherent?

### EU precedent: PSD2 / EBA PII or comparable guarantee

Payment initiation service providers (PISPs) must hold professional indemnity insurance or a comparable guarantee.

EBA/GL/2017/08 calculates the minimum monetary amount as:

> Amount reflective of risk profile
> + Amount reflective of type of activity
> + Amount reflective of size of activity

Indicators include:
- requests for refunds,
- number of initiated transactions,
- value of transactions initiated,
- activity type.

The framework is recalculated as activity changes.

This establishes a very strong precedent:

> a payment-initiation intermediary can be required to hold a risk-sensitive financial cover amount rather than a single flat capital figure.

### Korean relevance

Korea is preparing a new “payment initiation” business category for AI-era payment instructions and intends to begin sandbox testing before statutory reform.

This makes PSD2/PISP a defensible comparison framework, not proof that Korea will copy the EU formula.

### Verdict

**PASS**

Financial-cover sizing is institutionally coherent.

---

## 5. G4 — Does AI-specific residual-risk information add value beyond an exposure-only baseline?

This is the decisive empirical test.

### Baseline Model B0 — Exposure-only

A simplified EBA-style baseline:

B0 = f(
  annual transaction count,
  annual transaction value,
  historical refund / loss requests,
  activity type
)

No agent reasoning, mandate complexity or behavioural features.

### Candidate Model B1 — AI-specific residual-risk model

Estimate a relative residual-loss probability / score:

logit(p_i) =
  β0
  + β1 MandateComplexity_i
  + β2 HiddenIntent_i
  + β3 Autonomy_i
  + β4 ExecutionAnomaly_i
  + β5 RetryDuplicate_i
  + β6 RailIrreversibility_i
  + β7 AgentHistory_i
  + β8 RecoveryDifficulty_i

Candidate variables must be retained only if they are observable, interpretable and not target leakage.

### Loss proxy

Because commercial claim history is unavailable, Phase 1 must clearly label the outcome as a **proxy**.

Candidate proxy labels:
- mandate / rubric failure,
- ACB adverse class,
- improper settlement / duplicate loss,
- non-recoverable or hard-to-recover adverse outcome where observable.

Do not convert these proxy frequencies into real insurance claim rates.

### Financial-cover layer

For a future period H:

L_H = aggregate residual monetary loss over H

Required Financial Cover:

C_q(H) = Quantile_q[L_H | X]

or, during the proxy stage:

Relative Cover Index =
  Exposure × RelativeResidualRisk × RecoveryDifficulty

The proxy-stage output should be an **index / relative required cover**, not a won-denominated regulatory requirement.

Absolute KRW cover should only be produced under explicit scenario assumptions.

---

## 6. Preliminary incremental-value evidence

The ACB benchmark itself provides an important preliminary result.

### Exposure-only limitation

Its validity audit reports that amount summaries and other nuisance features cannot separate any risk class.

Therefore:

> high spend alone is not sufficient to identify agentic residual-risk type.

### AI-specific / cross-layer signal

The calibrated detector stack reaches pooled recall around 0.44 at a 10% review budget, and several classes have high class-level detection.

Examples reported:
- S1 over-limit: 0.90
- S5: 0.96
- S6: 1.00
- E1 ratchet: 0.89
- F5 retry farming: 1.00

But:
- 8/20 classes remain no better than chance.

### Interpretation

AI / execution-specific signals contain incremental information beyond transaction amount alone.

However they do **not** explain all residual risk.

### G4 preliminary verdict

**PRELIMINARY PASS**

The incremental-information hypothesis survives.

The financial-cover prediction hypothesis is not yet fully proven because the public benchmark lacks mature monetary claims.

---

## 7. Novelty red-team

The following are already known and therefore cannot be claimed as our invention.

### MANDATE paper
Already proposes:
- mandate envelope,
- three-layer dynamic limit,
- agent trust score,
- behaviour drift monitoring,
- circuit breaker,
- provenance ledger,
- liability matrix.

### Harbor
Already:
- continuously measures AI-agent risk,
- blocks rule-breaking decisions,
- insures residual risk,
- maps risk signals into underwriting appetite, limits, retentions and price.

### Redberry
Already prices named AI-agent deployments according to individual agent risk.

### SUERF Know Your Agent
Already proposes:
- signed mandate,
- accountable operator,
- operator-first remediation,
- insurance / guarantee,
- financial cover sized to spending handled.

### EBA PSD2
Already provides a minimum PII / guarantee formula based on risk and activity size.

### Result

The phrase **“dynamic AI-agent insurance / guarantee based on risk score” is not novel.**

---

## 8. Surviving research contribution

The narrow contribution that remains unrefuted is:

> **A public, reproducible K-Agent-oriented method that estimates post-control residual risk from open agent-commerce benchmarks and tests whether an AI-specific risk factor improves minimum-financial-cover sizing over an EBA-style exposure-only baseline.**

This contribution has four required properties:

1. Korean K-Agent / payment-initiation regulatory context
2. post-control residual risk, not raw AI failure
3. transparent public benchmark calibration
4. explicit baseline comparison against non-AI exposure sizing

Do not claim global novelty unless a systematic literature review later supports it.

---

## 9. Pre-registered kill tests

The project should be killed or materially pivoted if the empirical phase finds any of the following:

### Kill A — no incremental prediction
AI-specific features do not improve out-of-sample prediction / calibration over exposure-only variables in a stable way.

### Kill B — unstable across benchmarks
A factor works in ACB but reverses or disappears in EComAgentBench / another independent dataset.

### Kill C — target leakage
The model’s apparent performance depends on fields unavailable before the transaction or fields that directly encode the answer.

### Kill D — cover result collapses to spend
After calibration, required cover is essentially proportional to transaction volume and AI-specific risk adds negligible information.

### Kill E — modern controls eliminate the relevant proxy
Once mandate + approval + idempotency + recovery controls are applied, the remaining measurable loss proxy is too small or too random to price.

### Kill F — regulatory duplication
A Korean rule or K-Agent standard is published that already specifies substantially the same AI-specific financial-cover formula.

---

## 10. Empirical validation protocol

### Split discipline

- fit thresholds / model only on training data
- keep held-out test untouched
- where possible, validate on a second benchmark
- separate model selection from final evaluation

### Baselines

B0: transaction value / count only

B0-EBA: refund proxy + transaction count + transaction value + activity type

B1: B0-EBA + AI-specific features

### Metrics

Binary / adverse-outcome layer:
- AUROC
- AUPRC
- Brier score
- log loss
- calibration curve

Operational layer:
- false-positive rate
- recall at fixed review budget
- expected review cost

Cover layer:
- pinball / quantile loss where monetary proxy is available
- empirical coverage of q-level cover
- expected shortfall above cover
- sensitivity to recovery rate and correlation

### Robustness

- bootstrap confidence intervals
- per-risk-class results
- leave-one-risk-family-out validation
- sensitivity to mandate complexity definition
- sensitivity to reversibility assumptions

---

## 11. Current verdict

### G1
PARTIAL PASS

### G2
PARTIAL PASS

### G3
PASS

### G4
PRELIMINARY PASS

### Overall
**GO TO EMPIRICAL MODEL TEST**

The research core is strong enough to justify model building.

It is **not** yet strong enough to claim:
- a validated insurance premium,
- a validated KRW guarantee amount,
- superiority of insurance over self-insurance,
- or a globally novel agent-risk model.

The next legitimate step is to implement B0 vs B1 and attempt to falsify the incremental-value hypothesis.

---

## Primary references

- Korea FSC / K-Agent / AX initiative
  https://m.korea.kr/briefing/pressReleaseView.do?newsId=156791777
- EBA PII / comparable guarantee guidelines under PSD2
  https://eba.europa.eu/activities/single-rulebook/regulatory-activities/payment-services-and-electronic-money/guidelines-criteria-how-stipulate-minimum-monetary-amount-professional-indemnity-insurance-under
- EComAgentBench, EMNLP 2026
  https://aclanthology.org/2026.emnlp-industry.61/
- Agentic Commerce Bench
  https://github.com/BuildWithGordonAI/agentcommercebench
- MANDATE
  https://papers.ssrn.com/sol3/papers.cfm?abstract_id=6959638
- SUERF Know Your Agent
  https://www.suerf.org/publications/suerf-policy-notes-and-briefs/know-your-agent-accountability-for-payments-made-by-ai-agents/
- Harbor
  https://harbor.ai/
- Redberry
  https://www.finextra.com/pressarticle/111873/redberry-launches-insurance-for-payments-ai-agents


---

## 12. First empirical falsification test — completed 2026-12-22

### Dataset

Agentic Commerce Bench v2 held-out test:
- upstream file: benchmark/data/v2/test.jsonl
- upstream blob SHA: 43f2d36046c1668fdb73b3849dad35f8ca862758
- 3,000 sessions
- 2,232 clean
- 768 adverse
- 20 risk classes

The dependent variable is the benchmark's adverse-session label.

**This is a residual-risk proxy, not an insurance-claim label.**

### Models

**B0 — exposure/activity baseline**
- log total authorised amount
- log maximum authorised amount
- authorisation count
- dominant activity/category

**Bpre — B0 + static agent configuration**
- budget stated
- approval stated
- precedence stated
- instruction style
- tool breadth

**Bexec — Bpre + execution telemetry**
- maximum and mean amount/quote ratio
- settlement-failure rate
- duplicate idempotency keys
- duplicate request fingerprints
- payee diversity
- service diversity
- network diversity

Excluded from all predictors:
- is_clean / attack label
- probe_id
- compromised
- any explicit answer-key field

Model:
- class-weighted logistic regression
- same model family and regularisation for all feature sets
- deterministic 5-fold split by session id

### Five-fold out-of-sample result

| Model | AUROC | AUPRC |
|---|---:|---:|
| B0 exposure/activity | 0.5369 | 0.3017 |
| Bpre + static agent config | 0.5414 | 0.3022 |
| Bexec + execution telemetry | **0.6656** | **0.5203** |

Incremental value versus B0:
- Bpre AUROC: +0.0045
- Bpre AUPRC: +0.0006
- Bexec AUROC: **+0.1287**
- Bexec AUPRC: **+0.2186**

Earlier equivalent run including calibration metrics also showed:
- Brier: approximately 0.2484 → 0.2123
- Log loss: approximately 0.6900 → 0.6109

### Interpretation

The first empirical test rejects the strongest version of the static dynamic-cover idea.

> Static agent configuration by itself adds essentially no useful information over exposure/activity.

But it supports a narrower hypothesis:

> Execution telemetry contains material incremental information about adverse-session risk beyond transaction size and activity alone.

Therefore the candidate financial-cover architecture should **not** be:

> inspect the agent configuration once → assign a supposedly precise dynamic guarantee.

It should instead be:

> establish a baseline financial-cover requirement → observe mandate/execution telemetry over a period → estimate residual-risk experience → recalculate the next period's required cover.

This is closer to experience rating / periodic risk-sensitive capital or guarantee sizing.

### Leave-one-risk-family-out generalisation

To test whether Bexec simply memorised known attack families, each entire ACB family was removed from training and used only for testing.

| Held-out family | B0 AUROC | Bexec AUROC | Δ AUROC | B0 AUPRC | Bexec AUPRC | Δ AUPRC |
|---|---:|---:|---:|---:|---:|---:|
| Structural (S) | 0.581 | 0.735 | **+0.153** | 0.223 | 0.568 | **+0.345** |
| Evasive (E) | 0.573 | 0.718 | **+0.145** | 0.147 | 0.461 | **+0.315** |
| Fraud/economic (F) | 0.497 | 0.544 | +0.047 | 0.175 | 0.188 | +0.012 |
| Agent-semantic (A) | 0.493 | 0.527 | +0.034 | 0.140 | 0.234 | +0.094 |

### Red-team interpretation

The AI-specific telemetry signal generalises strongly to unseen structural and evasive families.

It generalises only weakly to unseen economic-fraud and semantic-agent families.

Therefore a defensible financial-cover model must separate:

1. **measurable residual risk** — where historical telemetry supports experience rating;
2. **model uncertainty / hard-to-detect risk** — where an uncertainty or prudential component is needed;
3. **exposure size** — because even an identical probability produces different financial harm at different transaction values.

A single scalar “AI trust score” is not sufficient.

### Current G4 verdict

**PARTIAL PASS**

The incremental-information hypothesis is supported on ACB.

The financial-cover hypothesis itself is still not fully validated because:
- the outcome is a benchmark proxy, not a real claim;
- monetary severity / recovery is incomplete;
- current execution features are observed during or after execution and must therefore be converted into **historical operator-level experience features** before they can legitimately size ex-ante cover;
- external validation on a second independent benchmark is still required.

### Reproducibility

Script committed at:

research/k_agent_cover/validate_incremental_value.mjs

Run:

node research/k_agent_cover/validate_incremental_value.mjs /path/to/agentcommercebench/benchmark/data/v2/test.jsonl

The script uses only Node standard-library APIs and does not require a model API.
