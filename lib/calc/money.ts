import type { Point, Series } from '../types';

export type MoneyId = 'usd-idle' | 'usd-tbill' | 'eur' | 'gold' | 'btc';
export const MONEYS: MoneyId[] = ['usd-idle', 'usd-tbill', 'eur', 'gold', 'btc'];
export type MoneyInput = Record<'btc' | 'gold' | 'eurusd' | 'tbill' | 'ecb' | 'cpi', Series>;
export type MoneyRow = { money: MoneyId; realReturn: number; risk: number; worstFall: number; from: string; to: string };

const DAY = 86_400_000;
const month = (d: string) => d.slice(0, 7);
const addMonths = (m: string, n: number) => {
  const i = Number(m.slice(0, 4)) * 12 + Number(m.slice(5)) - 1 + n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
};
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function monthlyAverage(s: Series): Series {
  const groups = Map.groupBy(s.points, (p) => month(p[0]));
  const points = [...groups].map(([m, ps]): Point => [`${m}-01`, mean(ps.map((p) => p[1]))]);
  return { ...s, frequency: 'M', points, lastDate: points.at(-1)![0] };
}

/** Value of 100 left to earn the prevailing yearly rate, added daily. */
export function accrue(rate: Series, start: string, end: string): Series {
  if (rate.points[0]![0] > start) throw new Error(`${rate.id} starts after ${start}`);
  const points: Point[] = [];
  let i = 0, value = 100;
  for (let t = Date.parse(start); t <= Date.parse(end); t += DAY) {
    const day = new Date(t).toISOString().slice(0, 10);
    points.push([day, value]);
    while (i + 1 < rate.points.length && rate.points[i + 1]![0] <= day) i++;
    value *= 1 + rate.points[i]![1] / 100 / 365;
  }
  return { ...rate, unit: 'index', points, lastDate: points.at(-1)![0] };
}

export const realAnnualReturn = (v0: number, v1: number, cpi0: number, cpi1: number, years: number) =>
  (v1 / v0 / (cpi1 / cpi0)) ** (1 / years) - 1;

export function annualisedRisk(returns: number[]): number {
  const m = mean(returns);
  return Math.sqrt(returns.reduce((a, r) => a + (r - m) ** 2, 0) / (returns.length - 1)) * Math.sqrt(12);
}

export function drawdown(values: number[]): number[] {
  let peak = -Infinity;
  return values.map((v) => { peak = Math.max(peak, v); return v / peak - 1; });
}

/** CPI for every month; a month BLS never published is interpolated between its neighbours. */
export function cpiByMonth(cpi: Series): Map<string, number> {
  const out = new Map<string, number>();
  cpi.points.forEach(([d, v], i) => {
    const prev = cpi.points[i - 1];
    if (prev) {
      const gap: string[] = [];
      for (let m = addMonths(month(prev[0]), 1); m < month(d); m = addMonths(m, 1)) gap.push(m);
      gap.forEach((m, k) => out.set(m, prev[1] * (v / prev[1]) ** ((k + 1) / (gap.length + 1))));
    }
    out.set(month(d), v);
  });
  return out;
}

/** Monthly dollar value of each money, ending at the last month every input covers. */
export function moneyIndexes(input: MoneyInput, from: string, to: string): Record<MoneyId, number[]> {
  const byMonth = (s: Series) => new Map(monthlyAverage(s).points.map(([d, v]) => [month(d), v]));
  const last = `${addMonths(to, 1)}-01`, start = `${from}-01`;
  const [btc, gold, fx] = [byMonth(input.btc), byMonth(input.gold), byMonth(input.eurusd)];
  const bill = byMonth(accrue(input.tbill, input.tbill.points.findLast((p) => p[0] <= start)?.[0] ?? start, last));
  const euro = byMonth(accrue(input.ecb, input.ecb.points.findLast((p) => p[0] <= start)?.[0] ?? start, last));
  const months: string[] = [];
  for (let m = from; m <= to; m = addMonths(m, 1)) months.push(m);
  const pick = (s: Map<string, number>) => months.map((m) => {
    const v = s.get(m);
    if (v === undefined) throw new Error(`no value for ${m}`);
    return v;
  });
  const euros = pick(euro), rates = pick(fx);
  return {
    'usd-idle': months.map(() => 1), 'usd-tbill': pick(bill), eur: euros.map((v, i) => v * rates[i]!),
    gold: pick(gold), btc: pick(btc),
  };
}

export function lastCommonMonth(input: MoneyInput): string {
  return [input.cpi, input.btc, input.gold, input.eurusd, input.tbill, input.ecb].map((s) => month(s.lastDate)).sort()[0]!;
}

export function compareMoneys(years: 1 | 3 | 5 | 10, input: MoneyInput): MoneyRow[] {
  const to = lastCommonMonth(input), from = addMonths(to, -12 * years);
  const values = moneyIndexes(input, from, to), cpi = cpiByMonth(input.cpi);
  return MONEYS.map((money) => {
    const v = values[money];
    return {
      money, from, to,
      realReturn: realAnnualReturn(v[0]!, v.at(-1)!, cpi.get(from)!, cpi.get(to)!, years),
      risk: annualisedRisk(v.slice(1).map((x, i) => x / v[i]! - 1)),
      worstFall: Math.min(...drawdown(v)),
    };
  });
}
