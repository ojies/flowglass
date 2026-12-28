import type { FundQuarter } from '@/lib/types';

export type FundConfig = {
  ticker: string; cik: number;
  inTags: string[]; outTags: string[]; netTags: string[]; incomeTags: string[];
  assetsTags: string[]; btcTags: string[]; fairValueTags: string[];
  /** Quarter the fund opened with nothing held before it; earlier filings are ignored. */
  openedEmpty?: string;
  /** Assets moved in (+) or out (−) without a purchase or redemption, such as a spin-off. */
  transfersUsd?: Record<string, number>;
};
type Fact = { start?: string; end: string; val: number; accn: string; filed: string };
type Facts = { facts: Record<string, Record<string, { units: Record<string, Fact[]> }>> };
type Found = { value: number; accn: string };

const FIRST_QUARTER = '2024Q1';
const TOLERANCE = 0.01;
const ENDS = ['03-31', '06-30', '09-30', '12-31'];

export const quarterEnd = (q: string) => `${q.slice(0, 4)}-${ENDS[Number(q[5]) - 1]}`;
export const previousQuarter = (q: string) =>
  q[5] === '1' ? `${Number(q.slice(0, 4)) - 1}Q4` : `${q.slice(0, 5)}${Number(q[5]) - 1}`;
export function quarterOf(date: string): string | null {
  const i = ENDS.indexOf(date.slice(5));
  return i < 0 ? null : `${date.slice(0, 4)}Q${i + 1}`;
}
const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;

export function ytdToQuarters(totals: (number | null)[]): (number | null)[] {
  return totals.map((t, i) => {
    const before = i === 0 ? 0 : totals[i - 1]!;
    return t === null || before === null ? null : t - before;
  });
}

/**
 * One row per period: the figure filed last wins. Within one filing the largest wins,
 * because the others are components of it or the same figure with its sign flipped.
 */
const size = (r: Fact) => Math.abs(r.val) + (r.val > 0 ? 0.5 : 0);
function onePerPeriod(rows: Fact[], newest = true): Fact[] {
  const byPeriod = new Map<string, Fact>();
  for (const r of rows) {
    const key = `${r.start ?? ''}|${r.end}`, old = byPeriod.get(key);
    if (!old || (newest ? r.filed > old.filed : r.filed < old.filed) || (r.filed === old.filed && size(r) > size(old))) byPeriod.set(key, r);
  }
  return [...byPeriod.values()];
}

function rowsFor(facts: Facts, tag: string, unit: (u: string) => boolean, newest = true): Fact[] {
  const units = Object.values(facts.facts).flatMap((ns) => (ns[tag] ? Object.entries(ns[tag].units) : []));
  return onePerPeriod(units.filter(([u]) => unit(u)).flatMap(([, rows]) => rows), newest);
}
const usd = (u: string) => u === 'USD';

function flowByQuarter(facts: Facts, tag: string, signed: boolean, newest = true): Map<string, Found> {
  const rows = rowsFor(facts, tag, usd, newest).filter((r) => r.start && quarterOf(r.end))
    .map((r) => (signed ? r : { ...r, val: Math.abs(r.val) }));
  const out = new Map<string, Found>();
  // Running totals first, so a figure filed for the quarter itself replaces them.
  for (const [start, group] of Map.groupBy(rows, (r) => r.start!)) {
    const byQuarter = new Map(group.map((r) => [quarterOf(r.end)!, r]));
    const last = [...byQuarter.keys()].sort().at(-1)!;
    const chain: string[] = [];
    for (let q = last; quarterEnd(q) > start && chain.length < 4; q = previousQuarter(q)) chain.unshift(q);
    if (quarterEnd(previousQuarter(chain[0]!)) > start) continue;
    ytdToQuarters(chain.map((q) => byQuarter.get(q)?.val ?? null)).forEach((v, i) => {
      if (v !== null) out.set(chain[i]!, { value: v, accn: byQuarter.get(chain[i]!)!.accn });
    });
  }
  const direct = rows.filter((r) => days(r.start!, r.end) <= 95).sort((a, b) => b.start!.localeCompare(a.start!));
  for (const r of direct) out.set(quarterOf(r.end)!, { value: r.val, accn: r.accn });
  // Annual reports give only the year, so its last quarter is what the other three leave.
  for (const r of rows.filter((x) => days(x.start!, x.end) > 340 && days(x.start!, x.end) < 380)) {
    const q = quarterOf(r.end)!, q3 = previousQuarter(q), q2 = previousQuarter(q3), q1 = previousQuarter(q2);
    const rest = [q1, q2, q3].map((k) => out.get(k)?.value);
    if (!out.has(q) && rest.every((v) => v !== undefined)) {
      out.set(q, { value: r.val - rest.reduce((a, v) => a! + v!, 0)!, accn: r.accn });
    }
  }
  return out;
}

function instantByQuarter(facts: Facts, tag: string, unit: (u: string) => boolean): Map<string, Found> {
  return new Map(rowsFor(facts, tag, unit).filter((r) => !r.start && quarterOf(r.end))
    .map((r) => [quarterOf(r.end)!, { value: r.val, accn: r.accn }]));
}

const firstOf = (maps: Map<string, Found>[], q: string) => maps.find((m) => m.has(q))?.get(q);

export function parseFund(raw: unknown, cfg: FundConfig, priceOn: (date: string) => number | null): FundQuarter[] {
  const facts = raw as Facts;
  const flows = (tags: string[], signed = false, newest = true) => tags.map((t) => flowByQuarter(facts, t, signed, newest));
  const instants = (tags: string[], unit: (u: string) => boolean = usd) => tags.map((t) => instantByQuarter(facts, t, unit));
  const ins = flows(cfg.inTags), outs = flows(cfg.outTags), nets = flows(cfg.netTags, true), incomes = flows(cfg.incomeTags, true);
  const firstIns = flows(cfg.inTags, false, false), firstOuts = flows(cfg.outTags, false, false);
  const assets = instants(cfg.assetsTags), btcs = instants(cfg.btcTags, (u) => !usd(u)), fairs = instants(cfg.fairValueTags);

  const quarters = [...new Set([...ins, ...outs, ...nets, ...assets, ...btcs, ...fairs].flatMap((m) => [...m.keys()]))]
    .filter((q) => q >= (cfg.openedEmpty ?? FIRST_QUARTER) && q >= FIRST_QUARTER).sort();

  return quarters.map((quarter): FundQuarter => {
    let reportedIn = firstOf(ins, quarter), reportedOut = firstOf(outs, quarter);
    const closing = firstOf(assets, quarter), income = firstOf(incomes, quarter);
    const opening = quarter === cfg.openedEmpty ? { value: 0 } : firstOf(assets, previousQuarter(quarter));
    const btc = firstOf(btcs, quarter), fair = firstOf(fairs, quarter), price = priceOn(quarterEnd(quarter));

    const moved = cfg.transfersUsd?.[quarter] ?? 0;
    const balanceNet = closing && opening && income ? closing.value - opening.value - income.value - moved : null;
    const filedNet = firstOf(nets, quarter);
    const net = filedNet ? filedNet.value - moved : balanceNet;
    const slack = TOLERANCE * Math.abs(closing?.value ?? 0);
    const offBalance = (a: number, b: number) => [balanceNet, net].some((n) => n !== null && Math.abs(a - b - n) > slack);
    if (reportedIn && reportedOut && offBalance(reportedIn.value, reportedOut.value)) {
      // A later filing sometimes repeats only one component of an old quarter.
      const [a, b] = [firstOf(firstIns, quarter), firstOf(firstOuts, quarter)];
      if (a && b && !offBalance(a.value, b.value)) [reportedIn, reportedOut] = [a, b];
    }
    let inflow = reportedIn?.value ?? null;
    let outflow = reportedOut?.value ?? null;
    let flowBasis: FundQuarter['flowBasis'] = inflow === null && outflow === null ? null : 'reported';
    if (net !== null && (inflow === null) !== (outflow === null)) {
      if (outflow === null) outflow = inflow! - net;
      else inflow = net + outflow;
      flowBasis = 'calculated';
    }
    const misses = inflow !== null && outflow !== null && offBalance(inflow, outflow);
    const negative = Math.min(inflow ?? 0, outflow ?? 0) < -slack;
    if (misses || negative) { inflow = outflow = flowBasis = null; }

    const btcHeld = btc?.value ?? (fair && price ? fair.value / price : null);
    return {
      ticker: cfg.ticker, quarter,
      inflowUsd: inflow === null ? null : Math.max(0, inflow),
      outflowUsd: outflow === null ? null : Math.max(0, outflow),
      flowBasis, netAssetsUsd: closing?.value ?? null,
      btcHeld, btcBasis: btc ? 'reported' : btcHeld === null ? null : 'estimated',
      filing: (reportedIn ?? reportedOut ?? closing ?? btc ?? fair)?.accn ?? '',
    };
  });
}
