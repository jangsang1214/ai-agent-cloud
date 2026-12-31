# ATLAS read-only research desk

The desk combines four workflows: source verification for U.S. stocks,
confirmed intraday structure, macro/company/flow/bull/bear/risk evidence review,
and conditional risk planning. No claims of separate agents, automated source
verification, real-time access, institutional flows, automatic alerts, or orders
are made. No estimates stand in for missing inputs.

## Use
- **QLD** checks QQQ as its benchmark and discusses daily leverage, path
  dependence, gaps, rates, Fed, employment, inflation, and semiconductor
  context. **IONQ** uses QTUM for relative strength and routes the user to IR,
  SEC and macro sources; separately verify guidance, cash burn, runway,
  dilution, valuation, and bookings vs. recognized revenues. **Day trading**
  accepts an instrument and expects QQQ for the benchmark.
- **실제 일봉 조회** uses the existing Yahoo daily adapter with a benchmark and
  confirms pivots/OTE from observed daily bars. Daily bars are explicitly not
  a current quote; provider coverage, delay and availability can vary.
- **장중 데이터 JSON** analyzes a local authorized snapshot; it is not sent to a
  server. Before export, verify actual time and session with the provider, and
  use only licensed/authorized inputs. Imported evidence notes are user-
  supplied and attributed; a valid URL does not independently verify its claim.
- Active setups are long-side and conditional. Bearish structure can flag
  re-evaluation but does not produce short orders. Evidence by role is
  shown separately, and absent sources are surfaced. Risk sizing is an
  illustration using confirmed available cash, reserve, risk cap and slippage.

## Snapshot contract
Numbers are numeric JSON values. All times are Unix epoch milliseconds. Bar
time is its **start**; set closed to true only for completed bars. Use coherent
raw or split-adjusted prices throughout. A representative shape (empty data
intentionally cannot produce a signal):

```json
{
  "symbol": "QLD",
  "exchange": "NYSE Arca",
  "instrumentCurrency": "USD",
  "source": "Authorized data provider",
  "adjustment": "raw",
  "authorizedForAnalysis": true,
  "asOf": 1796397300000,
  "delayMinutes": 0,
  "session": "regular",
  "sessionScheduleVerified": true,
  "timeframe": "5m",
  "benchmarkSymbol": "QQQ",
  "bars": [],
  "hourlyBars": [],
  "benchmarkBars": [],
  "trades": [],
  "binWidth": 0.10,
  "tradeCoverage": "complete",
  "tradeVenue": "Provider's actual venue coverage",
  "tradeFiltering": "eligible-corrected",
  "tradeAdjustment": "raw",
  "tradeStart": 1796394600000,
  "tradeEnd": 1796397300000,
  "evidence": []
}
```

- Bar: `timestamp, open, high, low, close, volume, closed`. Supported short
  timeframes: 5m/15m; hourlyBars use 1h. Session: pre/regular/post/overnight
  in New York time. Verify the holiday and early-close calendar outside the
  app; standard intervals alone do not establish venue trading hours.
- Trade: `timestamp, price, size`. Set complete only for full eligible
  coverage from session open through the last completed bar, after corrections
  and excluding off-session prints. Validate venue coverage with the provider.
  Ties choose the lower price. Point of Control is the max-volume bin;
  the 70% area grows toward the larger adjacent volume. VAH/VAL are upper/
  lower edges; HVN/LVN are strict local peaks/troughs in traded bins.
  VWAP is price times size over actual shares from the same prints.
- Note: `role, note, url, publishedAt`, optionally `material, eventAt`.
  Allowlisted primary domains include SEC, IonQ, ProShares, Fed, FRED, Treasury,
  BEA and BLS. Roles: macro, fundamentals, flow, bull, bear, risk.
- Prior 20 sessions must contain matching contiguous bars from session start
  through the same elapsed time, for relative volume. Benchmarks require
  matched start/end time. Current data, a closed-bar sweep/break/retest chain,
  hourly confluence, true VWAP, relative strength, source notes and sufficient
  reward/risk are required for the desk's conditional long scenario.
- Pivots require two bars on each side. OTE uses 62–79%; 70.5% is its center.
  The structure label distinguishes wick sweeps from close breaks and first
  identifies the previous trend before calling a break BOS or MSS. Historical
  inputs are useful for review but never get a current entry label.
