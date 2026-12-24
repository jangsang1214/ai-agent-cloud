# ATLAS Quant Intelligence (v0.3)

Open **퀀트 · 백테스트** in the dashboard. It complements rather than replaces the existing QLD/IONQ and intraday research desk. No execution, automatic signal dispatch or broker credentials are introduced.

## What is implemented

| Module | Implementation |
|---|---|
| Quant backtester | Chronological initial 60% / next 40% evaluation; expanding historical analogs (last 750 eligible bars), next-open entry, horizon close exit, cost, no overlapping positions, close-marked equity drawdown and buy-hold comparison |
| Probability | Up-close and intraday-high target-touch empirical frequencies with Laplace smoothing, 1/5/10 sessions, mean/median and empirical 10th/90th percentiles; no point estimate when there are <25 non-overlapping analogs |
| Market regime | SMA20/SMA50 price trend, benchmark realized volatility and historical volatility rank |
| Adaptive evaluation | Recalculate analogs on new observations; previous resolved forecast bins with >=20 evaluations give a shrunk calibration reference. Compare Brier on the same samples. Browser-local original forecast journal distinguishes retrospective replay from pre-session outcome records |
| Portfolio risk | Fixed-share historical reconstruction on common session dates; concentration, cash weight, annualized volatility, max close drawdown, empirical fifth percentile |
| Catalyst | Source-linked, explicitly marked material events within seven days; deduplicated on instrument/type/ID |
| Options | Put/call volume and OI, OI-weighted IV with coverage, gross unsigned gamma per 1% move if strike/expiry multiplier/gamma/spot supplied; no dealer position inference |
| Order flow | Source-provided aggressor labels (>=90% coverage for imbalance), venue-scope VWAP, supplied bid/ask size imbalance |
| Relative strength | Matched-date benchmark relative performance, liquidity gate, user-selected <=12 symbol query or <=100 imported instruments ranked on comparable date/source/adjustment/benchmark |
| Sentiment | Source-linked short interest, days-to-cover, reported sentiment score and institutional flow fields. No inferred missing values |

## Input contract

The panel's template supplies a top-level JSON object containing a `datasets` array and optional `positions`, `cash`, `events`, `options`, `flow`, `sentiment`.
Each dataset has `symbol`, `source`, `kind` (historical/demo), `currency: "USD"`, `adjustment` (split-adjusted, total-return-adjusted, raw), `authorizedForAnalysis: true`, `benchmarkSymbol`, `bars`, `benchmarkBars`. Bars use Unix ms timestamp, OHLCV and optionally explicit verified NY sessionDate (YYYY-MM-DD) and closed. Supply complete, regular-session daily bars (not intraday); NY date and cutoff are checked but provider/exchange calendar completeness and provenance are input responsibilities. Same-session benchmark dates should be complete. Demo data is never persisted as a real forecast. The existing Yahoo EOD adapter may be unavailable; the app never silently substitutes synthetic data for it.

Optional:
- `positions: [{symbol,shares}]`, `cash`: protected/account cash should be provided explicitly in USD; no personal portfolio stored in repository.
- `events: [{symbol,kind,id,url,publishedAt,headline,material:true}]`: kind matches trading desk material event types, HTTPS URL and ISO publication time. Manually sourced/imported, not automatically fetched or independently verified.
- `options: {symbol,url,asOf,authorizedForAnalysis:true,scope,underlyingPrice,chain:[{type:"call"|"put",expiry:"YYYY-MM-DD",strike,volume,openInterest,iv,gamma,multiplier}]}`. IV is decimal; gamma is per-dollar underlying move; optional gamma and multiplier use actual contract terms. Distinct call/put strike-expiry entries only, no mixed roots or adjusted deliverables unless normalized. Gross unsigned gamma is not dealer net exposure.
- `flow: {symbol,url,asOf,start,authorizedForAnalysis:true,venue,sideMethod:"feed-aggressor"|"unknown",trades:[{timestamp,price,size,side:"buy"|"sell"}],quote:{timestamp,bid,ask,bidSize,askSize}}`. Only eligible corrected trade prints; timestamps Unix ms, asOf/start ISO dates, scope supplied by authorized data owner. Unclassified trades retained in coverage; no tick-rule proxy for direction.
- `sentiment: {symbol,url,asOf,authorizedForAnalysis:true,shortInterestPct,priorShortInterestPct,daysToCover,newsSentiment,institutionalNetShares}`. Use reported values with matching units/scope; newsSentiment in [-1,1], not an inferred score.

## Model and limitations

Features (fixed scales): 1/5/20-session returns, SMA20 gap, RSI14, realized volatility, RVOL20, optionally benchmark 5-session return and matched relative strength. Euclidean feature distance plus market regime mismatch penalty; choose at most 50 nearest non-overlapping historical outcome windows, if >=25. Only labels resolved at or before signal date are included. Results are empirical research estimates, not calibrated guarantees; overlap of feature windows, regime changes, data quality and small samples limit inference. The calibration reference uses only earlier resolved evaluation records; parameters are not automatically optimized. A repeated evaluation of user-selected parameters can overfit the test sample. A separate untouched time-period/instrument evaluation remains necessary before claiming accuracy or a tradable edge.

Forecast return/target labels are close-to-close / next-session highs; simulated trades begin at next open and exit at close, so forecast accuracy and actual trade P&L differ. Reported transaction-cost assumption is symmetric half round-trip each side. No stop-loss fill assumption. Daily close mark-to-market can understate intraday drawdowns. Profit factor uses sum of per-trade percentage gains/losses. Taxes, FX, stock splits/delistings and corporate-action revisions require explicit data treatment. Current selected universe can introduce survivorship bias. Portfolio reconstruction assumes unchanged holdings and cash, not historical actual trades. Historical adjusted data may be revised; actual open orders and risk are never implied.

## Data connection

Manual daily API lookup supports up to 500 sessions from the preexisting unofficial Yahoo adapter with provider adjustment metadata. Batch lookup is user-triggered and bounded to 12 tickers, not full-market real-time scanning. No bulk market ingestion, options/news/flow provider, or background alert service is connected by this update. Independently confirm data permissions before production deployment or automated/bulk use.

## Validation

Run `npm run check` (30 tests plus production build). Fixtures are explicitly synthetic; they verify algorithm correctness and guardrails, not profitability or real-market forecast accuracy. The existing stored QLD historical 15m snapshot was separately checked in the research engine, and correctly remains historical with VP unavailable. No market-data file, personal position or credentials are committed.

**v0.4 update:** See [DATA_CONNECTIONS.md](DATA_CONNECTIONS.md) for server-side provider adapters, key/entitlement switches and the separate Data Connections center. Configured does not mean verified; no feed is automatically classified as material or used for live entry.
