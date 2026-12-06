# ATLAS Research & Validation Intelligence

## DB 2027 / AgentSure

This branch adds a competition research layer without changing the existing Trading Intelligence.

### Modules

- Overview: validation status and critical issues
- Evidence Agent: claim/source/evidence-strength ledger
- Risk Agent: Agent Mandate Risk Score (AMRS)
- Simulation Agent: five control scenarios with DEMO assumptions
- Insurance Agent: frequency/severity indicative premium and loss-ratio calculator
- Red Team Agent: objections, defense scores and missing evidence
- Judge Agent: internal DB competition scoring framework
- Compare: competing project ideas

### Important

All simulation and premium values are marked as research/demo assumptions until empirical proxy datasets are connected. They must not be presented as observed market facts.

### Next data connections

1. IMF/BIS/Fed/Visa/Mastercard source corpus
2. Chargeback/fraud/duplicate-payment/account-takeover proxy datasets
3. Korean legal and regulatory mapping
4. Monte Carlo calibration and sensitivity analysis
5. Exportable evidence ledger for the final PPT


## Build validation

The feature branch is verified by `.github/workflows/research-lab-ci.yml` using `npm run check`.
