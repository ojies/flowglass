import type { Metadata } from 'next';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readSeries } from '@/lib/data';
import { longDate, monthYear } from '@/lib/format';
import { quarterLabel } from '@/lib/quarters';

export const metadata: Metadata = { title: 'Methods', description: 'How every number on Flowglass is made, where it comes from and what is missing.' };

const IDS = ['btc-price', 'btc-supply', 'btc-issued', 'btc-fees', 'btc-tx', 'btc-addresses', 'btc-exchange', 'tbill-3m', 'real-10y', 'cpi', 'ecb-deposit', 'eurusd', 'gold', 'm2', 'us-debt'];

export default function Methods() {
  const gaps = JSON.parse(readFileSync(join(process.cwd(), 'data', 'fund-gaps.json'), 'utf8')) as { ticker: string; quarter: string; missing: string }[];
  const gapsByFund = Map.groupBy(gaps, (g) => `${g.ticker}, ${quarterLabel(g.quarter)}`);
  return (
    <div className="methods">
      <h1>How every number is made</h1>
      <p>Flowglass is not financial advice. It measures what happened. It does not predict anything or say which money to hold.</p>

      <h2>Yield and risk</h2>
      <dl>
        <dt>Yearly change in buying power</dt>
        <dd>End value with interest divided by start value, divided by the rise in US consumer prices (CPI-U, not seasonally adjusted), as a yearly rate. Every range ends at the last month with CPI published. The one month of CPI that was never published is filled in between its neighbours.</dd>
        <dt>Monthly averages</dt>
        <dd>All five moneys use the average price of each month. Averages hide swings inside a month, so risk and worst falls look smaller than they would on daily prices.</dd>
        <dt>Risk</dt>
        <dd>The standard deviation of monthly dollar returns, multiplied by the square root of 12.</dd>
        <dt>Worst fall</dt>
        <dd>The largest drop from an earlier peak, in dollars before inflation. On the map the peak is counted within the chosen period; on the falls chart it is counted from 2012.</dd>
        <dt>Treasury bills</dt>
        <dd>The 3-month rate added daily. This approximates holding bills one after another.</dd>
        <dt>Euros</dt>
        <dd>The European Central Bank’s deposit rate added daily, then turned into dollars. Banks earn this rate; savers often get less.</dd>
      </dl>

      <h2>Fund flows</h2>
      <dl>
        <dt>Money in and money out</dt>
        <dd>The value of shares created and redeemed, from each fund’s SEC reports. Reports that give the year so far are turned into quarters by subtraction. When a fund files only one side, the other is worked out from its balance sheet and marked.</dd>
        <dt>Check on every quarter</dt>
        <dd>Opening net assets, plus money in, minus money out, plus the result for the quarter must match closing net assets within 1%. A quarter that fails is shown as not reported.</dd>
        <dt>Transfers</dt>
        <dd>When Grayscale moved coins from its older trust into its Bitcoin Mini Trust in 2024, no money entered or left, so that is not counted as a flow.</dd>
        <dt>Total</dt>
        <dd>A new quarter appears once funds that held at least 90% of all fund bitcoin a quarter earlier have filed.</dd>
      </dl>

      <h2>Holders and absorption</h2>
      <dl>
        <dt>Bitcoin held</dt>
        <dd>The coin count in the filing. If there is none, or it does not fit the dollar value in the same filing, we divide the dollar value by that day’s price and mark the figure as estimated.</dd>
        <dt>Company quarters</dt>
        <dd>Some companies close their books a month before or after the calendar quarter. We place each report in the nearest quarter.</dd>
        <dt>Added by funds and companies</dt>
        <dd>The change in coins held by those reporting in both quarters. Coins that come with a merger, such as Strive taking over Semler Scientific, or with a holder joining the list, are shown apart. Coins that miners keep are also shown apart.</dd>
        <dt>Limits on bad data</dt>
        <dd>A holder above 5% of all bitcoin, or one that triples or falls below a third in a quarter, is held back until a person has checked the filing.</dd>
      </dl>

      <h2>What is missing</h2>
      <ul>
        {[...gapsByFund].map(([where, g]) => <li key={where}>{where}: {g.map((x) => x.missing).join(' and ')} not usable from the filing.</li>)}
        <li>Coinbase, Galaxy Digital and Trump Media are left out because their main figure mixes bitcoin with other coins.</li>
        <li>American Bitcoin is left out because Hut 8 already counts its coins.</li>
        <li>Companies that do not file with the SEC, private companies and governments are not covered.</li>
        <li>Holder pages start in 2024 Q4, when companies began filing coin counts that can be compared.</li>
        <li>Gold’s total value is not shown because we have no open source for how much gold exists.</li>
        <li>Exchange balances are Coin Metrics’ estimate from addresses it can identify.</li>
      </ul>

      <h2>Sources and licences</h2>
      <p>We collect the data ourselves, once a day. If a source fails, the last good figures stay up with their true date.</p>
      <div className="table" tabIndex={0} role="region" aria-label="Sources and licences">
        <table>
          <thead><tr><th scope="col">Data</th><th scope="col">Source</th><th scope="col">Licence</th><th scope="col">Data to</th></tr></thead>
          <tbody>
            <tr><th scope="row">Fund and company reports</th><td><a href="https://www.sec.gov/search-filings">SEC filings</a></td><td>US public domain</td><td>Quarterly</td></tr>
            {IDS.map(readSeries).map((s) => (
              <tr key={s.id}><th scope="row">{s.label}</th><td><a href={s.source.url}>{s.source.name}</a></td><td>{s.source.licence}</td><td>{(s.frequency === 'M' ? monthYear : longDate)(s.lastDate)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>Coin Metrics data may only be used for non-commercial purposes. Flowglass carries no ads, sponsors or paid tier.</p>
    </div>
  );
}
