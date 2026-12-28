import { previousQuarter } from '../quarters';
import type { CompanyQuarter, FundQuarter } from '../types';

export const COVERAGE = 0.9;
type Holding = { ticker: string; quarter: string; btcHeld: number | null; arrivedBtc?: number };

export type QuarterTotal = {
  quarter: string; inflow: number; outflow: number; net: number; cumulativeNet: number;
  fundsIncluded: number; fundsKnown: number; complete: boolean;
};

export function quarterTotals(rows: FundQuarter[]): QuarterTotal[] {
  let cumulativeNet = 0;
  return [...new Set(rows.map((r) => r.quarter))].sort().map((quarter) => {
    const now = rows.filter((r) => r.quarter === quarter);
    const before = rows.filter((r) => r.quarter === previousQuarter(quarter));
    const included = now.filter((r) => r.inflowUsd !== null && r.outflowUsd !== null);
    const tickers = new Set(included.map((r) => r.ticker));
    const base = before.length ? before : now;
    const held = (rs: FundQuarter[]) => rs.reduce((a, r) => a + (r.btcHeld ?? 0), 0);
    const inflow = included.reduce((a, r) => a + r.inflowUsd!, 0);
    const outflow = included.reduce((a, r) => a + r.outflowUsd!, 0);
    cumulativeNet += inflow - outflow;
    return {
      quarter, inflow, outflow, net: inflow - outflow, cumulativeNet,
      fundsIncluded: included.length,
      fundsKnown: new Set([...now, ...before].map((r) => r.ticker)).size,
      complete: held(base.filter((r) => tickers.has(r.ticker))) >= COVERAGE * held(base),
    };
  });
}

export type AbsorptionInput = {
  funds: FundQuarter[]; companies: CompanyQuarter[];
  minted: (quarter: string) => number; openedEmpty: Record<string, string>;
};
export type Absorption = {
  quarter: string; minted: number; etfNet: number; companyNet: number; minerNet: number; transferredIn: number; ratio: number;
};

/** Change in coins held by everyone seen in both quarters, or null when too few have filed. */
function change(rows: Holding[], quarter: string, openedEmpty: Record<string, string> = {}): { net: number; arrived: number } | null {
  const at = (q: string) => new Map(rows.filter((r) => r.quarter === q && r.btcHeld !== null).map((r) => [r.ticker, r.btcHeld!]));
  const now = at(quarter), before = at(previousQuarter(quarter));
  const total = [...before.values()].reduce((a, v) => a + v, 0);
  const filed = [...before].reduce((a, [t, v]) => a + (now.has(t) ? v : 0), 0);
  if (!before.size || filed < COVERAGE * total) return null;
  let net = 0, arrived = 0;
  for (const [ticker, held] of now) {
    if (before.has(ticker) || openedEmpty[ticker] === quarter) net += held - (before.get(ticker) ?? 0);
    else arrived += held;
  }
  for (const r of rows) {
    if (r.quarter !== quarter || !r.arrivedBtc || !before.has(r.ticker)) continue;
    net -= r.arrivedBtc;
    arrived += r.arrivedBtc;
  }
  return { net, arrived };
}

export function absorption(quarter: string, input: AbsorptionInput): Absorption | null {
  const miners = input.companies.filter((c) => c.miner);
  const etf = change(input.funds, quarter, input.openedEmpty);
  const company = change(input.companies.filter((c) => !c.miner), quarter, input.openedEmpty);
  if (!etf || !company) return null;
  const minted = input.minted(quarter);
  return {
    quarter, minted, etfNet: etf.net, companyNet: company.net,
    minerNet: change(miners, quarter)?.net ?? 0,
    transferredIn: etf.arrived + company.arrived,
    ratio: (etf.net + company.net) / minted,
  };
}
