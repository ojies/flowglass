import { Columns } from '@/components/charts/Columns';
import { Frame } from '@/components/charts/Frame';
import { Lines, type LineData } from '@/components/charts/Lines';
import { RiskMap, type Period } from '@/components/charts/RiskMap';
import { COLORS } from '@/components/charts/theme';
import { answerMoney } from '@/lib/answers';
import { quarterTotals } from '@/lib/calc/flows';
import { compareMoneys, monthlyAverage } from '@/lib/calc/money';
import { readSeries } from '@/lib/data';
import { readFiledFunds } from '@/lib/holdings';
import { format, longDate, monthYear, signed } from '@/lib/format';
import { MONEY_STYLE, moneyLines, readMoneys } from '@/lib/moneys';
import { quarterContaining, quarterLabel } from '@/lib/quarters';
import { average, linesTable, SEC, sources } from '@/lib/view';

const YEARS = [1, 3, 5, 10] as const;

export default function Home() {
  const input = readMoneys(), real = readSeries('real-10y');
  const rows = YEARS.map((years) => ({ years, rows: compareMoneys(years, input) }));
  const periods: Period[] = rows.map(({ years, rows: r }) => ({
    years, from: r[0]!.from, to: r[0]!.to,
    points: r.map((x) => ({ id: x.money, ...MONEY_STYLE[x.money], realReturn: x.realReturn, risk: x.risk, worstFall: x.worstFall })),
  }));
  const asOf = monthYear(`${periods[0]!.to}-01`);
  const { buyingPower, falls } = moneyLines(input);

  const bill = monthlyAverage(input.tbill).points, ecb = monthlyAverage(input.ecb).points;
  const none = bill.map(([d]): [string, number] => [d, 0]);
  const pays: LineData[] = [
    { id: 'usd-tbill', ...MONEY_STYLE['usd-tbill'], points: bill },
    { id: 'eur', ...MONEY_STYLE.eur, points: ecb },
    { id: 'gold', ...MONEY_STYLE.gold, points: none },
    { id: 'btc', ...MONEY_STYLE.btc, dashed: true, points: none },
  ];

  const flows = quarterTotals(readFiledFunds());
  const yields = new Map(flows.map((f) => [f.quarter, average(real.points.filter(([d]) => quarterContaining(d) === f.quarter))]));

  return (
    <>
      <Frame lead question="What does each money pay you, and what can it cost you?" answer={answerMoney(rows[1]!.rows, 3)}
        source={sources(input.btc, input.gold, input.tbill, input.ecb, input.cpi)} asOf={asOf}
        note="Every money uses monthly average prices, which makes all of them look calmer than daily prices would. Euros earn the European Central Bank’s deposit rate, which is what banks get."
        table={{
          head: ['Money and period', 'Yearly change in buying power', 'Risk', 'Worst fall, monthly average'],
          rows: periods.flatMap((p) => p.points.map((x) => [`${x.label}, ${p.years} year${p.years > 1 ? 's' : ''}`, signed('share', x.realReturn), format('share', x.risk), format('share', x.worstFall)])),
        }}>
        <RiskMap periods={periods} initial={3} label="Yearly change in buying power against risk, for five kinds of money" />
      </Frame>
      <div className="grid">
        <Frame question="What interest does each money pay?" source={sources(input.tbill, input.ecb)} asOf={longDate(input.tbill.lastDate)}
          note="Bitcoin and gold pay no interest, so both sit at zero. Idle dollars pay nothing either. Bitcoin lending rates are left out because they come from a borrower who can fail."
          table={linesTable(pays, 'pct', true)}>
          <Lines label="Yearly interest rate on each money" unit="pct" series={pays} zero monthly />
        </Frame>
        <Frame question="What did $100 become, after inflation?" source={sources(input.btc, input.gold, input.tbill, input.ecb, input.cpi)} asOf={asOf}
          note="Each line restarts at $100 on the left edge of the view. Interest is included."
          table={linesTable(buyingPower, 'hundred', true)}>
          <Lines label="Buying power of $100 held in each money" unit="hundred" series={buyingPower} ranges initialYears={3} allowLog rebase monthly />
        </Frame>
        <Frame question="How far did each money fall from its peak?" source={sources(input.btc, input.gold, input.tbill, input.ecb)} asOf={asOf}
          note="Measured in dollars, before inflation, from the highest month since 2012."
          table={linesTable(falls, 'share', true)}>
          <Lines label="Fall below the earlier peak" unit="share" series={falls} zero monthly />
        </Frame>
        <Frame question="Does yield move money?" source={[...sources(real), SEC]} asOf={quarterLabel(flows.at(-1)!.quarter)}
          answer="Top: the yield on 10-year US Treasuries after expected inflation. Bottom: net money into US Bitcoin funds."
          note="Moving together does not show cause."
          table={{ head: ['Quarter', 'Yield after inflation', 'Net money into funds'], rows: flows.map((f) => [quarterLabel(f.quarter), format('pct', yields.get(f.quarter)!), f.complete ? signed('usd', f.net) : 'incomplete']).reverse() }}>
          <Columns label="10-year Treasury yield after inflation, average for the quarter" unit="pct" height={150} keys={[{ id: 'y', label: 'Yield after inflation', color: COLORS.tbill }]}
            rows={flows.map((f) => ({ quarter: f.quarter, values: { y: yields.get(f.quarter)! } }))} />
          <Columns label="Net money into US Bitcoin funds" unit="usd" height={190} keys={[{ id: 'n', label: 'Net flow', color: COLORS.in }]} negative={COLORS.out}
            rows={flows.map((f) => ({ quarter: f.quarter, values: { n: f.complete ? f.net : null } }))} />
        </Frame>
      </div>
    </>
  );
}
