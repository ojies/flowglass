import companies from '@/scripts/collect/companies.json';
import funds from '@/scripts/collect/funds.json';
import { absorption, filedQuarters, type Absorption } from './calc/flows';
import { holderShares, type HolderShare } from './calc/holders';
import { readCompanyQuarters, readFundQuarters, readSeries } from './data';
import { quarterContaining, quarterEnd } from './quarters';

/** Company filings carry comparable coin counts from here on. */
export const HOLDERS_FROM = '2024Q4';

const openedEmpty = Object.fromEntries([...funds, ...companies]
  .flatMap((c) => ('openedEmpty' in c && c.openedEmpty ? [[c.ticker, c.openedEmpty]] : [])));

/** Quarters still being filed stay out until they can be compared. */
export const readFiledFunds = () => filedQuarters(readFundQuarters());
export const readFiledCompanies = () => filedQuarters(readCompanyQuarters());

export function readAbsorption(): Absorption[] {
  const minted = new Map<string, number>();
  for (const [d, v] of readSeries('btc-issued').points) minted.set(quarterContaining(d), (minted.get(quarterContaining(d)) ?? 0) + v);
  const input = { funds: readFundQuarters(), companies: readCompanyQuarters(), minted: (q: string) => minted.get(q)!, openedEmpty };
  return [...new Set(input.companies.map((c) => c.quarter))].filter((q) => q > HOLDERS_FROM).sort()
    .flatMap((q) => absorption(q, input) ?? []);
}

export function readHolderShares(): HolderShare[] {
  const supply = new Map(readSeries('btc-supply').points);
  return holderShares(readFiledFunds(), readFiledCompanies(), (q) => supply.get(quarterEnd(q))!)
    .filter((r) => r.quarter >= HOLDERS_FROM);
}
