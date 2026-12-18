# ATLAS v0.4 — read-only data connections

The Data Connections center distinguishes **configured**, **received**, **empty**, and **failed**. A configured endpoint is not a successful live request. No data is generated to hide failures.

## Configure privately

Use environment variables on the server (or a private local `.env`), never in VITE_ variables or source control. Verify the license and that your deployment is access-protected before enabling licensed data. Individual-plan data is not intended for unrestricted public redistribution. No purchases or new subscriptions are performed by these settings.

| Setting | Purpose |
| --- | --- |
| MASSIVE_API_KEY | Existing Massive/Polygon credential |
| ATLAS_LICENSED_DATA=true | Enable licensed Massive data on private deployment |
| SEC_USER_AGENT | Your actual name/organization and contact email for EDGAR fair access |
| ATLAS_YAHOO_ALLOWED=true | Optional legacy unofficial Yahoo endpoint only if authorized; do not treat as a supported commercial API |
| ATLAS_ENABLE_OPTIONS=true | Only if existing subscription includes option-chain snapshot |
| ATLAS_ENABLE_TRADES=true | Only if existing subscription includes stock trade ticks |
| ATLAS_ENABLE_QUOTES=true | Only if existing subscription includes stock quotes |

Massive is preferred when explicitly enabled; errors are not silently replaced with another provider. The legacy Yahoo adapter is off by default pending permission. Existing protected batch endpoints still need ATLAS_BATCH_TOKEN. Free-tier API budget is best-effort 5 upstream calls per minute per runtime instance; serverless instances do not share state, so provider rate limits remain authoritative. All data calls are on-demand and locally cached; no unbounded polling or full-market background collection. The prior batch scanner may hit free-tier limits and report partial/failure. Do not raise limits without account entitlement.

## Available request routes

`GET /api/data?kind=status` reports configuration; per-instance checks are not durable. The browser records the actual result of its individual request. `GET /api/bars?symbol=IONQ&days=220` serves the existing daily technical and quant engines.

| kind | Source | Notes |
| --- | --- | --- |
| daily | Massive custom daily bars | split-adjusted, conservative cutoff before current ET calendar date |
| intraday | Massive custom bars | historical ET date, 1/5/15/60 min; mixed sessions; not current signal |
| news | Massive ticker news | source links, publication time, publisher and provider sentiment when supplied; no automatic materiality label |
| filings | SEC submissions | 8-K, 10-K, 10-Q, offerings, insider/beneficial ownership filings; not real-time institution flows |
| fundamentals | SEC XBRL companyfacts | reported units, period start/end, filing date, prior-year matched-duration observation when present; not organic growth or management guidance |
| macro | US Treasury XML | daily par 3m/2y/10y/30y yields, no key |
| inflation | BLS CPI-U CUUR0000SA0 | monthly index, not YoY rate |
| employment | BLS LNS14000000 | monthly seasonally adjusted unemployment rate |
| short-interest | Massive FINRA | settlement date, short shares, days to cover; no inferred float % |
| short-volume | Massive FINRA | reported off-exchange short volume, not short interest |
| calendar | Massive upcoming holidays | forward-looking only; not historic session verification |
| options | Massive chain snapshot | one page, potentially partial, no full-chain GEX/inferred dealer direction |
| trades / quotes | Massive ticks | last up to 100 records on historical requested date, not complete tape, no aggressor classification |
| consensus / institutional / live | not configured | needs specifically authorized data provider; no fabricated substitute |

For IONQ, SEC filings provide reported revenue, operating cash flow, cash, diluted share count, equity and other available XBRL metrics; both period duration and filing dates must be checked before comparing. Organic growth, annual guidance, SkyWater integration contribution and management commentary need source-text review. A reported share count increase alone does not identify issuance terms. 13F information is delayed and is not proof of current institutional purchases.

## Validation and implementation limits

- No credentials, private position data, real trade log, or upstream response dumps are committed.
- Unit tests use clearly artificial responses to verify parsers, rate/entitlement gates, cache, and key non-disclosure. Run `npm run check`.
- Actual provider access requires network connectivity and valid credentials. Public Treasury/BLS can run without keys; local outbound network is restricted, hence genuine production-feed verification remains needed.
- Existing engine accepts historical daily prices. Raw supplemental API records are visible separately; they do not automatically mark an event material, estimate consensus, assert verified exchange sessions or trade-level volume profile, or override strategy inputs. No broker integration.
- The deployment must remain private wherever individual licensed feeds are enabled.

Primary docs:
- https://massive.com/docs/rest/stocks/overview
- https://massive.com/docs/rest/stocks/aggregates/custom-bars
- https://massive.com/knowledge-base/article/how-far-back-does-massives-news-and-sentiment-data-go
- https://massive.com/docs/rest/options/overview
- https://www.sec.gov/search-filings/edgar-application-programming-interfaces
- https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data
- https://home.treasury.gov/treasury-daily-interest-rate-xml-feed
- https://www.bls.gov/developers/

## Keyless daily replacement (v0.4.1)

On the protected private deployment (`ATLAS_LICENSED_DATA=true`), the default daily provider is now **Market History** (documented keyless API, no subscription). Explicit `ATLAS_DAILY_PROVIDER=massive` restores Massive daily; `yahoo` requires its opt-in. Other feeds remain unchanged. Latest 100 daily bars per ticker are the fast path (upstream 30/minute/address); requests above 220 sessions try the documented dated endpoint for up to two years (one dated call per address per 30 seconds). If that path is rate-limited, the recent sample is returned with an explicit limit label. No metering bypass, paid calls, or data republication. Prices are raw regular-session consolidated bars, not split/dividend-adjusted, not intraday or real-time. Large overnight gaps truncate the earlier history rather than assuming a split. Small splits cannot be reliably detected. Forecasts still require adequate samples. Use only within the protected internal dashboard; do not expose raw bars publicly.

- https://getmarkethistory.com/docs/api/reference
- https://getmarkethistory.com/docs/bars
- https://getmarkethistory.com/docs/limits
- https://getmarkethistory.com/docs/terms
