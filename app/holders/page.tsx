import type { Metadata } from 'next';
import { Frame } from '@/components/charts/Frame';
import { Lines, type LineData } from '@/components/charts/Lines';
import { RankedBars } from '@/components/charts/RankedBars';
import { StackedArea } from '@/components/charts/StackedArea';
import { COLORS, HOLDER_COLORS } from '@/components/charts/theme';
import { answerHolders } from '@/lib/answers';
import { readCompanyQuarters, readFundQuarters, readSeries } from '@/lib/data';
import { format, longDate, signed } from '@/lib/format';
import { readHolderShares } from '@/lib/holdings';
import { previousQuarter, quarterLabel } from '@/lib/quarters';
import { linesTable, SEC, sources, weekly } from '@/lib/view';

export const metadata: Metadata = { title: 'Who holds it', description: 'How much bitcoin US funds, companies and exchanges hold.' };
type Row = { ticker: string; name?: string; quarter: string; btcHeld: number | null; btcBasis: string | null };

export default function Holders() {
  const shares = readHolderShares(), last = shares.at(-1)!, asOf = quarterLabel(last.quarter);
  const funds = readFundQuarters(), companies = readCompanyQuarters(), exchange = readSeries('btc-exchange'), supply = readSeries('btc-supply');
  const ofAll = (r: (typeof shares)[number], v: number) => v / (r.etf + r.companies + r.other);
  const ranked = (rows: Row[], color: string) => {
    const before = new Map(rows.filter((r) => r.quarter === previousQuarter(last.quarter)).map((r) => [r.ticker, r.btcHeld]));
    return rows.filter((r) => r.quarter === last.quarter && r.btcHeld).sort((a, b) => b.btcHeld! - a.btcHeld!).map((r) => {
      const was = before.get(r.ticker);
      const move = was == null ? 'new' : Math.round(r.btcHeld! - was) === 0 ? 'no change' : `${signed('btc', Math.round(r.btcHeld! - was)).replace(' BTC', '')} in the quarter`;
      return { id: r.ticker, label: r.name ?? r.ticker, value: r.btcHeld!, color, note: r.btcBasis === 'estimated' ? `${move}, estimated` : move };
    });
  };
  const table = (rows: Row[]) => ({
    head: ['Holder and quarter', 'Bitcoin', 'Basis'],
    rows: [...rows].filter((r) => r.btcHeld !== null).sort((a, b) => b.quarter.localeCompare(a.quarter) || b.btcHeld! - a.btcHeld!)
      .map((r) => [`${r.name ?? r.ticker}, ${quarterLabel(r.quarter)}`, format('btc', r.btcHeld!), r.btcBasis ?? 'not reported']),
  });
  const onExchange: LineData[] = [{ id: 'exchange', label: 'Bitcoin on exchanges', color: COLORS.btc, points: weekly(exchange.points) }];
  return (
    <>
      <Frame lead question="Who holds the bitcoin?" answer={answerHolders(last)} source={[SEC, ...sources(supply)]} asOf={asOf} estimated
        note="The rest is held by people, exchanges, governments, companies that do not file in the US, and coins that are lost. No filing tells them apart."
        table={{ head: ['Quarter', 'US funds', 'US-filing companies', 'Everyone else'], rows: shares.map((r) => [quarterLabel(r.quarter), format('share', ofAll(r, r.etf)), format('share', ofAll(r, r.companies)), format('share', ofAll(r, r.other))]).reverse() }}>
        <StackedArea label="Share of all bitcoin held by US funds and US-filing companies" unit="share"
          keys={[{ id: 'companies', label: 'US-filing companies', color: HOLDER_COLORS.companies }, { id: 'etf', label: 'US Bitcoin funds', color: HOLDER_COLORS.etf }]}
          rows={shares.map((r) => ({ quarter: r.quarter, values: { etf: ofAll(r, r.etf), companies: ofAll(r, r.companies) } }))} />
      </Frame>
      <div className="grid">
        <Frame question="How much does each fund hold?" source={[SEC]} asOf={asOf} estimated table={table(funds)}>
          <RankedBars label="Bitcoin held by each US fund" unit="btc" rows={ranked(funds, HOLDER_COLORS.etf)} />
        </Frame>
        <Frame question="Which US-filing companies hold the most?" source={[SEC]} asOf={asOf} estimated table={table(companies)}
          note="Companies that do not file with the SEC, such as Metaplanet in Japan, are missing. So are a few whose reports mix bitcoin with other coins. Methods lists them.">
          <RankedBars label="Bitcoin held by US-filing companies" unit="btc" rows={ranked(companies, HOLDER_COLORS.companies)} />
        </Frame>
        <div className="wide">
          <Frame question="How much bitcoin sits on exchanges?" source={sources(exchange)} asOf={longDate(exchange.lastDate)} estimated
            note="Weekly averages, and Coin Metrics may revise recent weeks. Exchanges also hold coins for funds and companies, so do not add this to the figures above." table={linesTable(onExchange, 'btc')}>
            <Lines label="Bitcoin held on exchanges" unit="btc" series={onExchange} ranges initialYears={5} zero filled />
          </Frame>
        </div>
      </div>
    </>
  );
}
