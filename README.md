# Flowglass

Bitcoin measured as money: what it pays, what it risks, who holds it and where money is flowing. Built for economists and long-term holders, not traders.

- **Yield & risk:** Bitcoin beside idle dollars, Treasury bills, euros and gold, after inflation
- **ETF flows:** money into and out of every US Bitcoin fund, each quarter, from SEC filings
- **Who holds it / Who's absorbing it:** funds, companies and exchanges against newly mined coins
- **Is it used / Against other money:** fees, transactions, size and supply growth

Every chart shows its source, its date and its numbers. The Methods page explains each formula and lists what is missing. Nothing here is financial advice.

## Run it

```sh
pnpm install
pnpm dev        # http://localhost:3000
pnpm collect    # refresh data/ from the primary sources
pnpm test       # unit tests
pnpm build && pnpm e2e   # browser checks
```

No keys are needed. Set `SEC_USER_AGENT` to identify yourself to the SEC when collecting often.

## How it works

`scripts/collect/` fetches each source, checks it and writes `data/*.json`. A daily GitHub Action runs it and commits changes. The site is static Next.js built from those files, so there is no database. If a source fails, the last good data stays with its true date.

`scripts/collect/funds.json` and `companies.json` hold the reviewed list of filers. A figure that fails its checks is left out and opens an issue.

## Licence

Code is [MIT](LICENSE). Data keeps its source terms, and some of it is non-commercial: see [DATA-LICENCES.md](DATA-LICENCES.md).
