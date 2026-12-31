# ATLAS Business Intelligence
Open **사업 검증** in the main navigation. All input data is saved in browser-local storage and can be exported as JSON or Markdown. No server-side business data or external data transmission is added.
 
- 결과: first-year incremental profit (KRW), lost existing contribution, monthly cohorts, payback, scenarios, ranking of sensitivities, price comparison.
- 숫자 수정: annual unique reach, actual payer fractions, both conversion rates, price, monthly churn, costs, existing contribution displacement, uncertainty.
- 실측 검증: three randomized arms; source, equal observation window, individual pre/post changes and SDs, conversions and renewals. Missing data is unverified. 95% Wilson conversion intervals and large-sample difference-of-means intervals are descriptive; no real-world guarantee. Thresholds are illustrative and must be preregistered with study-specific power and multiplicity design.
- 근거·레드팀: manual evidence register and clear counterarguments. Links and inputs are not independently authenticated.
 
## Calculation
Monthly exposure = annual unique audience / 12. Cohorts lose the input churn fraction each month before new entrants arrive. Existing revenue loss includes active converted payers and remaining exposed non-active payers, without overlap. By default post-churn users fall into the exposed non-active population. Gross minus deductions minus incremental variable costs, customer acquisition, fixed costs, initial cost and existing contribution loss = incremental first-year profit. Include taxes, partner settlement and costs only once. Monthly break-even is an illustrative mature monthly estimate holding exposure at month 12 and allowing replacement acquisition. Price comparison varies conversion with assumed elasticity; it is not evidence. 600 independent triangular scenario draws are deterministic on a fixed seed; their positive fraction is conditional on the assumptions, not a real success probability.
 
All defaults are fictional and editable, not forecasts. No external customer data, no personal identifiers. Actual validation requires authorized aggregate experiments. The existing trading views and API are unchanged.

## Business OS V2
Adds a distinct 36-month cohort forecast capped at a user-defined three-year unique reachable pool.
The new model limits non-subscriber spillover duration, separates subscription-benefit costs,
models annual reach and fixed cost changes, computes NPV, cash deficit and initial funding needs.
Cash is an incremental pre-tax operating proxy, not a GAAP financial statement: no receivables,
working capital, financing, tax, or terminal value. User assumptions, not actual forecasts.
Sensitivity, bounded correlated triangular draws, pricing grid, reverse break-even and cash gap
are conditional on inputs. A research register separates context, estimates, candidate sources,
and user-recorded measurements. Crossref search submits only the explicitly typed public query
and returns bibliographic metadata as candidates, with timeout/failure disclosure; not proof of content.
Research prompt and JSON exchange support independent official-source research.
Competitors are documented separately from inferred differentiation. 
Experiment preregistration records thresholds and outcome/window locally, disallows registration
after arm data entry, and downgrades non-preregistered results to exploratory; it is not a
tamper-proof external registration. Sample-size planning uses normal approximation for
two independent groups, 5% two-sided alpha/80% power, not an adjusted power analysis.
Decision gates are descriptive rules, not expert certification. Operational confirmation is
user-provided. H7 overseas market remains unverified absent independent local study.
Reports, 36-month CSV, validated aggregate experiment CSV and project JSON export/import.
V1 data migrates locally without removing existing fields used in the BI. No confidential data
is sent automatically. Existing trading views are untouched.

V2 also includes an explicit comparable-population sizing funnel whose denominator remains blank
without evidence. It can apply user-confirmed assumptions to the reach and pool ceiling.
Three simultaneous tiers divide a single set of new converters; tier-specific price, churn,
benefit costs and converted existing contribution loss are modeled separately.
Shared costs and non-active displacement are applied once. The model holds base total conversion
fixed; observed cross-tier price elasticity and migration require separate experiments.
