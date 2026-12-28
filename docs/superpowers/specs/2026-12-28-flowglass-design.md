# Flowglass: design

Status: approved by the owner on 2026-12-28, with ETF inflows and outflows added and the site staying non-commercial.

## Intent

A public, chart-led site that measures Bitcoin **as a form of money**, using data we collect ourselves. Readers are economists and ordinary long-term holders, not traders. Each chart should be understood in seconds and hold up when an economist checks it.

The owner's reasoning: yield is what makes people move money from one place to another. So the site leads with what each form of money pays, what it does to buying power, and what risk it carries.

## Goals

- Charts are the content. Text only titles, labels, explains or sources a chart.
- Every chart answers one question and states its source, date and method.
- Primary sources first. Glassnode and Coinglass are design and metric references, never data sources.
- Public repo under `ojies/flowglass`; Next.js; hosted on Vercel.

## Non-goals at launch

Trading signals, price forecasts, liquidations, other coins, accounts, alerts, a paid API, daily ETF flows, a dark theme.

## Anti-goals

- Reading as advice, or naming one money "the best".
- Hiding a stale or missing number.
- Copying the look, text or data of a reference site.

## What we take from the references

| Site | Idea kept | Changed or left out |
|---|---|---|
| Flowmark | One reading first, a one-line verdict, a grid of small charts below, honest limits, data as a table, a freshness label | Futures gauge dropped: it measures traders. Its three-part demand index is not copied. |
| Glassnode | The chart fills the page; range buttons, a drag-to-zoom strip, linear/log switch; definition and method under the chart; Bitcoin orange | No deep metric tree or locked downloads |
| Coinglass | ETF flows by fund, with totals and price alongside | Only page text and search summaries were seen; its page returned 404 to our browser. No trader panels |
| Case Bitcoin | Bitcoin, gold and Treasuries on one set of measures | It uses tables and is openly pro-Bitcoin; we use charts and stay neutral |

## Pages and charts

Navigation: **Yield & risk · ETF flows · Who holds it · Who's absorbing it · Is it used · Against other money · Methods**

Every data page has the same order: a question as title, a one-sentence answer generated from the data, one large chart, two to four smaller charts, then a collapsed method, source and data table.

### 1. Yield & risk (home)

"What does each money pay you, and what can it cost you?"

    real return per year
      ^                              o Bitcoin
      |
      |  o T-bills    o Gold
    0 +--------------------------------------->  risk
      |  o Idle dollars   o Euros

1. **Risk and return map (large).** One point per money. Across: how much its value swings. Up: yearly change in US buying power, interest included. Range: 1, 3, 5, 10 years.
2. **What it pays.** Interest rate over time. Bitcoin and gold are drawn at 0%, labelled "pays no interest".
3. **What $100 became.** Buying power over time after US inflation, linear or log.
4. **Worst fall.** Depth below the previous peak over time.
5. **Does yield move money?** US 10-year real yield beside quarterly change in ETF Bitcoin holdings. The caption says that moving together does not show cause.

Moneys: idle dollars, dollars in 3-month T-bills, euros at the ECB deposit rate, gold, Bitcoin. The euro rate is what banks earn, and the chart says so.

Bitcoin lending yields are not charted at launch. The method note explains that they come from lending to a borrower who can fail, not from Bitcoin.

### 2. ETF flows

"Is money going into Bitcoin funds, or coming out?"

1. **Inflows and outflows (large).** Quarterly bars: money in above zero, money out below, with a net line. US dollars.
2. Inflows and outflows by fund, for the chosen quarter.
3. Running total of net flow since launch.
4. Bitcoin held by the funds.

Source: creations and redemptions in each fund's SEC filings. The page says the figures are quarterly and gives the last quarter covered. A fund that reports only one side shows the other as "not reported", never zero.

### 3. Who holds it

1. **Share of supply (large).** Stacked area: ETFs, public companies, exchanges, everyone else.
2. ETF holdings by fund, quarterly.
3. Public companies, ranked bars.

Exchange balances may include coins held for funds or companies. If the overlap cannot be measured, exchanges become a separate chart and not a slice of the stack. Government holdings wait for a verified primary source.

### 4. Who's absorbing it

1. **New coins against buying (large).** Per quarter: coins mined beside the net change in ETF and company holdings.
2. ETF net change by fund, blue for in and red for out.
3. Absorption ratio: net buying divided by new coins.

### 5. Is it used

1. **Fees paid per day in BTC (large).**
2. Transactions per day.
3. Active addresses, captioned "addresses are not people".

### 6. Against other money

1. **Size (large).** Bitcoin, M2 and US federal debt in dollars, log scale. Gold's total value is added only if a sourced above-ground stock figure is found.
2. Yearly supply growth: Bitcoin against M2.
3. Bitcoin priced in gold.

### 7. Methods

Formulas, sources, licences, update times, known gaps and a "not financial advice" note.

## Definitions

- **Real return:** (end value with interest ÷ start value) ÷ (end CPI ÷ start CPI), per year. CPI is US CPI-U, not seasonally adjusted. The end date is the last month with CPI published.
- **Monthly-average basis:** charts that compare moneys use the average price of each month for every money, matching the monthly gold and CPI series. Mixing averages with month-end prices would make gold look calmer than it is.
- **Risk:** standard deviation of monthly dollar returns × √12, on that basis. Averaging lowers the figure for every money, and the chart says so.
- **Worst fall:** largest drop from an earlier peak, in dollars before inflation, on that basis. It will be shallower than daily figures; a first daily check gave Bitcoin −53% over three years to 30 Nov 2026.
- **T-bill return:** the 3-month rate accrued daily. An approximation, labelled as such.
- **ETF inflow and outflow:** value of shares created and redeemed in the quarter. Year-to-date filings are turned into quarters by subtraction. Check: opening net assets + in − out + operating result = closing net assets, within 1%.
- **ETF net change:** change in BTC held between quarter ends. Fees paid in BTC make it slightly lower than true net flow.

## Coverage rules (builder's calls)

- **Launch order:** ETF flows, Yield & risk, Is it used and Against other money are the launch set. The site does not launch without ETF flows. The two holder pages follow if their coverage is not ready.
- **ETF total:** published when the funds included hold at least 90% of the fund Bitcoin we can identify. It always shows "x of 12 funds", and estimates are marked. A fund joining the data never counts as buying.
- **Public companies:** a reviewed list of SEC filers holding at least 1,000 BTC. The chart is titled "US-filing companies"; non-US holders are named in the note as missing.
- **Buying:** only changes in holdings already tracked. Coins that arrive through a listing, merger, contribution or fund conversion are shown as "transferred in" and left out of the absorption ratio. Coins that miners keep are listed separately.
- **Quarters:** calendar quarters. A quarter appears once filers holding 90% of the previous quarter's coins have reported. Before that the latest complete quarter is shown, with its date. Holdings are never carried forward as zero change.
- **Review:** a blocked figure opens a GitHub issue for the repo owner. The last good value stays up with its true date.

## Data

Checked on 2026-12-28 unless marked.

| Need | Source | State |
|---|---|---|
| BTC price, supply, fees, addresses, exchange balance | Coin Metrics community API | Works. CC BY-NC 4.0: credit needed, non-commercial only |
| ETF holdings | SEC XBRL company facts | 11 of 12 funds file readable reports. IBIT, GBTC, BTC and EZBC state BTC held. FBTC, BITB, HODL, BTCO, BRRR, BTCW and MSBT need the filing text or fair value ÷ price. ARKB's filer number was not found |
| Company holdings | SEC XBRL | Strategy, Block, GameStop, Twenty One and others. Unit labels vary; CleanSpark's Q2 2026 value of 1,719,000 is implausible |
| T-bill and real yields | US Treasury daily CSV | Works; 2011 tested for nominal yields |
| CPI | BLS API | Works |
| Euro policy rate, EUR/USD | ECB data API | Works |
| Gold price | World Bank monthly file | Link found, file not opened |
| M2 | Federal Reserve H.6 | Page loads; history download not tested. FRED failed twice |
| US debt | Treasury Fiscal Data API | Works |

**Not published:** BlackRock's daily IBIT file (personal, non-commercial use, no distribution), or anything from Farside, Glassnode, Coinglass or Flowmark. Raw copies must not enter the public repo.

**Consequence of CC BY-NC:** no ads, paid tier or sponsorship while Coin Metrics data is used.

## How it is built

- Next.js App Router, TypeScript, statically generated pages.
- A collector script per source writes normalised JSON to `data/`. A daily GitHub Action runs them, validates, and commits only when data changed. The commit triggers a Vercel deploy. No database or server API.
- Each series carries source, licence, unit, date fetched and last data date.
- **Validation blocks bad data:** no company or fund above 5% of supply without a manual allowlist entry; no quarter-on-quarter jump above 3× without review; units mapped explicitly. A failed source keeps its last good data and shows its true date.
- Values we calculate instead of read from a filing are marked "estimated".
- Charts are SVG with hover and keyboard values, readable at 360 px wide, never colour-only, each with a data table and CSV download where the licence allows.
- Secrets, if any, live in GitHub and Vercel settings, never the repo.

## Look

Light, calm and editorial: closer to a printed economic chart than a trading screen. Bitcoin is always orange, and each other money keeps one fixed colour on every page. Blue and red only mean in and out. No dot grid, half-circle gauge or blocky monospace headings, so it does not read as a Flowmark copy.

## Testing

Unit tests for every formula using small hand-worked cases; parser tests on saved government filings; validation tests including the CleanSpark case; a browser check of every page at phone and desktop widths.

## Approaches considered

**Site shape**
1. *Demand index like Flowmark.* Quick to grasp, but one blended score hides its choices and says little about money.
2. *Metric library like Glassnode.* Deep, but too much for casual readers.
3. *Five questions answered with charts.* **Chosen:** the owner approved these pages with yield and risk leading.

**ETF data**
1. *SEC filings.* Safest to publish, but quarterly. **Chosen by the owner for launch.**
2. *Issuer daily files.* Livelier, but needs permission.
3. *Licensed feed.* Clear rights, but costs money and adds a dependency.

**Data storage** (builder's call)
1. *JSON in the repo.* **Chosen:** free, auditable, fits daily data.
2. *Hosted database.* Needed only for larger or faster data.

## Decided by the owner

Bitcoin only; treated as money; yield and risk compared with other moneys; charts over text; own data collection; Next.js, Vercel and a public repo under `ojies`; the name Flowglass; quarterly SEC data at launch; ETF inflows and outflows included; non-commercial.

## Left to the builder

Chart library, exact colours and type, file layout, wording of generated sentences.
