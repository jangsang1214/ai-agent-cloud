# AgentSure — H1 to H4 Full Validation & Red-Team Report

Updated: 2026-12-14  
Project: DB Insurance & Finance Competition 2027  
Status: **PIVOT REQUIRED — original broad AgentSure should not be submitted unchanged**

---

## 0. Executive verdict

The original thesis was:

> AI agents can make bad purchases → existing payment protection is insufficient → AgentSure should prevent and insure those losses.

After repeated red-team testing, this is **too broad and no longer sufficiently differentiated**.

The strongest surviving thesis is:

> **After agent-specific identity, mandate, intent and payment controls are applied, measure the remaining B2B delegated-execution risk and transfer only the economically material tail through a mandate-based guarantee / insurance layer.**

This is a narrower proposition. It must still be empirically calibrated before submission.

### Current hypothesis status

| Hypothesis | Result | What survived |
|---|---|---|
| H1: Delegated agent payments introduce additional risk | PASS | intent, authority and accountability add a new risk layer |
| H2: Existing payment protection is insufficient | CONDITIONAL PASS | legacy protection has gaps, but modern agentic controls close much of them |
| H3: Agent risk can be measured and priced | PARTIAL | relative risk can be measured; insurance-grade frequency/severity cannot yet be calibrated |
| H4: Prevention + insurance is economically superior | REFORMULATED | insurance does not reduce aggregate loss; it transfers residual risk and is useful only under specific economic conditions |

---

# H1 — Does delegated agent commerce create a distinct risk?

## Null / red-team hypothesis

There is no distinct risk. An AI agent is merely another interface; ordinary authentication and payment controls are sufficient.

## Evidence

### Federal Reserve
The Federal Reserve distinguishes agent-assisted from agent-delegated commerce. In delegated commerce the buyer grants the agent authority to shop and pay autonomously. The Fed identifies authentication, liability and fraud as key barriers and explicitly asks who bears the loss when an agent makes the wrong purchase.

Source:  
https://www.federalreserve.gov/newsevents/speech/waller20260928a.htm

### BIS
BIS states that even a transaction using valid credentials and staying inside delegated limits may fail to reflect the consumer's actual intent. It calls for identity, consent, authorisation, traceability and clear accountability.

Source:  
https://www.bis.org/speeches/20261109-making-ai-driven-finance-work-consumers

### Korea FSC
Korea's Financial Services Commission states that human-action-centered electronic-finance and consumer-protection frameworks have limitations in covering AI recommendation and execution. It is developing common rules for agent identity, delegated authority, transaction-condition verification and transaction history.

Source:  
https://m.korea.kr/briefing/pressReleaseView.do?newsId=156791777

## H1 result

**PASS**

A delegated AI payment changes the core question from only:

> “Was the payer authenticated?”

to also:

> “Was this agent authorized to perform this exact economic action, under this mandate, and did the outcome reflect the principal's intent?”

That additional delegation layer is real and independently recognised by regulators and payment networks.

---

# H2 — Are existing protections insufficient?

The original H2 had to be split.

## H2-A — Legacy payment-protection gap

Traditional fraud and unauthorised-transaction frameworks do not necessarily treat every unwanted agent purchase as unauthorised, especially when the user actually delegated payment authority.

**Result: PASS**

## H2-B — Modern agent-control residual-risk gap

The stronger red-team asks whether meaningful residual loss remains **after** modern controls.

### Visa Intelligent Commerce

Visa Intelligent Commerce already supports:
- agent validation,
- tokenised credentials,
- consumer-approved purchase instructions,
- mandate-level controls,
- network-level validation and visibility.

Sources:  
https://developer.visa.com/docs/visa-intelligent-commerce  
https://developer.visa.com/docs/visa-intelligent-commerce/workflows

### Mastercard Agent Pay / Verifiable Intent

Mastercard's framework is built around identity, intent, controls, trusted execution and intelligence. Verifiable Intent creates a tamper-resistant record of what the user authorised.

Source:  
https://www.mastercard.com/global/en/news-and-trends/stories/2026/verifiable-intent.html

### Residual risk still exists conceptually

BIS explicitly notes that a transaction can satisfy valid credentials and delegated limits yet still fail to match consumer intent.

This means semantic-intent mismatch can survive structured controls.

### But materiality is not proven

No public dataset currently establishes the **post-control monetary loss frequency and severity** for agent-delegated payments at insurance-grade credibility.

## H2 result

**CONDITIONAL PASS**

Legacy chargeback is not enough as a thesis.  
The research must focus on **post-control residual risk**, not the absence of controls.

---

# H3 — Can the residual risk be measured and priced?

H3 also requires two levels.

## H3-A — Can relative agent risk be measured?

### Visa Agentic Commerce Benchmark

Visa tested 22 AI models from 12 labs across 15 realistic shopping challenges.

Key results:
- overall pass rate: 57.2%
- best models: 82.2%
- worst: 28.9%
- only 34.2% of scenario/model combinations passed all three repeated attempts
- 54% of failed runs still ended with the AI making a purchase

The benchmark therefore demonstrates:
1. agent performance is observable,
2. model risk is heterogeneous,
3. information elicitation quality is associated with outcomes,
4. bad-purchase outcomes can be operationalised.

Source:  
https://usa.visa.com/about-visa/newsroom/press-releases.releaseId.22936.html

**Important:** 42.8% benchmark failure is **not** a real-world insurance loss rate.

A simple benchmark-derived quantity is:
42.8% failure × 54% purchase-on-failure ≈ 23.1% of test attempts that both failed and still purchased.

That is a **task-performance proxy only**, not a claims-frequency estimate.

### Data features already exist

Potential rating variables are observable in current payment architecture:
- agent identity,
- model/provider/version,
- purchase instruction,
- mandate scope,
- merchant,
- amount,
- category,
- user confirmation,
- reversibility,
- transaction outcome,
- dispute/refund/claim outcome.

### Munich Re precedent

Munich Re's aiSure approach demonstrates that AI performance risk can in principle be underwritten by evaluating development pipelines and historical performance and deriving a risk estimator.

Source:  
https://www.munichre.com/en/solutions/for-industry-clients/insure-ai/faq.html

## H3-A result

**PASS — relative risk measurement is feasible.**

---

## H3-B — Can absolute insurance frequency and severity be calibrated now?

### Strong counterevidence

The market is still early.

The Federal Reserve and IMF both describe agentic payments as an emerging / early-stage market.

Current live deployments also limit exposure:

- Visa's BILL/Billtrust B2B pilot executes invoice payments that the buyer has already approved; the agent is not making the payment decision.
- Crossmint's latest transaction data shows many consumer users still reconfirm purchases. Only about 15% of observed checkouts involved the agent placing the order itself, and most observed orders were everyday purchases of $50 or less.

Sources:  
https://corporate.visa.com/en/sites/visa-perspectives/newsroom/visa-bill-billtrust-launch-pilot.html  
https://www.crossmint.com/agentic-commerce-hub/reports/where-agents-shop

### Insurance-industry evidence

Allianz reports that confirmed AI-related claims remain low relative to major commercial loss drivers and that AI involvement is difficult to identify, quantify and attribute.

Source:  
https://commercial.allianz.com/news-and-insights/reports/artificial-intelligence.html

## H3-B result

**NOT PROVEN**

We currently lack:
- credible post-control agent-payment claims history,
- stable exposure units,
- severity distributions,
- recovery / reversal rates,
- correlation / accumulation estimates,
- enough observations for robust actuarial credibility.

Therefore no submission should present a real AgentSure premium as empirically validated.

---

# H4 — Does adding insurance create economic value?

## Original H4 was conceptually wrong

The earlier model assumed:

> adding AgentSure → expected total loss falls.

That is false.

Insurance does not make the underlying accident disappear.

### Correct decomposition

Let:

- L = gross residual loss after prevention
- I = insurance payment
- P = premium
- R = loss retained by insured

Then:

> L = I + R

Ignoring insurer expenses and capital, insurance **redistributes** L.

For the policyholder:

> Expected insured cost = premium + expected retained loss

The premium normally exceeds expected insurance payout because it must also fund:
- operating expenses,
- risk load / capital cost,
- profit / contingency.

So insurance is not justified by lowering arithmetic expected loss.

## Where insurance creates value

Insurance can still be economically rational when pooling and diversification let an insurer absorb volatility more efficiently than one buyer or firm can.

OECD describes risk pooling and diversification as the core economics of private insurance: a pooled insurer may hold less reserve per exposure than each business would need to retain individually.

Source:  
https://www.oecd.org/en/publications/financial-protection-against-catastrophic-risks_32a3acd7-en/full-report/a-framework-for-examining-government-supported-financial-protection-to-respond-to-large-scale-catastrophes_3e3d1002.html

A more defensible decision condition is:

> Buy insurance when  
> **premium loading + friction < capital relief + liquidity value + volatility reduction + recovery / claims-service value**

after preventive controls have already removed cost-effective avoidable risk.

## Retail vs B2B

### Current consumer retail
Weak target today.

Crossmint reports:
- more than half of checkouts end with another human confirmation,
- only ~15% are agent-placed orders,
- most orders are $50 or less.

For small, reversible purchases, refund, platform guarantees, merchant return policy or self-retention can be cheaper than separate insurance.

### Current B2B execution
Also not yet ideal.

Visa's live B2B pilot only executes already approved invoice payments. The agent is not autonomously deciding what to buy.

That reduces the exact risk AgentSure originally wanted to insure.

### Future B2B autonomous procurement
Strongest candidate.

The Federal Reserve notes that B2B agentic commerce has:
- higher transaction values,
- explicit supplier/budget rules,
- multiple payment rails,
- larger financial exposure from agent error.

This produces the best candidate structure for a mandate-based risk-transfer product if autonomous procurement expands.

## H4 result

**REFORMULATED / CONDITIONAL**

Insurance can be economically meaningful **only** for a residual risk pool that is:
1. measurable,
2. sufficiently severe,
3. not too correlated,
4. difficult or costly to self-insure,
5. cheaper to pool than retain.

That has not yet been empirically demonstrated for current consumer agent shopping.

---

# Critical competitor red-team

## Harbor × Crossmint

On 15 October 2026, Harbor and Crossmint announced insurance for AI agents using Crossmint Agent Checkouts.

The product concept explicitly covers cases such as:
- wrong item,
- wrong quantity,
- fake store.

Harbor says it audits agents, monitors transaction data, and insures what remains after controls.

Source:  
https://harbor.ai/blog/crossmint-harbor-agentic-payments-insurance

This is extremely close to the original AgentSure architecture.

Harbor's broader company proposition is also:

> measure agent risk → block rule-breaking decisions → insure what remains.

Source:  
https://harbor.ai/blog/seed-announcement

## Implication

AgentSure cannot claim:
- “first insurance for AI-agent bad purchases,”
- “nobody insures post-control agent mistakes,”
- or global novelty in the basic prevention + residual-risk insurance architecture.

This materially reduces the original novelty score.

However, it simultaneously provides **market validation** that insurers / insurtechs view agent errors as potentially insurable.

---

# Current-market red-team

## Crossmint real transaction data

Crossmint reported tens of thousands of agent shopping runs across 1,300+ stores between September and 10 December 2026.

Important facts:
- shoppers grew 35× from September to November,
- 55% of checkouts asked the user to reconfirm,
- 15% involved the agent placing the order autonomously,
- most orders were $50 or less.

Source:  
https://www.crossmint.com/agentic-commerce-hub/reports/where-agents-shop

Conclusion:

> adoption is real, but fully autonomous high-value consumer exposure is not yet the dominant observed pattern.

---

# DB Competition implications

The 17th DB Insurance & Finance Competition scores:
- Practicality: 40
- Creativity: 30
- Logic: 30

Source:  
https://www.dbifc.co.kr/fec/fecInfo/handbook

The original AgentSure has now weakened on **Creativity** because a highly similar real product exists.

The project can recover by raising **Practicality + Logic** and creating a sharper research contribution.

---

# Recommended pivot

## Working title

**AgentSure-B2B**
### A mandate-based dynamic guarantee model for residual losses in autonomous B2B procurement

Korean:
**AI 에이전트 자율구매의 잔여위험을 위한 권한기반 동적 보증모형**

## Core contribution

Do not compete with Harbor on the vague claim “we insure AI agents.”

Instead research:

1. **Mandate Compliance Score**
   - How far did actual execution deviate from the enterprise mandate?

2. **Post-control residual risk**
   - Measure only losses that survive identity, intent, amount, supplier and human-confirmation controls.

3. **B2B cross-rail risk**
   - Card / ACH / wire / instant-pay rails have different reversibility and dispute characteristics.

4. **Dynamic guarantee / surety structure**
   - Identify principal, obligee, insurer/guarantor and recourse rights explicitly.

5. **Korean regulatory integration**
   - Link the design to FSC's AI-agent payment testbed, K-Agent protocol and emerging responsibility framework.

6. **Actuarial discipline**
   - No fake premium.
   - Use benchmark + proxy + pilot data.
   - Clearly distinguish EMPIRICAL / PROXY / ASSUMED parameters.

---

# Data plan required to turn H3/H4 into full PASS

Minimum dataset fields:

### Exposure
- transaction_id
- business / user
- agent provider
- model/version
- payment rail
- amount
- merchant / supplier
- category

### Mandate
- approved supplier
- amount ceiling
- time window
- category restriction
- quantity restriction
- human confirmation rule
- reversibility requirement

### Execution
- selected item/service
- actual amount
- actual supplier
- agent confidence
- tool calls
- policy checks
- step-up authentication
- override

### Outcome
- mandate compliant yes/no
- intent mismatch yes/no
- refund/reversal
- dispute
- direct monetary loss
- indirect operational loss
- recovered amount
- responsible party
- claim amount

---

# Model strategy

Until adequate claims data exists:

### Stage 1 — interpretable score
Use transparent rule / logistic / Bayesian models.

### Stage 2 — frequency model
Estimate post-control claim count using Poisson or negative-binomial only when exposure data exists.

### Stage 3 — severity model
Fit lognormal / gamma / heavy-tail distributions only after enough monetary-loss observations exist.

### Stage 4 — aggregate loss
Monte Carlo:
1. draw annual incident count,
2. draw claim severity,
3. apply deductible / limit / recovery,
4. estimate expected payout and tail loss.

### Stage 5 — economic comparison
Compare:
- prevention only,
- prevention + platform guarantee,
- prevention + self-insurance,
- prevention + external insurance / surety.

Primary metric is not “which has the lowest simulated loss.”

It is:

> **which structure achieves the desired protection level at the lowest risk-adjusted total cost?**

---

# Kill criteria

The pivoted project must be abandoned or materially changed if any of the following occur:

1. modern mandate controls eliminate almost all economically meaningful residual loss;
2. residual loss is overwhelmingly refundable / reversible;
3. agent providers contractually absorb almost all losses at lower cost;
4. loss events are too correlated to pool;
5. frequency/severity cannot be measured even with pilot data;
6. required premium exceeds enterprise willingness to pay;
7. the proposed Korean structure is not meaningfully different from existing Harbor / AI-insurance products.

---

# Final current verdict

### What is proven

- delegated agent payments create distinct authority / intent risk;
- regulators and networks treat this as a real problem;
- agent performance risk can be measured comparatively;
- AI risk can be insured in principle;
- actual insurance for agentic bad purchases has already appeared.

### What is not proven

- insurance-grade residual-loss frequency;
- severity distribution;
- profitable loss ratio;
- willingness to pay;
- superiority to platform guarantee / self-insurance;
- independent originality of the original AgentSure concept.

### Therefore

**Do not submit original AgentSure.**

Proceed only with a narrower, evidence-driven **B2B mandate guarantee / residual-risk model**, and make H3/H4 empirical validation the main contribution rather than claiming novelty from “AI insurance” itself.
