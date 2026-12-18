# ATLAS Trading OS

Research-driven U.S. equities decision dashboard.

ATLAS combines multiple independent strategy engines instead of forcing every stock into one universal score:

- Market regime
- Short-term mean reversion
- Cross-sectional momentum
- Industry momentum
- Earnings / catalyst drift
- Value + quality
- Earnings quality
- Liquidity filters
- Portfolio risk

## Current status

`v0.2` has moved beyond hand-entered strategy scores.

The app now includes:

- Reproducible OHLCV demo series for forward UI testing
- SMA / RSI / ATR / realized volatility / volume ratio calculations
- 25-day moving-average deviation and historical deviation percentile
- 20/60-day returns and benchmark-relative strength
- Market-regime scoring
- Strategy routing and bounded 0–100 component scores
- Candidate ranking
- RED / GREEN / BLUE / YELLOW / PURPLE setup states
- Risk-mode switching
- Dynamic ATR-based entry / invalidation / target plans
- Portfolio allocation sandbox
- Data-driven hold-vs-switch comparison
- DEMO ↔ LIVE technical-data switch in the dashboard
- Server-side Massive market-data adapter
- Active U.S. ticker-universe endpoint
- Full-market grouped daily OHLCV endpoint
- Node tests and GitHub Actions CI

The dashboard defaults to synthetic demo OHLCV so the UI is deterministic and does not pretend stale values are live prices.

## Run locally

```bash
npm install
npm test
npm run dev
```

## Connect real U.S. market data (v0.4)

Open **데이터 연결** to view per-feed configuration and actual query results.

Use the server-only variables in `.env.example`. On a private deployment with confirmed data rights, set `ATLAS_LICENSED_DATA=true` to use the documented keyless Market History daily API. Massive supplemental feeds require `MASSIVE_API_KEY` (and an explicit `ATLAS_DAILY_PROVIDER=massive` override for its daily bars). Configure `SEC_USER_AGENT` with a real contact. US Treasury and BLS public series need no API key. Optional paid-entitlement endpoints remain disabled by default; no subscription is purchased. The existing unofficial Yahoo endpoint is opt-in, rather than a silent fallback.

See [DATA_CONNECTIONS.md](docs/DATA_CONNECTIONS.md) for details, coverage, conditions, API routes, and validation. The existing daily price engines use the same route; raw supplemental data is available separately.

## Architecture

```text
Market data
   ↓
Indicators
   ↓
Market regime
   ↓
Independent strategy engines
   ↓
Strategy router
   ↓
Risk-adjusted ranking
   ↓
State machine (RED/GREEN/BLUE/YELLOW/PURPLE)
   ↓
Decision dashboard
```

The price-data provider is intentionally separated from the strategy engine. Replacing demo bars with live Massive bars does not change indicator or scoring code.

## Live-mode honesty

The current LIVE mode makes **price/volume technical factors live**. Catalyst, Quality and Value are deliberately set to neutral placeholders until their point-in-time data adapters are implemented. ATLAS should never label stale qualitative scores as live information.

## Next milestones

1. Persist 60–250 trading days of grouped U.S. market bars for full-universe scanning.
2. Add median dollar-volume and price/history liquidity gates.
3. Add point-in-time fundamentals, earnings dates, guidance and estimate revisions.
4. Add catalyst/news normalization with source timestamps.
5. Add historical backtesting with transaction costs, slippage, delisted securities and look-ahead controls.
6. Add paper-trading forward tests before any broker execution integration.

See `docs/DATA_PIPELINE.md` for the full-market ingestion design.

## Principle

A good company, a good setup, and a good entry price are three different questions. ATLAS keeps them separate.

> This project is a research and decision-support tool. It does not guarantee investment returns.

## QLD · IONQ · Day Trading research desk

The dashboard has a read-only research panel: separate QLD and IONQ lenses, a
day-trading view for U.S. tickers, and delayed/daily price lookup. For intraday
structure and true, venue-scoped VWAP and volume profile, use an authorized
structured snapshot. See [research desk data contract](docs/RESEARCH_SKILLS.md).
No live subscription, financial account, or broker execution is enabled here.

The expanded desk also includes six-symbol material-event review and browser-local deduplication, QLD price-level and leverage scenarios, IONQ reported growth/guidance/cash/dilution ratios, daily technical context, and a USD position-risk calculator. See [supplemental analytics](docs/TRADING_DESK.md).

## Quant Intelligence v0.3

Open the dashboard's **퀀트 · 백테스트** section for historical-analog probability, chronological backtesting, forecast calibration/journal, bounded ticker scanning and portfolio risk. Source-qualified catalyst, options, order-flow and sentiment snapshots can also be imported. See [model, inputs and limitations](docs/QUANT_INTELLIGENCE.md). These are research estimates, not investment return guarantees or automated order signals.

### 글로벌 주식 연구 모델

글로벌 주식 학습 센터는 실제 거래소 주식 일봉의 표본 학습/시간순 검증을 보여줍니다. 전 세계 전체 학습이나 매매 신호가 아닙니다. 이용권한 있는 JSON을 브라우저 내 또는 오프라인 CLI에서 추가 학습할 수 있습니다. [방법과 한계](docs/global-learning.md)를 확인하세요.
