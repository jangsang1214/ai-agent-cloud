# ATLAS Business Intelligence
Open **사업 검증** in the main navigation. All input data is saved in browser-local storage and can be exported as JSON or Markdown. No server-side business data or external data transmission is added.
 
- 결과: first-year incremental profit (KRW), lost existing contribution, monthly cohorts, payback, scenarios, ranking of sensitivities, price comparison.
- 숫자 수정: annual unique reach, actual payer fractions, both conversion rates, price, monthly churn, costs, existing contribution displacement, uncertainty.
- 실측 검증: three randomized arms; source, equal observation window, individual pre/post changes and SDs, conversions and renewals. Missing data is unverified. 95% Wilson conversion intervals and large-sample difference-of-means intervals are descriptive; no real-world guarantee. Thresholds are illustrative and must be preregistered with study-specific power and multiplicity design.
- 근거·레드팀: manual evidence register and clear counterarguments. Links and inputs are not independently authenticated.
 
## Calculation
Monthly exposure = annual unique audience / 12. Cohorts lose the input churn fraction each month before new entrants arrive. Existing revenue loss includes active converted payers and remaining exposed non-active payers, without overlap. By default post-churn users fall into the exposed non-active population. Gross minus deductions minus incremental variable costs, customer acquisition, fixed costs, initial cost and existing contribution loss = incremental first-year profit. Include taxes, partner settlement and costs only once. Monthly break-even is an illustrative mature monthly estimate holding exposure at month 12 and allowing replacement acquisition. Price comparison varies conversion with assumed elasticity; it is not evidence. 600 independent triangular scenario draws are deterministic on a fixed seed; their positive fraction is conditional on the assumptions, not a real success probability.
 
All defaults are fictional and editable, not forecasts. No external customer data, no personal identifiers. Actual validation requires authorized aggregate experiments. The existing trading views and API are unchanged.
