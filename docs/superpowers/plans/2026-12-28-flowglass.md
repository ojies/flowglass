# Flowglass Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A public, chart-led Next.js site that measures Bitcoin as money, including quarterly ETF inflows and outflows, from data we collect ourselves.

**Architecture:** Collector scripts fetch primary sources, validate them and write normalised JSON to `data/`. Pages are generated statically from that JSON through pure calculation functions. A daily GitHub Action refreshes the data and its commit triggers a Vercel deploy.

**Tech Stack:** Next.js App Router, TypeScript (strict), pnpm, Vitest, Playwright, Zod, d3-scale and d3-shape with our own SVG components.

**Spec:** `docs/superpowers/specs/2026-12-28-flowglass-design.md`

## Global Constraints

- Bitcoin only. No forecasts, advice wording or "best money" claims.
- Never store or publish data from BlackRock's daily file, Farside, Glassnode, Coinglass or Flowmark.
- Coin Metrics data is CC BY-NC 4.0: credit it wherever used; no ads, sponsors or paid tier.
- Missing is `null` and shown as "not reported". Never zero, never carried forward as no change.
- Estimated values are marked "estimated" in the chart, tooltip and table.
- Charts comparing moneys use monthly averages for every money.
- Colours: Bitcoin orange everywhere; blue only for in, red only for out; meaning never by colour alone.
- Every chart works at 360 px, by keyboard, and has a data table.
- No personal details in code, headers or commits. No co-author trailer on commits.
- SEC requests: at most 5 per second, user agent from `SEC_USER_AGENT`, default `bitcoin-data-collector/1.0`.

## Review Focus

1. A source is down or returns HTML with status 200: keep the last good file and show its true date (Task 2).
2. A fund files a restated or duplicate figure for one quarter: use the latest filed value, once (Task 4).
3. A fund reports only year-to-date figures and one quarter is missing: result is `null`, not a two-quarter lump (Task 4).
4. A fund joins or closes mid-history: its existing coins are not an inflow and its disappearance is not an outflow (Task 5).
5. The CPI month is not out yet: ranges end at the last CPI month and the label says so (Task 3).

## Files

- `lib/types.ts`: shared types and Zod schemas
- `lib/calc/{money,flows,holders}.ts`: pure formulas
- `lib/data.ts`: typed reads of `data/*.json`
- `scripts/collect/run.ts`: runs collectors; `scripts/collect/{coinmetrics,treasury,bls,ecb,gold,m2,debt,sec}.ts`
- `scripts/collect/funds.json`, `companies.json`: reviewed filer lists and SEC tag choices
- `components/charts/{Frame,Lines,FlowBars,RiskMap,StackedArea,RankedBars}.tsx`
- `app/{page,etf-flows/page,holders/page,absorption/page,use/page,money/page,methods/page}.tsx`
- `.github/workflows/{ci,refresh}.yml`

---

### Task 1: Project base and shared types

**Files:** Create the Next.js project in place, `lib/types.ts`, `lib/data.ts`, `.github/workflows/ci.yml`; Test `tests/types.test.ts`

**Produces:**

```ts
type Unit = 'usd' | 'btc' | 'pct' | 'count' | 'ratio' | 'index'
type Series = { id: string; label: string; unit: Unit; frequency: 'D' | 'M' | 'Q';
  source: { name: string; url: string; licence: string };
  fetchedAt: string; lastDate: string; points: [date: string, value: number][] }
type FundQuarter = { ticker: string; quarter: string /* 2026Q3 */;
  inflowUsd: number | null; outflowUsd: number | null; netAssetsUsd: number | null;
  btcHeld: number | null; btcBasis: 'reported' | 'estimated' | null; filing: string }
const seriesSchema, fundQuarterSchema            // Zod
readSeries(id: string): Series                   // lib/data.ts
readFundQuarters(): FundQuarter[]
```

- [ ] Write tests: a valid series parses; dates out of order, `NaN`, or a `lastDate` different from the final point are rejected; `inflowUsd: null` is accepted; quarter `2026Q5` is rejected.
- [ ] Run `pnpm vitest run tests/types.test.ts`; expect failure on missing module.
- [ ] Implement, then expect pass. `pnpm build`, `pnpm lint` and `pnpm tsc --noEmit` also pass; CI runs all four.
- [ ] Commit: `feat: project base and data types`

### Task 2: Collector runner and market and macro sources

**Files:** `scripts/collect/run.ts` and all collectors except `sec.ts`; Test `tests/collect/*.test.ts` with small saved government samples in `tests/fixtures/`

**Consumes:** `Series`, `seriesSchema`

**Produces:** `type Collector = { id: string; collect(fetch: typeof globalThis.fetch): Promise<Series[]> }`; `runCollector(c: Collector, dir: string): Promise<{ status: 'updated' | 'unchanged' | 'failed'; reason?: string }>`; `data/<series id>.json` for: `btc-price`, `btc-supply`, `btc-fees`, `btc-tx`, `btc-addresses`, `btc-exchange`, `tbill-3m`, `real-10y`, `cpi`, `ecb-deposit`, `eurusd`, `gold`, `m2`, `us-debt`.

- [ ] Tests for parsers: Treasury row `12/24/2026` gives 3-month `4.46` and 10-year real `2.87`; World Bank `2026M11` gold gives `3821`; ECB row `2026-12-28` gives `2.75`; BLS November 2026 gives `336.040`; a BLS value of `-` is skipped.
- [ ] Test Review Focus 1: a fetch returning `<html>` with status 200 gives `failed` and leaves the existing file byte-identical.
- [ ] Run and see them fail; implement. Coin Metrics is paged through `next_page_url`. A changed `fetchedAt` alone counts as `unchanged`.
- [ ] M2: use the Federal Reserve H.6 data download. If no official history can be fetched, stop and report; do not substitute an aggregator.
- [ ] Run `pnpm collect` against live sources. Every id above exists and passes `seriesSchema`.
- [ ] Commit: `feat: collect market and macro data`

### Task 3: Money calculations

**Files:** `lib/calc/money.ts`; Test `tests/calc/money.test.ts`

**Produces:**

```ts
monthlyAverage(s: Series): Series
accrue(rate: Series, start: string, end: string): Series        // starts at 100
realAnnualReturn(v0: number, v1: number, cpi0: number, cpi1: number, years: number): number
annualisedRisk(monthlyReturns: number[]): number                // sample sd × √12
drawdown(values: number[]): number[]
compareMoneys(years: 1 | 3 | 5 | 10): { money: MoneyId; realReturn: number; risk: number; worstFall: number; from: string; to: string }[]
type MoneyId = 'usd-idle' | 'usd-tbill' | 'eur' | 'gold' | 'btc'
```

- [ ] Tests: `realAnnualReturn(100,121,100,110,2)` ≈ `0.04881`; `annualisedRisk([0.01,-0.01])` ≈ `0.04899`; `Math.min(...drawdown([100,120,60,90]))` = `-0.5`; idle dollars have risk `0`.
- [ ] Test Review Focus 5: prices to December and CPI to November give `to: '2026-11'`.
- [ ] See failure, implement, see pass.
- [ ] Commit: `feat: yield and risk calculations`

### Task 4: ETF filings

**Files:** `scripts/collect/sec.ts`, `scripts/collect/funds.json`; Test `tests/collect/sec.test.ts`

**Produces:** `parseFund(facts: unknown, cfg: FundConfig): FundQuarter[]`; `type FundConfig = { ticker: string; cik: number; inflowTags: string[]; outflowTags: string[]; btcTags: string[] }`; `data/fund-quarters.json`; `scripts/collect/fund-gaps.md` listing each missing figure and why.

Filer numbers: IBIT 1980994, FBTC 1852317, GBTC 1588489, BTC 2015034, BITB 1763415, HODL 1838028, BTCO 1855781, EZBC 1992870, BRRR 1841175, BTCW 1850391, MSBT 2103612. ARKB must be looked up in SEC company search.

- [ ] Test known Q3 2026 values: FBTC in `2251040000` ±0.01%, out `1452820000` ±0.01%; GBTC in `40219000`, out `797086000`, BTC held `126987.94243`, all ±0.01%; IBIT BTC held `801033`.
- [ ] Test: year-to-date `10, 25, 45` gives quarters `10, 15, 20`.
- [ ] Test Review Focus 3: year-to-date `10, missing, 45` gives `10, null, null`.
- [ ] Test Review Focus 2: two filings for one quarter give one row holding the later-filed value.
- [ ] See failure, implement. Tags differ by fund, so read each fund's latest 10-Q to confirm what a tag means before adding it. IBIT's redemption tag is not identified: `StockIssued1` must not be assumed to be redemptions.
- [ ] When only shares are reported, value them at the quarter's average NAV and mark estimated. When BTC is not stated, use fair value ÷ quarter-end price and mark estimated.
- [ ] For each fund and quarter, check opening net assets + in − out + operating result against closing net assets. A gap above 1% goes in `fund-gaps.md` and blocks that figure.
- [ ] Collect live. Funds covering at least 90% of identified BTC must have both inflow and outflow for the latest quarter. If not, stop and report.
- [ ] Commit: `feat: collect ETF inflows and outflows from SEC filings`

### Task 5: Flow and holder calculations

**Files:** `lib/calc/flows.ts`, `lib/calc/holders.ts`, `scripts/collect/companies.json`, company parsing in `sec.ts`; Test `tests/calc/flows.test.ts`, `tests/calc/holders.test.ts`

**Produces:**

```ts
quarterTotals(rows: FundQuarter[]): { quarter: string; inflow: number; outflow: number; net: number;
  cumulativeNet: number; fundsIncluded: number; fundsKnown: number; complete: boolean }[]
absorption(quarter: string): { minted: number; etfNet: number; companyNet: number; transferredIn: number; ratio: number } | null
holderShares(): { quarter: string; etf: number; companies: number; other: number }[]
checkHolding(btc: number, supply: number, previous: number | null, allow: boolean): 'ok' | 'blocked'
```

- [ ] Tests: in 50 and out 20 give net `30`; a fund with `outflowUsd: null` is excluded from totals and lowers `fundsIncluded`; `complete` is false when included funds held under 90% of the previous quarter's BTC; net 30 against 45 mined gives ratio ≈ `0.6667`.
- [ ] Tests: `checkHolding(1719000, 20000000, null, false)` is `blocked` (CleanSpark case); a jump from 1,000 to 3,001 is `blocked`; Strategy at 847,666 passes.
- [ ] Test Review Focus 4: a fund first seen holding 600,000 BTC adds nothing to `etfNet`; a fund that stops filing gives an incomplete quarter, not an outflow.
- [ ] See failure, implement, see pass. Company list: SEC filers with at least 1,000 BTC.
- [ ] Exchange coins get a separate chart, since overlap with fund custody is not measurable from this data.
- [ ] Commit: `feat: flow, holder and absorption calculations`

### Task 6: Chart components

**Files:** `components/charts/*`, `app/globals.css`; Test `tests/charts/*.test.tsx`

**Consumes:** `Series`, output rows of Tasks 3 and 5

**Produces:** `Frame({ question, answer, source, asOf, estimated, table, children })`; `Lines({ series, scale, ranges })`; `FlowBars({ rows, net })`; `RiskMap({ points })`; `StackedArea({ rows })`; `RankedBars({ rows })`.

- [ ] Load the `dataviz` and `frontend-design` skills first. The look follows the spec's "Look" section.
- [ ] Tests: `FlowBars` draws inflow above and outflow below zero, and a null outflow renders "not reported"; `Lines` offers linear and log, and blocks log when a value is ≤ 0; arrow keys move the tooltip one point; `Frame` always renders source, date and a table.
- [ ] See failure, implement, see pass. Long series get a drag-to-zoom strip with keyboard handles.
- [ ] Run the dataviz palette check for colour-blind separation and contrast.
- [ ] Commit: `feat: chart components`

### Task 7: ETF flows and Yield & risk pages

**Files:** `app/page.tsx`, `app/etf-flows/page.tsx`, `app/layout.tsx`, `lib/answers.ts`; Test `tests/answers.test.ts`, `e2e/launch.spec.ts`

**Produces:** `answerFlows(rows): string`, `answerMoney(rows): string`

- [ ] Tests: in $50, out $20 for 2026Q3 gives a sentence with "more came in than went out", the net and "2026 Q3"; the reverse and exact balance are worded correctly; an incomplete quarter is never the headline. No answer contains "should", "buy" or "best".
- [ ] See failure, implement both pages with the charts listed in the spec, in the spec's order. The yield-against-flow chart uses quarterly ETF net flow and carries the "does not show cause" caption.
- [ ] Playwright at 360 px and 1440 px: no sideways scroll, no console errors, every chart has marks and an opened table with rows. Look at the screenshots.
- [ ] Commit: `feat: yield and risk and ETF flows pages`

### Task 8: Remaining pages

**Files:** `app/{holders,absorption,use,money,methods}/page.tsx`; extend `lib/answers.ts`, `e2e/launch.spec.ts`

- [ ] Extend answer tests for each page with the same banned words.
- [ ] Implement with the spec's charts. A page whose coverage rule fails is left out of the navigation and named in Methods.
- [ ] Methods lists every formula, source, licence, coverage gap and "Not financial advice".
- [ ] Run the Task 7 browser checks on every page; add an axe accessibility check with no serious issues.
- [ ] Commit: `feat: holder, absorption, use, money and methods pages`

### Task 9: Refresh job, publish and deploy

**Files:** `.github/workflows/refresh.yml`, `README.md`, `LICENSE` (MIT for code; data keeps its source licences), `DATA-LICENCES.md`

- [ ] Refresh runs daily and on demand: collect, validate, test, build, then commit only changed `data/`. A blocked or failed figure opens one GitHub issue per source and does not duplicate an open one.
- [ ] Before publishing: scan history for secrets, personal details and restricted data. Confirm nothing from the "never publish" list is present.
- [ ] Create public `ojies/flowglass` and push. CI passes.
- [ ] Connect Vercel. If it needs a login, the owner signs in. Deploy a preview, run the browser checks against it, then promote to production.
- [ ] Run the refresh once by hand; confirm it finishes and that a data commit triggers a deploy.
- [ ] Commit: `chore: refresh job and publishing`
