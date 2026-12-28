import type { LineData } from '@/components/charts/Lines';
import { COLORS } from '@/components/charts/theme';
import { cpiByMonth, drawdown, lastCommonMonth, moneyIndexes, type MoneyId, type MoneyInput } from './calc/money';
import { readSeries } from './data';

export const MONEY_STYLE: Record<MoneyId, { label: string; color: string; dashed?: boolean }> = {
  btc: { label: 'Bitcoin', color: COLORS.btc },
  gold: { label: 'Gold', color: COLORS.gold },
  'usd-tbill': { label: 'Treasury bills', color: COLORS.tbill },
  eur: { label: 'Euros', color: COLORS.eur },
  'usd-idle': { label: 'Idle dollars', color: COLORS.idle, dashed: true },
};
const ORDER: MoneyId[] = ['btc', 'gold', 'usd-tbill', 'eur', 'usd-idle'];
const FROM = '2012-01';

export const readMoneys = (): MoneyInput => ({
  btc: readSeries('btc-price'), gold: readSeries('gold'), eurusd: readSeries('eurusd'),
  tbill: readSeries('tbill-3m'), ecb: readSeries('ecb-deposit'), cpi: readSeries('cpi'),
});

/** Monthly lines for every money: buying power, and depth below the earlier peak in dollars. */
export function moneyLines(input: MoneyInput): { buyingPower: LineData[]; falls: LineData[] } {
  const to = lastCommonMonth(input), values = moneyIndexes(input, FROM, to), cpi = cpiByMonth(input.cpi);
  const months = [...cpi.keys()].filter((m) => m >= FROM && m <= to).sort();
  const lines = (f: (v: number[]) => number[]) => ORDER.map((id) => ({
    id, ...MONEY_STYLE[id], points: f(values[id]).map((v, i): [string, number] => [`${months[i]}-01`, v]),
  }));
  return {
    buyingPower: lines((v) => v.map((x, i) => (100 * (x / v[0]!)) / (cpi.get(months[i]!)! / cpi.get(FROM)!))),
    falls: lines(drawdown),
  };
}
