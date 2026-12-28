import type { CompanyQuarter, FundQuarter } from '../types';

const MAX_SHARE = 0.05, MAX_JUMP = 3;

export function checkHolding(btc: number, supply: number, previous: number | null, allow: boolean): 'ok' | 'blocked' {
  if (allow) return 'ok';
  return btc > MAX_SHARE * supply || (previous !== null && (btc > MAX_JUMP * previous || btc < previous / MAX_JUMP)) ? 'blocked' : 'ok';
}

export type HolderShare = { quarter: string; etf: number; companies: number; other: number };

/** Only quarters both groups cover; `supplyAt` gives the coins in existence at the quarter's end. */
export function holderShares(funds: FundQuarter[], companies: CompanyQuarter[], supplyAt: (quarter: string) => number): HolderShare[] {
  const quarters = [...new Set(companies.map((c) => c.quarter))].filter((q) => funds.some((f) => f.quarter === q)).sort();
  return quarters.map((quarter) => {
    const sum = (rows: { quarter: string; btcHeld: number | null }[]) =>
      rows.reduce((a, r) => a + (r.quarter === quarter ? r.btcHeld ?? 0 : 0), 0);
    const etf = sum(funds), held = sum(companies);
    return { quarter, etf, companies: held, other: supplyAt(quarter) - etf - held };
  });
}
