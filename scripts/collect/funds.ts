import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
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

export async function collectFunds(dir: string, fetch: Fetch = globalThis.fetch): Promise<Result> {
  try {
    const price = new Map(seriesSchema.parse(JSON.parse(readFileSync(join(dir, 'btc-price.json'), 'utf8'))).points);
    const rows: FundQuarter[] = [];
    for (const cfg of configs as FundConfig[]) {
      rows.push(...parseFund(await getJson(fetch, factsUrl(cfg.cik)), cfg, (d) => price.get(d) ?? null));
      await new Promise((r) => setTimeout(r, 250));
    }
    z.array(fundQuarterSchema).min(1).parse(rows);
    const gaps = gapsIn(rows), reason = describeGaps(gaps);
    const file = join(dir, 'fund-quarters.json'), body = `${JSON.stringify(rows, null, 1)}\n`;
    if (existsSync(file)) {
      const old = readFileSync(file, 'utf8');
      if (old === body) return { status: 'unchanged', reason };
      const before = (JSON.parse(old) as FundQuarter[]).length;
      if (rows.length < before) throw new Error(`fund history shrank from ${before} to ${rows.length} rows`);
    }
    writeFileSync(file, body);
    writeFileSync(join(dir, 'fund-gaps.json'), `${JSON.stringify(gaps, null, 1)}\n`);
    return { status: 'updated', reason };
  } catch (e) {
    return { status: 'failed', reason: e instanceof Error ? e.message.slice(0, 500) : String(e) };
  }
}
