# AgentSure H2 Validation — Legacy Protection vs Agentic Controls

Updated: 2026-12-09

## Research question

**H2:** Are the additional risks of agent-delegated payments insufficiently addressed by existing authentication, fraud detection, chargeback, and consumer-protection systems?

This hypothesis is too broad as a single statement. The red-team result requires splitting it:

- **H2-A — Legacy protection gap:** Traditional unauthorized-transaction / fraud / chargeback frameworks do not always protect a consumer when authority was delegated but the delegate exceeded the intended scope.
- **H2-B — Modern residual-risk gap:** Even after agent-specific controls such as Visa Intelligent Commerce and Mastercard Agent Pay, economically material residual loss remains that should be transferred to insurance.

## Verdict

- **H2-A: PASS**
- **H2-B: OPEN / NOT PROVEN**
- **Overall H2: CONDITIONAL PASS**
- **Insurance necessity: NOT YET PROVEN**

## Evidence supporting H2-A

1. **US consumer-protection analogy**
   - CFPB Regulation E interpretation states that when a consumer furnishes an access device and grants authority to another person, transfers exceeding the granted authority may remain the consumer's liability until authorization is revoked.
   - CFPB credit-card guidance similarly says that giving someone a card may make even a different-purpose use an authorized use.

2. **Card-network dispute rules are reason-code based**
   - Visa fraud disputes for card-absent transactions focus on denial of authorization or participation.
   - Mastercard requires a chargeback right to be available and its requirements to be satisfied; dispute rights are not blanket reimbursement for every unwanted outcome.

3. **Regulators acknowledge an agentic liability gap**
   - Federal Reserve (Sep 2026): agentic commerce changes the authentication question from whether the buyer is authorized to whether the agent is authorized to act for the buyer; liability becomes “who is on the hook if an agent makes the wrong purchase?”
   - BIS (Nov 2026): a transaction can use valid credentials and stay within delegated limits yet still fail to reflect consumer intent.
   - Korea FSC (Dec 1, 2026): human-action-centered electronic-finance and consumer-protection frameworks have limits in covering new AI recommendation/execution services, and the government plans a new AI-agent authority/responsibility framework.

## Red-team evidence against the original H2

### Visa Intelligent Commerce

Visa now provides:
- agent-specific tokenization,
- consumer-authenticated purchase instructions,
- mandate-level controls,
- validation that credential requests and authorization data match authenticated instructions,
- commerce signals for dispute resolution.

Visa rules also require Agentic Payment Providers to use cardholder-defined criteria when purchasing.

This directly attacks the original AgentSure premise that payment networks cannot understand mandates.

### Mastercard Agent Pay

Mastercard's 2026 Trust Framework combines:
- Identity,
- Verifiable Intent,
- Controls,
- Trusted Execution,
- Intelligence,
- Agentic Disputes.

It is explicitly designed to preserve evidence of what the user authorized and to resolve disputes using agentic transaction data.

## Strongest surviving residual-risk candidates

These are hypotheses, not proven loss categories yet:

1. **Semantic-intent mismatch**
   - A structured mandate may satisfy price, merchant, date and category rules while still violating a subjective business or consumer intent such as “for professional work,” “high quality,” or “compatible with our systems.”

2. **Agent/provider execution failure**
   - The network control can be correct while the Agent Provider encodes the instruction incorrectly, sends wrong context, or violates network rules.

3. **Cross-rail risk**
   - B2B agents may use cards, ACH, wire, instant payments or stablecoins. Reversibility and dispute protections differ materially across rails.

4. **Liability allocation and recourse cost**
   - Even with evidence of intent, deciding which actor ultimately bears loss can involve the consumer, enterprise, agent provider, wallet, issuer, merchant and network.

5. **Control-system failure**
   - No preventive control has 100% effectiveness. Whether the remaining failure frequency and severity are large enough for insurance is H3 work.

## Product implication

AgentSure should **not** be framed as:

> “Chargeback cannot handle AI payments, therefore insurance is needed.”

The stronger framing is:

> “Agent-specific payment controls reduce most preventable mandate violations. AgentSure investigates whether the residual loss that remains after these controls is measurable, material, and better transferred through a guarantee/insurance mechanism.”

This makes AgentSure a **control-complementary residual-risk layer**, not a substitute for Visa, Mastercard, authentication, or chargeback.

## Major strategic question raised by H2

Consumer retail may have low severity and strong return/dispute mechanisms.  
B2B delegated payments may be a stronger candidate because:
- transaction values are larger,
- mandates are naturally structured around suppliers, budgets and procurement rules,
- multiple payment rails are used,
- operational errors can create larger financial exposure.

Do not pivot to B2B permanently until H3 compares frequency/severity and economic viability.

## Primary sources reviewed

- Federal Reserve, Christopher J. Waller, “Payments in the Age of AI Agents,” Sep 2026.
- BIS, “Making AI-driven finance work for consumers,” Nov 2026.
- CFPB, Regulation E §§1005.2 and 1005.6; CFPB credit-card unauthorized-use guidance.
- Visa Intelligent Commerce developer documentation and workflows.
- Visa Core Rules and Visa Product and Service Rules, Oct 24, 2026 edition.
- Mastercard, “Trust for agentic commerce,” Sep 2026.
- Mastercard, “Verifiable Intent,” Mar 2026.
- Financial Services Commission of Korea, “AI와 금융이 만드는 새로운 미래,” Dec 1, 2026.
- Korea Electronic Financial Transactions Act, effective Oct 2, 2026.

## Next falsification test

**H3 should not begin by assuming an insurance market exists.**

First estimate whether post-control residual losses have:
- observable frequency,
- non-trivial severity,
- sufficient independence / pooling potential,
- identifiable insured interest and liable party,
- a premium users or enterprises would rationally pay.

If these fail, AgentSure should be narrowed, pivoted, or killed.
