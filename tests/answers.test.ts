import { expect, test } from 'vitest';
import { answerAbsorption, answerFlows, answerHolders, answerMoney, answerSize, answerUse } from '@/lib/answers';
import type { Absorption, QuarterTotal } from '@/lib/calc/flows';
import type { MoneyRow } from '@/lib/calc/money';

const q = (quarter: string, inflow: number, outflow: number, complete = true): QuarterTotal => ({
  quarter, inflow, outflow, net: inflow - outflow, cumulativeNet: 0, fundsIncluded: 11, fundsKnown: 12, complete,
});
const m = (money: MoneyRow['money'], realReturn: number, worstFall = 0): MoneyRow => ({ money, realReturn, worstFall, risk: 0, from: '2023-11', to: '2026-11' });
const a = (net: number, minted = 45): Absorption => ({ quarter: '2026Q3', minted, etfNet: net, companyNet: 0, minerNet: 0, transferredIn: 0, ratio: net / minted });

const all = {
  moreIn: answerFlows([q('2026Q3', 50, 20)]),
  moreOut: answerFlows([q('2026Q3', 20, 50)]),
  level: answerFlows([q('2026Q3', 20, 20)]),
  money: answerMoney([m('usd-idle', -0.03), m('usd-tbill', 0.015), m('eur', 0.006), m('gold', 0.2), m('btc', 0.189, -0.45)], 3),
  moneyDown: answerMoney([m('usd-idle', -0.03), m('usd-tbill', -0.01), m('eur', 0), m('gold', 0.2), m('btc', -0.3, -0.5)], 1),
  holders: answerHolders({ quarter: '2026Q3', etf: 6, companies: 5, other: 89 }),
  over: answerAbsorption(a(90)), under: answerAbsorption(a(30)), sold: answerAbsorption(a(-9)),
  use: answerUse(3.2, 6.4), same: answerUse(3.2, 3.2),
  size: answerSize(1e12, 23.6e12),
};

test('says which way the money went, the net and the quarter', () => {
  expect(all.moreIn).toContain('more came in than went out');
  expect(all.moreIn).toContain('+$30');
  expect(all.moreIn).toContain('2026 Q3');
  expect(all.moreOut).toContain('more went out than came in');
  expect(all.moreOut).toContain('−$30');
  expect(all.level).toContain('as much came in as went out');
});
test('an incomplete quarter is never the headline', () => {
  expect(answerFlows([q('2026Q2', 5, 1), q('2026Q3', 50, 20, false)])).toContain('2026 Q2');
  expect(answerFlows([q('2026Q3', 50, 20, false)])).toContain('No quarter');
});
test('money answer gives direction, inflation and Bitcoin’s fall', () => {
  expect(all.money).toContain('Bitcoin gained 18.9% a year');
  expect(all.money).toContain('monthly average price fell as much as 45%');
  expect(all.money).toContain('3 years to Nov 2026');
  expect(all.moneyDown).toContain('Bitcoin lost 30% a year');
  expect(all.moneyDown).toContain('1 year to');
});
test('holder share adds funds and companies', () => expect(all.holders).toContain('11%'));
test('absorption wording follows the ratio', () => {
  expect(all.over).toContain('2 times');
  expect(all.under).toContain('67%');
  expect(all.sold).toContain('sold');
});
test('use compares with a year earlier', () => {
  expect(all.use).toContain('down 50%');
  expect(all.same).toContain('unchanged');
});
test('size is compared with the dollar supply', () => expect(all.size).toContain('4.2%'));
test('no answer gives advice or picks a winner', () => {
  for (const text of Object.values(all)) expect(text).not.toMatch(/\b(should|buy|best)\b/i);
});
