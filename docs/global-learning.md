# ATLAS global equity research lab

Research only — not a forecast service, order engine, model fine-tuning, or exhaustive world-stock dataset. The bundled JSON contains only derived, non-reconstructable aggregate metrics and model parameters, not raw market data.

## Initial verified sample

Data source: [Market History terms §5](https://getmarkethistory.com/docs/terms), [dataset definitions](https://getmarkethistory.com/docs/datasets), [free preview limits](https://getmarkethistory.com/docs/quickstart). No paid API, scraping, bulk endpoint, or metering bypass. The free documented previews supplied the actual daily rows for the selected instruments:

- US consolidated tape (USD, regular session): ETN, GOOGL, CEG, PWR, UNH (100 rows each); IONQ (499 rows).
- NSE cash equities (INR): RELIANCE, TCS, INFY, HDFCBANK (100 per instrument, latest Nov 27).
- MOEX main stock board (RUB): SBER, GAZP, LKOH (99 per instrument after dropping local Dec 5 to keep a common Dec 4 as-of). MOEX trade_count is not supplied by this source; exchange traded-share volume is used, not quoted volume.
- Dates are the provider exchange session labels, not naive UTC dates (India dataset is an official daily file at midnight UTC). Validate source symbol identities, gap flags, exact dates, OHLC bounds, volume, and duplicate dates. Raw close is not dividend-adjusted. Source and license metadata must be verified by the importer, not inferred by the software.
- 1,696 rows; selected 13 equities from 3 markets. Not the entire equity population of any market. US ETFs QLD, QQQ and SPY are not equities for this experiment. Global SWFX stock CFD prices are explicitly excluded, rather than presented as local exchange trades.
- Chronological split chosen before fitting: target date at or before 2026-10-15 for training; feature date strictly after 2026-10-15 for validation; common as-of 2026-12-04. No cutoff-crossing labels. IONQ has longer history than other instruments; each eligible instrument receives equal total training weight.
- Fixed L2 logistic regression; 1/5/20-day log returns, volatility of 20 trailing close changes, log ratio to previous 20 days' mean volume, current high/low log range. Training-only weighted standardization. At least 25 training samples per instrument, at least two instruments, 80 train and 40 test rows. No test-informed eligibility, tuning or cross-validation; no arbitrary probability-superiority claims.
- Baseline is prior positive-return fraction learned only from prior training observations. Market-specific baseline is learned from training observations in that market. Evaluation measures sample-weighted accuracy and Brier score, not realized portfolio returns. Flat closes are labeled non-up. Large suspected split/gap breaks are excluded; smaller splits, dividends, suspensions, missing sessions and corrections remain possible. A genuine large overnight event can also be excluded. Selected survivors, unequal time spans and correlated observations limit validity. Never infer unseen markets. No automatically generated orders/signals, no production trading integration.

## Add any licensed market

Use local JSON, no data upload in browser, or offline command:

```sh
node scripts/train-global.mjs /private/authorized-equity-data.json 2026-10-15 2026-12-04 /private/derived-report.json
```

JSON root: `{"schema":"atlas-equity-daily-v1","series":[...]}`. Each series contains market ISO 2 letters, exchange, symbol, currency ISO 3 letters, kind "equity", priceBasis "exchange-traded", adjustment "raw" or "split-adjusted", source, license, bars. Each bar has date YYYY-MM-DD (completed exchange session), numeric open/high/low/close/volume. Use one series per instrument/exchange, unique dates, consistent native currency, no future rows or CFDs, no raw secrets in repository. Browser accepts up to 40MB and 250,000 bars; CLI currently also caps at 250,000 for memory. For worldwide volumes, a licensed bulk source, point-in-time security master, corporate action/suspension and trading calendar data, secure storage, chunked computation and larger multi-period/out-of-sample tests are needed. Browser previews only derive a local model for that imported dataset; no automatic retention of raw data. No quota purchase or paid source is integrated. 
