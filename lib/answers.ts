import type { Absorption, QuarterTotal } from './calc/flows';
import type { HolderShare } from './calc/holders';
import type { MoneyId, MoneyRow } from './calc/money';
import { format, monthYear, signed } from './format';
import { quarterLabel } from './quarters';

export function answerFlows(rows: QuarterTotal[]): string {
  const r = rows.findLast((x) => x.complete);
  if (!r) return 'No quarter has enough fund reports yet.';
  const way = r.net > 0 ? 'more came in than went out' : r.net < 0 ? 'more went out than came in' : 'as much came in as went out';
  return `In ${quarterLabel(r.quarter)}, ${way} of US Bitcoin funds: ${format('usd', r.inflow)} in, ${format('usd', r.outflow)} out, a net ${signed('usd', r.net)}.`;
}

export function answerMoney(rows: MoneyRow[], years: number): string {
  const row = (id: MoneyId) => rows.find((r) => r.money === id)!;
  const moved = (id: MoneyId) => {
    const v = row(id).realReturn;
    return v === 0 ? 'held level' : `${v > 0 ? 'gained' : 'lost'} ${format('share', Math.abs(v))} a year`;
  };
  return `In the ${years} year${years > 1 ? 's' : ''} to ${monthYear(row('btc').to)}, after US inflation, idle dollars ${moved('usd-idle')}, `
    + `dollars in Treasury bills ${moved('usd-tbill')} and Bitcoin ${moved('btc')}. Along the way Bitcoin’s monthly average price fell as much as ${format('share', Math.abs(row('btc').worstFall))}.`;
}

export function answerHolders(r: HolderShare): string {
  const total = r.etf + r.companies + r.other;
  return `At the end of ${quarterLabel(r.quarter)}, US Bitcoin funds and US-filing companies held ${format('share', (r.etf + r.companies) / total)} of all bitcoin: `
    + `funds ${format('share', r.etf / total)}, companies ${format('share', r.companies / total)}.`;
}

export function answerAbsorption(r: Absorption): string {
  const net = r.etfNet + r.companyNet, mined = `${format('btc', r.minted)} mined`;
  const when = `In ${quarterLabel(r.quarter)}, funds and companies`;
  if (net < 0) return `${when} together sold ${format('btc', -net)}, on top of ${mined}.`;
  const size = r.ratio >= 1 ? `${format('ratio', r.ratio).replace('×', '')} times` : `${Math.round(r.ratio * 100)}% of`;
  return `${when} added ${format('btc', net)}, ${size} the ${mined}.`;
}

/** Both figures are 30-day averages of BTC paid per day. */
export function answerUse(now: number, yearAgo: number): string {
  const change = now / yearAgo - 1;
  const move = Math.abs(change) < 0.005 ? 'unchanged' : `${change > 0 ? 'up' : 'down'} ${format('share', Math.abs(change))}`;
  return `People paid about ${format('btc', now)} a day to use the network over the last 30 days, ${move} from a year earlier.`;
}

export const answerSize = (btc: number, m2: number): string =>
  `All bitcoin is worth ${format('usd', btc)}, equal to ${format('share', btc / m2)} of the US money supply.`;
