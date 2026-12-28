import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { seriesSchema, type Point, type Series } from '@/lib/types';
import type { Fetch } from './http';

export type Collector = { id: string; collect(fetch: Fetch): Promise<Series[]> };
export type Result = { status: 'updated' | 'unchanged' | 'failed'; reason?: string };

export function series(meta: Omit<Series, 'points' | 'lastDate' | 'fetchedAt'>, points: Point[]): Series {
  return { ...meta, fetchedAt: new Date().toISOString(), lastDate: points.at(-1)?.[0] ?? '', points };
}

/** Everything a collector returns is checked before any file is touched. */
export async function runCollector(c: Collector, dir: string, fetch: Fetch = globalThis.fetch): Promise<Result> {
  try {
    const writes: [string, string][] = [];
    for (const raw of await c.collect(fetch)) {
      const next = seriesSchema.parse(raw);
      const file = join(dir, `${next.id}.json`);
      if (existsSync(file)) {
        const old = seriesSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
        if (next.points.length < old.points.length) {
          throw new Error(`${next.id}: history shrank from ${old.points.length} to ${next.points.length} points`);
        }
        if (JSON.stringify({ ...old, fetchedAt: '' }) === JSON.stringify({ ...next, fetchedAt: '' })) continue;
      }
      writes.push([file, `${JSON.stringify(next)}\n`]);
    }
    mkdirSync(dir, { recursive: true });
    for (const [file, body] of writes) writeFileSync(file, body);
    return { status: writes.length ? 'updated' : 'unchanged' };
  } catch (e) {
    return { status: 'failed', reason: e instanceof Error ? e.message.slice(0, 500) : String(e) };
  }
}
