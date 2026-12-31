# ATLAS daily picks publishing contract

The existing ChatGPT "미국주식 단타 TOP 3" scheduled task is the writer, weekdays around 20:30 Asia/Seoul (holiday check in the task). The app is the reader. It works while the browser is closed: the task can update **only** `public/daily-picks.json` on `jangsang1214/ai-agent-cloud` branch `atlas-rebuild`, using the latest file blob SHA and the GitHub contents update mechanism. Vercel's existing Git integration must successfully build/redeploy the branch after a changed file; latency or write/build failures are possible. Do not add a second schedule or change production branch.

The repository and preview are public-facing. Never publish personal holdings, financial details, credentials, account identifiers, private data, raw restricted market data, or provider-derived outputs when terms forbid publication. Use only original short public-safe research summaries and public-source links; if source rights are uncertain, keep them in private chat and omit them from the public report. A quote is not a proof of entitlement. Do not paste scraped article text, raw OHLCV, or raw trade histories. No payment or brokerage integration.

## JSON schema

Root object: `{"schema":"atlas-daily-picks-v1","reports":[]}`.

Up to 30 unique US trading session dates, newest first. Each report:
- `session`: NY trading calendar YYYY-MM-DD; verify holiday and regular open.
- `generatedAt`: real UTC ISO timestamp with Z, same US date; do not backdate.
- `status`: ready | watch | no-candidate | unavailable.
- `coverage`: short honest description of actual market coverage, data times and limits.
- `scanned`: actual count of checked unique tickers, or null if unknown. Never claim all when not.
- `summary`: original concise market/reasoning paragraph (Korean, up to 600 characters).
- `candidates`: zero to three, unique symbols. Each has `symbol` (uppercase ticker), `score` (integer 0–100, heuristic not a probability), `stance` ("watch" or "conditional"), `thesis`, `risk`, `trigger` (Korean text <=600 characters each), `sources` (1–5 objects `{title,url}`).
- All URLs must be actual public https canonical document/article links, no credentials/query/hash, title <=150.
- `levels`: null or `{entryLow,entryHigh,stop,target1,target2}` positive USD prices in ascending order stop < entryLow <= entryHigh < target1 <= target2. Only original scenario levels that may lawfully be published. Conditional candidates require ready status, score >=70, at least two independent source domains and conservative target-1 reward/risk >=1.5 computed with entryHigh; actual intraday evidence and premarket 04:00–09:29 ET must be available. Otherwise use watch or unavailable. No source-permitted levels means watch, levels=null. Do not give fabricated odds.
- `verification`: null initially. On subsequent task run, only if a previous conditional plan's regular session has closed and actual time-ordered data allows outcome, fill `{state,note,checkedAt,source:{title,url}}`. state: not-triggered | target1 | target2 | stopped | ambiguous | unresolved. Note <=350 chars, true source link, UTC timestamp after regular 16:00 ET. Ambiguous if candle high/low cannot establish chronology. Never imply live executions, win rate, or actual returns. Preserve original levels, thesis and timestamps; only add previously absent outcome. If no verification data, leave null.
- ready requires at least one conditional candidate, watch at least one watch candidate; no-candidate or unavailable requires candidates=[].

Do not overwrite a prior session report with an unrelated result. If same day rerun, do not replace an existing ready plan after market open or after seeing outcomes. If today's premarket before the scheduled window has no data, leave the existing file unchanged. Avoid empty commits. Keep at most 30 dates. Check `src/daily/model.js` before updating. Use SHA-aware GitHub update; if conflict read latest and merge once, never force. Confirm file write and mention actual deployment state in private chat; if publishing fails, report failure, never invent success.

## Market data expansion (documented, not newly provisioned)
- Massive Basic: all US stock tickers, EOD grouped summary API, 2 years, 5 requests/min; existing app has protected grouping adapter. Verify key and contract before use. [Pricing](https://massive.com/pricing?product=stocks) / [Grouped API](https://massive.com/docs/rest/stocks/aggregates/daily-market-summary). No license change.
- Massive Starter: $29/mo delayed 15 minutes, flat files; not real-time, no subscription made.
- Alpaca Basic: IEX live coverage only; historical date limits, eligible account/API keys. Plus $99/mo SIP complete realtime. [API](https://docs.alpaca.markets/us/docs/about-market-data-api).
- Nasdaq Trader: [directory](https://www.nasdaqtrader.com/Trader.aspx?id=symboldirdefs). Public listing files, not stock prices.
- SEC EDGAR: [APIs](https://www.sec.gov/search-filings/edgar-application-programming-interfaces). Public filings/XBRL, existing configuration requires truthful contact.
- FRED/ALFRED: [API](https://fred.stlouisfed.org/docs/api/fred/), release vintages can mitigate look-ahead bias.
- Market History: existing per-symbol authorized daily research only, no bulk crawling or redistribution.
