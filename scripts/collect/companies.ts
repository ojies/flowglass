import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { checkHolding } from '@/lib/calc/holders';
import { previousQuarter, quarterContaining, quarterEnd } from '@/lib/quarters';
import { companyQuarterSchema, seriesSchema, type CompanyQuarter } from '@/lib/types';
import configs from './companies.json';
import { factsUrl } from './funds';
import { getJson, type Fetch } from './http';
import type { Result } from './runner';
import { rowsFor, usd, type Fact, type Facts } from './sec';

export type CompanyConfig = {
  ticker: string; name: string; cik: number; miner: boolean;
  /** Quarters whose jump was checked by hand against the filing. */
  reviewed?: string[];
  /** Coins received in a merger or contribution. */
  arrivals?: Record<string, number>;
  /** Counts read from the report's text where its data tags lack them. */
  fromFilings?: Record<string, { btc: number; filing: string }>;
  /** Coins are pledged and leave the balance sheet, so dollar value cannot check the count. */
  trustCount?: boolean;
  /** Quarter the company first bought bitcoin. */
  openedEmpty?: string;
};
const FIRST_QUARTER = '2024Q1';

/** Fiscal quarters end up to six weeks from a calendar quarter's end. */
export function calendarQuarter(date: string): string {
  return quarterContaining(new Date(Date.parse(date) - 45 * 86_400_000).toISOString());
}

export function parseHoldings(raw: unknown, cfg: CompanyConfig, priceOn: (date: string) => number | null): CompanyQuarter[] {
  const facts = raw as Facts;
  const instants = (tag: string, unit: (u: string) => boolean) => {
    const out = new Map<string, Fact>();
    for (const r of rowsFor(facts, tag, unit).filter((x) => !x.start)) {
      const q = calendarQuarter(r.end), old = out.get(q);
      if (!old || r.end > old.end || (r.end === old.end && r.val > old.val)) out.set(q, r);
    }
    return out;
  };
  const coins = instants('CryptoAssetNumberOfUnits', (u) => !usd(u));
  const total = instants('CryptoAssetFairValue', usd);
  const current = instants('CryptoAssetFairValueCurrent', usd), rest = instants('CryptoAssetFairValueNoncurrent', usd);

  const filed = cfg.fromFilings ?? {};
  const quarters = [...new Set([...Object.keys(filed), ...[coins, total, current, rest].flatMap((m) => [...m.keys()])])]
    .filter((q) => q >= (cfg.openedEmpty ?? FIRST_QUARTER)).sort();

  return quarters.flatMap((quarter): CompanyQuarter[] => {
    const value = [total, current, rest].map((m) => m.get(quarter));
    const dollars = Math.max(value[0]?.val ?? 0, (value[1]?.val ?? 0) + (value[2]?.val ?? 0));
    const source = value.find(Boolean), count = coins.get(quarter);
    const price = source ? priceOn(source.end) : null;
    const implied = dollars && price ? dollars / price : null;
    const base = { ticker: cfg.ticker, name: cfg.name, quarter, arrivedBtc: cfg.arrivals?.[quarter] ?? 0, miner: cfg.miner };
    const text = filed[quarter];
    if (text) return [{ ...base, btcHeld: text.btc, btcBasis: 'reported', filing: text.filing }];
    // A count far from its own dollar value is a component or on the wrong scale.
    if (count && (cfg.trustCount || implied === null || (count.val > implied / 1.25 && count.val < implied * 1.25))) {
      return [{ ...base, btcHeld: count.val, btcBasis: 'reported', filing: count.accn }];
    }
    return implied ? [{ ...base, btcHeld: implied, btcBasis: 'estimated', filing: source!.accn }] : [];
  });
}

export async function collectCompanies(dir: string, fetch: Fetch = globalThis.fetch): Promise<Result> {
  try {
    const read = (id: string) => new Map(seriesSchema.parse(JSON.parse(readFileSync(join(dir, `${id}.json`), 'utf8'))).points);
    const price = read('btc-price'), supply = read('btc-supply');
    const rows: CompanyQuarter[] = [], blocked: string[] = [];
    for (const cfg of configs as CompanyConfig[]) {
      const seen = new Map<string, number>();
      for (const r of parseHoldings(await getJson(fetch, factsUrl(cfg.cik)), cfg, (d) => price.get(d) ?? null)) {
        const coins = supply.get(quarterEnd(r.quarter));
        const verdict = coins ? checkHolding(r.btcHeld - r.arrivedBtc, coins, seen.get(previousQuarter(r.quarter)) ?? null, cfg.reviewed?.includes(r.quarter) ?? false) : 'blocked';
        if (verdict === 'blocked') { blocked.push(`${r.ticker} ${r.quarter} ${Math.round(r.btcHeld)}`); continue; }
        seen.set(r.quarter, r.btcHeld);
        rows.push(r);
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    z.array(companyQuarterSchema).min(1).parse(rows);
    const file = join(dir, 'company-quarters.json'), body = `${JSON.stringify(rows, null, 1)}\n`;
    const reason = blocked.length ? `blocked: ${blocked.join('; ')}` : undefined;
    if (existsSync(file)) {
      const old = readFileSync(file, 'utf8');
      if (old === body) return { status: 'unchanged', reason };
      const before = (JSON.parse(old) as CompanyQuarter[]).length;
      if (rows.length < before) throw new Error(`company history shrank from ${before} to ${rows.length} rows; ${reason ?? ''}`);
    }
    writeFileSync(file, body);
    return { status: 'updated', reason };
  } catch (e) {
    return { status: 'failed', reason: e instanceof Error ? e.message.slice(0, 500) : String(e) };
  }
}
