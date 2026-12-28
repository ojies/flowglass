import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, expect, test } from 'vitest';
import type { Series } from '@/lib/types';
import { runCollector } from '@/scripts/collect/runner';
import { ecb } from '@/scripts/collect/ecb';

const make = (value: number, fetchedAt = '2026-12-28T00:00:00Z'): Series => ({
  id: 'demo', label: 'Demo', unit: 'pct', frequency: 'D',
  source: { name: 'S', url: 'https://example.org', licence: 'public' },
  fetchedAt, lastDate: '2026-12-24', points: [['2026-12-24', value]],
});
const collector = (s: Series) => ({ id: 'demo', collect: async () => [s] });
let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'fg-')); });

test('writes new data', async () => {
  expect((await runCollector(collector(make(1)), dir)).status).toBe('updated');
  expect(JSON.parse(readFileSync(join(dir, 'demo.json'), 'utf8')).points).toEqual([['2026-12-24', 1]]);
});

test('a new fetch time alone is not a change', async () => {
  await runCollector(collector(make(1)), dir);
  const before = readFileSync(join(dir, 'demo.json'), 'utf8');
  expect((await runCollector(collector(make(1, '2026-12-29T00:00:00Z')), dir)).status).toBe('unchanged');
  expect(readFileSync(join(dir, 'demo.json'), 'utf8')).toBe(before);
});

test('an HTML page served with status 200 keeps the last good file', async () => {
  const old = JSON.stringify(make(1));
  writeFileSync(join(dir, 'ecb-deposit.json'), old);
  const html = async () => new Response('<html>maintenance</html>', { status: 200 });
  const result = await runCollector(ecb, dir, html as typeof fetch);
  expect(result.status).toBe('failed');
  expect(result.reason).toBeTruthy();
  expect(readFileSync(join(dir, 'ecb-deposit.json'), 'utf8')).toBe(old);
});

test('invalid data is never written', async () => {
  expect((await runCollector(collector(make(Number.NaN)), dir)).status).toBe('failed');
  expect(existsSync(join(dir, 'demo.json'))).toBe(false);
});

test('losing history counts as a failure', async () => {
  const long = { ...make(1), points: [['2026-12-22', 1], ['2026-12-23', 1], ['2026-12-24', 1]] as [string, number][] };
  await runCollector(collector(long), dir);
  expect((await runCollector(collector(make(1)), dir)).status).toBe('failed');
});
