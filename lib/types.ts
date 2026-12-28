import { z } from 'zod';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const quarterKey = z.string().regex(/^\d{4}Q[1-4]$/);

export const seriesSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    unit: z.enum(['usd', 'btc', 'pct', 'count', 'ratio', 'index']),
    frequency: z.enum(['D', 'M', 'Q']),
    source: z.object({ name: z.string(), url: z.url(), licence: z.string() }),
    fetchedAt: z.string(),
    lastDate: isoDate,
    points: z.array(z.tuple([isoDate, z.number()])).min(1),
  })
  .refine((s) => s.points.every((p, i) => i === 0 || s.points[i - 1]![0] < p[0]), 'dates must increase')
  .refine((s) => s.points.at(-1)?.[0] === s.lastDate, 'lastDate must be the final point');

export const fundQuarterSchema = z.object({
  ticker: z.string().min(1),
  quarter: quarterKey,
  inflowUsd: z.number().nonnegative().nullable(),
  outflowUsd: z.number().nonnegative().nullable(),
  /** 'calculated' when one side follows from the balance sheet and is not filed itself. */
  flowBasis: z.enum(['reported', 'calculated']).nullable(),
  netAssetsUsd: z.number().nullable(),
  btcHeld: z.number().nonnegative().nullable(),
  btcBasis: z.enum(['reported', 'estimated']).nullable(),
  filing: z.string(),
});

export const companyQuarterSchema = z.object({
  ticker: z.string().min(1),
  name: z.string().min(1),
  quarter: quarterKey,
  btcHeld: z.number().nonnegative(),
  btcBasis: z.enum(['reported', 'estimated']),
  /** Coins that came with a merger or contribution, not bought in the market. */
  arrivedBtc: z.number().nonnegative(),
  miner: z.boolean(),
  filing: z.string(),
});

export type Series = z.infer<typeof seriesSchema>;
export type Point = Series['points'][number];
export type Unit = Series['unit'];
export type FundQuarter = z.infer<typeof fundQuarterSchema>;
export type CompanyQuarter = z.infer<typeof companyQuarterSchema>;
