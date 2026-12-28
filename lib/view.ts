import type { Source, Table } from '@/components/charts/Frame';
import type { LineData } from '@/components/charts/Lines';
import { format, longDate, monthYear, type ValueUnit } from './format';
import type { Point, Series } from './types';

export const SEC: Source = { name: 'SEC filings', url: 'https://www.sec.gov/search-filings', licence: 'US public domain' };

export function sources(...series: Series[]): Source[] {
  return [...new Map(series.map((s) => [s.source.name, s.source])).values()];
}

/** Averages of seven days, counted back from the last day so the final point is never a part week. */
export function weekly(points: Point[]): Point[] {
  const out: Point[] = [];
  for (let end = points.length; end >= 7; end -= 7) {
    const week = points.slice(end - 7, end);
    out.unshift([week.at(-1)![0], week.reduce((a, p) => a + p[1], 0) / 7]);
  }
  return out;
}

export const average = (points: Point[]) => points.reduce((a, p) => a + p[1], 0) / points.length;

/** One row per date, newest first, with a column for each line. */
export function linesTable(lines: LineData[], unit: ValueUnit, monthly = false): Table {
  const columns = lines.map((l) => new Map(l.points));
  const dates = [...new Set(lines.flatMap((l) => l.points.map((p) => p[0])))].sort().reverse();
  const cell = (v: number | undefined) => (v === undefined ? 'no data' : format(unit, v));
  return {
    head: ['Date', ...lines.map((l) => l.label)],
    rows: dates.map((d) => [(monthly ? monthYear : longDate)(d), ...columns.map((c) => cell(c.get(d)))]),
  };
}
