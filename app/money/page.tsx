import type { Metadata } from 'next';
import { Frame } from '@/components/charts/Frame';
import { Lines, type LineData } from '@/components/charts/Lines';
import { COLORS } from '@/components/charts/theme';
import { answerSize } from '@/lib/answers';
import { monthlyAverage } from '@/lib/calc/money';
import { readSeries } from '@/lib/data';
import { monthYear } from '@/lib/format';
import type { Point, Series } from '@/lib/types';
import { linesTable, sources } from '@/lib/view';

export const metadata: Metadata = { title: 'Against other money', description: 'Bitcoin’s size and supply growth beside US dollars, federal debt and gold.' };

const since = (points: Point[], d: string) => points.filter((p) => p[0] >= d);
/** Growth from the same month a year earlier, in percent. */
function yearly(points: Point[]): Point[] {
  const at = new Map(points);
  return points.flatMap(([d, v]): Point[] => {
    const before = at.get(`${Number(d.slice(0, 4)) - 1}${d.slice(4)}`);
    return before === undefined ? [] : [[d, (v / before - 1) * 100]];
  });
}

export default function Money() {
  const price = readSeries('btc-price'), supply = readSeries('btc-supply'), m2 = readSeries('m2'), debt = readSeries('us-debt'), gold = readSeries('gold');
  const until = (s: Series) => monthlyAverage(s).points.filter(([d]) => d <= m2.lastDate);
  const coins = until(supply), prices = new Map(until(price)), ounces = new Map(gold.points);
  const value = coins.map(([d, v]): Point => [d, v * prices.get(d)!]);
  const size: LineData[] = [
    { id: 'debt', label: 'US federal debt', color: COLORS.tbill, points: until(debt) },
    { id: 'm2', label: 'US dollars (M2)', color: COLORS.idle, dashed: true, points: since(m2.points, '2011-01-01') },
    { id: 'btc', label: 'Bitcoin', color: COLORS.btc, points: value },
  ];
  const growth: LineData[] = [
    { id: 'btc', label: 'Bitcoin', color: COLORS.btc, points: since(yearly(coins), '2013-01-01') },
    { id: 'm2', label: 'US dollars (M2)', color: COLORS.idle, dashed: true, points: since(yearly(m2.points), '2013-01-01') },
  ];
  const inGold: LineData[] = [{ id: 'gold', label: 'One bitcoin in gold', color: COLORS.btc, points: monthlyAverage(price).points.flatMap(([d, v]): Point[] => (ounces.has(d) ? [[d, v / ounces.get(d)!]] : [])) }];
  const asOf = monthYear(m2.lastDate);
  return (
    <>
      <Frame lead question="How big is Bitcoin beside other money?" answer={answerSize(value.at(-1)![1], m2.points.at(-1)![1])} source={sources(price, m2, debt)} asOf={asOf}
        note="On the log scale each step up is ten times bigger. M2 is cash, bank deposits and retail money funds. Gold is missing because we have not found an open source for how much exists."
        table={linesTable(size, 'usd', true)}>
        <Lines label="Total value of bitcoin, US dollars and US federal debt" unit="usd" series={size} height={380} allowLog initialScale="log" monthly />
      </Frame>
      <div className="grid">
        <Frame question="How fast does each supply grow?" source={sources(supply, m2)} asOf={asOf}
          note="Change from the same month a year earlier." table={linesTable(growth, 'pct', true)}>
          <Lines label="Yearly growth in the supply of bitcoin and US dollars" unit="pct" series={growth} zero monthly />
        </Frame>
        <Frame question="How much gold does one bitcoin get you?" source={sources(price, gold)} asOf={monthYear(gold.lastDate)}
          note="Troy ounces, from monthly average prices." table={linesTable(inGold, 'ounces', true)}>
          <Lines label="Price of one bitcoin in ounces of gold" unit="ounces" series={inGold} ranges initialYears={10} allowLog monthly filled />
        </Frame>
      </div>
    </>
  );
}
