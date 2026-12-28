import type { Metadata } from 'next';
import { FlowBars } from '@/components/charts/FlowBars';
import { Frame } from '@/components/charts/Frame';
import { FundFlows } from '@/components/charts/FundFlows';
import { Lines, type LineData } from '@/components/charts/Lines';
import { COLORS } from '@/components/charts/theme';
import { answerFlows } from '@/lib/answers';
import { quarterTotals } from '@/lib/calc/flows';
import { readFiledFunds } from '@/lib/holdings';
import { format, signed } from '@/lib/format';
import { quarterEnd, quarterLabel } from '@/lib/quarters';
import { linesTable, SEC } from '@/lib/view';

export const metadata: Metadata = { title: 'ETF flows', description: 'Money into and out of US Bitcoin funds each quarter, from SEC filings.' };

export default function EtfFlows() {
  const funds = readFiledFunds(), totals = quarterTotals(funds), last = totals.at(-1)!;
  const asOf = quarterLabel(last.quarter);
  const missing = last.fundsKnown - last.fundsIncluded;
  const running: LineData[] = [{ id: 'net', label: 'Net money in since launch', color: COLORS.ink, points: totals.slice(0, totals.findLastIndex((t) => t.complete) + 1).map((t) => [quarterEnd(t.quarter), t.cumulativeNet]) }];
  const held: LineData[] = [{
    id: 'held', label: 'Bitcoin held', color: COLORS.btc,
    points: totals.map((t) => [quarterEnd(t.quarter), funds.reduce((a, f) => a + (f.quarter === t.quarter ? f.btcHeld ?? 0 : 0), 0)]),
  }];
  const side = (v: number | null) => (v === null ? 'not reported' : format('usd', v));
  return (
    <>
      <Frame lead question="Is money going into Bitcoin funds, or coming out?" answer={answerFlows(totals)} source={[SEC]} asOf={asOf}
        note={`Shares created count as money in, shares redeemed as money out. ${asOf} covers ${last.fundsIncluded} of ${last.fundsKnown} funds${missing ? '; the rest had no usable flow figure' : ''}. A new quarter appears once funds holding 90% of the coins have filed.`}
        table={{ head: ['Quarter', 'In', 'Out', 'Net', 'Funds counted'], rows: totals.map((t) => [quarterLabel(t.quarter), format('usd', t.inflow), format('usd', t.outflow), signed('usd', t.net), `${t.fundsIncluded} of ${t.fundsKnown}`]).reverse() }}>
        <FlowBars label="Money into and out of US Bitcoin funds by quarter" rows={totals} />
      </Frame>
      <div className="grid">
        <div className="tall">
          <Frame question="Which funds did it move through?" source={[SEC]} asOf={asOf}
            table={{ head: ['Fund and quarter', 'In', 'Out', 'How we got it'], rows: [...funds].sort((a, b) => b.quarter.localeCompare(a.quarter)).map((f) => [`${f.ticker}, ${quarterLabel(f.quarter)}`, side(f.inflowUsd), side(f.outflowUsd), f.flowBasis === 'calculated' ? 'one side worked out' : f.flowBasis ?? 'not reported']) }}>
            <FundFlows label="Money in and out by fund" quarters={totals.map((t) => t.quarter)}
              rows={funds.map((f) => ({ ticker: f.ticker, quarter: f.quarter, inflow: f.inflowUsd, outflow: f.outflowUsd, calculated: f.flowBasis === 'calculated' }))} />
          </Frame>
        </div>
        <Frame question="How much has come in since the funds launched?" source={[SEC]} asOf={asOf}
          note="Money in minus money out, added up since January 2024." table={linesTable(running, 'usd')}>
          <Lines label="Running total of net money into US Bitcoin funds" unit="usd" series={running} zero filled />
        </Frame>
        <Frame question="How much bitcoin do the funds hold?" source={[SEC]} asOf={asOf} estimated
          note="Where a fund does not state its coins, we divide the value of its holding by the price that day." table={linesTable(held, 'btc')}>
          <Lines label="Bitcoin held by US funds" unit="btc" series={held} zero filled />
        </Frame>
      </div>
    </>
  );
}
