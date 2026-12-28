import type { Metadata } from 'next';
import { Columns } from '@/components/charts/Columns';
import { Frame } from '@/components/charts/Frame';
import { RankedBars } from '@/components/charts/RankedBars';
import { COLORS, HOLDER_COLORS } from '@/components/charts/theme';
import { answerAbsorption } from '@/lib/answers';
import { readSeries } from '@/lib/data';
import { format, signed } from '@/lib/format';
import { readAbsorption, readFiledFunds } from '@/lib/holdings';
import { previousQuarter, quarterLabel } from '@/lib/quarters';
import { SEC, sources } from '@/lib/view';

export const metadata: Metadata = { title: 'Who’s absorbing it', description: 'New bitcoin mined each quarter against the coins funds and companies add.' };

export default function AbsorptionPage() {
  const rows = readAbsorption(), last = rows.at(-1)!, asOf = quarterLabel(last.quarter), funds = readFiledFunds();
  const held = (q: string) => new Map(funds.filter((f) => f.quarter === q && f.btcHeld !== null).map((f) => [f.ticker, f.btcHeld!]));
  const now = held(last.quarter), before = held(previousQuarter(last.quarter));
  const moves = [...now].filter(([t]) => before.has(t)).map(([t, v]) => ({ id: t, label: t, value: Math.round(v - before.get(t)!) })).sort((a, b) => b.value - a.value)
    .map((r) => ({ ...r, color: r.value < 0 ? COLORS.out : COLORS.in }));
  return (
    <>
      <Frame lead question="Who is absorbing the new coins?" answer={answerAbsorption(last)} source={[SEC, ...sources(readSeries('btc-issued'))]} asOf={asOf} estimated
        note="Coins that arrive through a merger or a company joining the list are not counted as buying. The change in coins that miners hold is in the table, not the bars."
        table={{ head: ['Quarter', 'Mined', 'Funds', 'Companies', 'Change in miners’ holdings', 'Arrived by merger or listing'], rows: rows.map((r) => [quarterLabel(r.quarter), format('btc', r.minted), signed('btc', r.etfNet), signed('btc', r.companyNet), r.minerNet === null ? 'not reported' : signed('btc', r.minerNet), format('btc', r.transferredIn)]).reverse() }}>
        <Columns label="New bitcoin against the change in fund and company holdings" unit="btc" height={380}
          keys={[{ id: 'minted', label: 'Newly mined', color: COLORS.quiet }, { id: 'etf', label: 'Change in US funds', color: HOLDER_COLORS.etf }, { id: 'company', label: 'Change in US-filing companies', color: HOLDER_COLORS.companies }]}
          rows={rows.map((r) => ({ quarter: r.quarter, values: { minted: r.minted, etf: r.etfNet, company: r.companyNet } }))} />
      </Frame>
      <div className="grid">
        <Frame question="Which funds added coins, and which lost them?" source={[SEC]} asOf={asOf} estimated
          note={`Change in ${asOf}. Blue is more coins, red is fewer. Funds pay fees in bitcoin, so a small fall can happen with no one leaving.`}
          table={{ head: ['Fund', 'Change'], rows: moves.map((m) => [m.label, signed('btc', m.value)]) }}>
          <RankedBars label="Change in bitcoin held, by fund" unit="btc" rows={moves} plus />
        </Frame>
        <Frame question="How many of the new coins did they absorb?" source={[SEC, ...sources(readSeries('btc-issued'))]} asOf={asOf} estimated
          note="Coins added by funds and companies, divided by coins mined. Above 1× they took more than miners made, so someone else let coins go."
          table={{ head: ['Quarter', 'Added per coin mined'], rows: rows.map((r) => [quarterLabel(r.quarter), format('ratio', r.ratio)]).reverse() }}>
          <Columns label="Coins added per coin mined" unit="ratio" keys={[{ id: 'ratio', label: 'Added per coin mined', color: COLORS.btc }]}
            rows={rows.map((r) => ({ quarter: r.quarter, values: { ratio: r.ratio } }))} />
        </Frame>
      </div>
    </>
  );
}
