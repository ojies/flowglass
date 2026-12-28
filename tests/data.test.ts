import { expect, test } from 'vitest';
import { readSeries } from '@/lib/data';

const IDS = ['btc-price', 'btc-supply', 'btc-issued', 'btc-fees', 'btc-tx', 'btc-addresses', 'btc-exchange', 'tbill-3m',
  'real-10y', 'cpi', 'ecb-deposit', 'eurusd', 'gold', 'm2', 'us-debt'];

test.each(IDS)('%s is stored and valid', (id) => {
  expect(readSeries(id).id).toBe(id);
});
