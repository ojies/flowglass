import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { checkHolding } from '@/lib/calc/holders';
import { previousQuarter, quarterEnd } from '@/lib/quarters';
import { fundQuarterSchema, seriesSchema, type FundQuarter } from '@/lib/types';
import configs from './funds.json';
import { getJson, type Fetch } from './http';
import type { Result } from './runner';
import { parseFund, type FundConfig } from './sec';

export const factsUrl = (cik: number) => `https://data.sec.gov/api/xbrl/companyfacts/CIK${String(cik).padStart(10, '0')}.json`;

export type Gap = { ticker: string; quarter: string; missing: string };
export const gapsIn = (rows: FundQuarter[]): Gap[] => rows.flatMap((r) => [
  ...(r.inflowUsd === null ? ['inflow'] : []),
  ...(r.outflowUsd === null ? ['outflow'] : []),
  ...(r.btcHeld === null ? ['bitcoin held'] : []),
].map((missing) => ({ ticker: r.ticker, quarter: r.quarter, missing })));

export function describeGaps(gaps: Gap[]): string | undefined {
  const where = [...new Set(gaps.map((g) => `${g.ticker} ${g.quarter}`))];
  return where.length ? `blocked: ${where.join('; ')}` : undefined;
}

const SIDES = ['inflowUsd', 'outflowUsd', 'btcHeld'] as const;
/** Withholds impossible holdings, and keeps a past quarter's last good row when a new filing breaks it. */
export function keepGood(rows: FundQuarter[], old: FundQuarter[], supplyAt: (quarter: string) => number, reviewed: (ticker: string, quarter: string) => boolean = () => false) {
  const key = (r: FundQuarter) => `${r.ticker} ${r.quarter}`;
  const before = new Map(old.map((r) => [key(r), r])), held = new Map<string, number>();
  const blocked: string[] = [];
  const kept = rows.map((row) => {
    let r = row;
    if (r.btcHeld !== null) {
      const previous = held.get(`${r.ticker} ${previousQuarter(r.quarter)}`) ?? null;
      if (checkHolding(r.btcHeld, supplyAt(r.quarter), previous, reviewed(r.ticker, r.quarter)) === 'blocked') r = { ...r, btcHeld: null, btcBasis: null };
    }
    const was = before.get(key(r));
    if (was && SIDES.some((s) => r[s] === null && was[s] !== null)) r = was;
    if (r !== row) blocked.push(key(r));
    if (r.btcHeld !== null) held.set(key(r), r.btcHeld);
    return r;
  });
  return { rows: kept, blocked };
}

export async function collectFunds(dir: string, fetch: Fetch = globalThis.fetch): Promise<Result> {
  try {
    const price = new Map(seriesSchema.parse(JSON.parse(readFileSync(join(dir, 'btc-price.json'), 'utf8'))).points);
    const supply = new Map(seriesSchema.parse(JSON.parse(readFileSync(join(dir, 'btc-supply.json'), 'utf8'))).points);
    const file = join(dir, 'fund-quarters.json');
    const parsed: FundQuarter[] = [];
    for (const cfg of configs as FundConfig[]) {
      parsed.push(...parseFund(await getJson(fetch, factsUrl(cfg.cik)), cfg, (d) => price.get(d) ?? null));
      await new Promise((r) => setTimeout(r, 250));
    }
    const old = existsSync(file) ? z.array(fundQuarterSchema).parse(JSON.parse(readFileSync(file, 'utf8'))) : [];
    // A quarter with no supply figure yet has not ended, so nothing in it can pass.
    const { rows, blocked } = keepGood(parsed, old, (q) => supply.get(quarterEnd(q)) ?? 0,
      (ticker, q) => (configs as FundConfig[]).find((c) => c.ticker === ticker)?.reviewed?.includes(q) ?? false);
    z.array(fundQuarterSchema).min(1).parse(rows);
    const gaps = gapsIn(rows), named = blocked.map((b) => ({ ticker: b.split(' ')[0]!, quarter: b.split(' ')[1]!, missing: 'check' }));
    const reason = describeGaps([...gaps, ...named]);
    const body = `${JSON.stringify(rows, null, 1)}\n`;
    if (existsSync(file)) {
      if (readFileSync(file, 'utf8') === body) return { status: 'unchanged', reason };
      if (rows.length < old.length) throw new Error(`fund history shrank from ${old.length} to ${rows.length} rows`);
    }
    writeFileSync(file, body);
    writeFileSync(join(dir, 'fund-gaps.json'), `${JSON.stringify(gaps, null, 1)}\n`);
    return { status: 'updated', reason };
  } catch (e) {
    return { status: 'failed', reason: e instanceof Error ? e.message.slice(0, 500) : String(e) };
  }
}
