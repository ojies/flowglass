// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Columns } from '@/components/charts/Columns';
import { FlowBars } from '@/components/charts/FlowBars';
import { Frame } from '@/components/charts/Frame';
import { FundFlows } from '@/components/charts/FundFlows';
import { Lines } from '@/components/charts/Lines';
import { placeLabels } from '@/components/charts/parts';
import { RiskMap } from '@/components/charts/RiskMap';

afterEach(cleanup);
const num = (el: Element | null, a: string) => Number(el!.getAttribute(a));

const rows = [
  { quarter: '2026Q2', inflow: 7e9, outflow: 12e9, net: -5e9, complete: true },
  { quarter: '2026Q3', inflow: 12e9, outflow: 6e9, net: 6e9, complete: true },
];
test('inflows sit above zero and outflows below', () => {
  const { container } = render(<FlowBars label="Flows" rows={rows} />);
  const zero = num(container.querySelector('[data-zero]'), 'y1');
  const ins = [...container.querySelectorAll('[data-in]')], outs = [...container.querySelectorAll('[data-out]')];
  expect(ins).toHaveLength(2);
  expect(ins.every((r) => num(r, 'y') + num(r, 'height') <= zero + 0.01)).toBe(true);
  expect(outs.every((r) => num(r, 'y') >= zero - 0.01)).toBe(true);
});

test('a fund with no filed outflow says so instead of drawing zero', () => {
  render(<FundFlows label="By fund" quarters={['2026Q3']} rows={[
    { ticker: 'IBIT', quarter: '2026Q3', inflow: 7e9, outflow: 2e9, calculated: true },
    { ticker: 'BTCO', quarter: '2026Q3', inflow: null, outflow: null, calculated: false }]} />);
  const row = screen.getByTestId('fund-BTCO');
  expect(within(row).getByText('not reported')).toBeTruthy();
  expect(row.querySelector('[data-out]')).toBeNull();
});

const line = (points: [string, number][]) => [{ id: 'a', label: 'A', color: '#000', points }];
const POINTS: [string, number][] = [['2024-01-01', 1], ['2025-01-01', 10], ['2026-01-01', 100]];
test('the log switch changes the scale', () => {
  const { container } = render(<Lines label="L" unit="usd" series={line(POINTS)} allowLog />);
  const before = container.querySelector('[data-line]')!.getAttribute('d');
  fireEvent.click(screen.getByRole('button', { name: 'Log' }));
  expect(container.querySelector('[data-line]')!.getAttribute('d')).not.toBe(before);
});
test('log is unavailable when a value is zero or below', () => {
  render(<Lines label="L" unit="usd" series={line([['2024-01-01', 0], ['2025-01-01', 10]])} allowLog />);
  expect((screen.getByRole('button', { name: 'Log' }) as HTMLButtonElement).disabled).toBe(true);
});
test('arrow keys step through the points', () => {
  const { container } = render(<Lines label="L" unit="usd" series={line(POINTS)} />);
  const chart = container.querySelector('[data-chart]')!;
  fireEvent.focus(chart);
  expect(screen.getByRole('status').textContent).toContain('$100');
  fireEvent.keyDown(chart, { key: 'ArrowLeft' });
  expect(screen.getByRole('status').textContent).toContain('$10');
  expect(screen.getByRole('status').textContent).toContain('2025');
});
test('range buttons shorten the view', () => {
  const { container } = render(<Lines label="L" unit="usd" series={line(POINTS)} ranges />);
  fireEvent.click(screen.getByRole('button', { name: '1 year' }));
  expect(container.querySelector('[data-line]')!.getAttribute('d')!.match(/[ML]/g)).toHaveLength(2);
});

test('columns draw missing values as a gap', () => {
  const { container } = render(<Columns label="C" unit="btc" keys={[{ id: 'a', label: 'A', color: '#000' }]}
    rows={[{ quarter: '2026Q2', values: { a: null } }, { quarter: '2026Q3', values: { a: -5 } }]} />);
  expect(container.querySelectorAll('[data-bar]')).toHaveLength(1);
});

test('the risk map names every money and follows the chosen range', () => {
  const p = (years: number, realReturn: number) => ({ years, from: 'a', to: 'b', points: [
    { id: 'btc', label: 'Bitcoin', color: '#f80', realReturn, risk: 0.4, worstFall: -0.5 },
    { id: 'usd', label: 'Idle dollars', color: '#777', realReturn: -0.03, risk: 0, worstFall: 0 }] });
  const { container } = render(<RiskMap label="Map" periods={[p(1, -0.3), p(3, 0.19)]} initial={3} />);
  expect(screen.getAllByText('Bitcoin').length).toBeGreaterThan(0);
  const y3 = num(container.querySelector('[data-money="btc"]'), 'cy');
  fireEvent.click(screen.getByRole('button', { name: '1 year' }));
  expect(num(container.querySelector('[data-money="btc"]'), 'cy')).toBeGreaterThan(y3);
});

test('a frame always shows its source, date and data table', () => {
  render(<Frame question="Q?" answer="A." source={[{ name: 'US Treasury', url: 'https://example.org' }]} asOf="24 Dec 2026" estimated
    table={{ head: ['Quarter', 'In'], rows: [['2026 Q3', '$1bn']] }}><p>chart</p></Frame>);
  expect(screen.getByRole('link', { name: 'US Treasury' })).toBeTruthy();
  expect(screen.getByText(/24 Dec 2026/)).toBeTruthy();
  expect(screen.getByText(/estimated/i)).toBeTruthy();
  expect(screen.getByRole('table', { hidden: true })).toBeTruthy();
});

test('map labels never sit on another dot or label', () => {
  const dots = [{ x: 70, y: 100, w: 95 }, { x: 72, y: 116, w: 80 }, { x: 138, y: 103, w: 40 }];
  const labels = placeLabels(dots);
  const boxes = labels.map((l, i) => ({ l: l.x, r: l.x + dots[i]!.w, t: l.y - 7, b: l.y + 7 }));
  boxes.forEach((b, i) => {
    dots.forEach((d) => expect(d.x + 9 > b.l && d.x - 9 < b.r && d.y + 9 > b.t && d.y - 9 < b.b).toBe(false));
    boxes.slice(i + 1).forEach((o) => expect(o.r > b.l && o.l < b.r && o.b > b.t && o.t < b.b).toBe(false));
  });
});
test('a chart scales down before it has measured its box', () => {
  const { container } = render(<FlowBars label="Flows" rows={rows} />);
  expect(container.querySelector('[data-chart]')!.getAttribute('viewBox')).toBe('0 0 720 380');
});
test('a flow of zero has no bar', () => {
  render(<FundFlows label="By fund" quarters={['2026Q3']} rows={[{ ticker: 'MSBT', quarter: '2026Q3', inflow: 4e8, outflow: 0, calculated: false }]} />);
  const row = screen.getByTestId('fund-MSBT');
  expect(row.querySelector('[data-out]')).toBeNull();
  expect(within(row).getByText('$0')).toBeTruthy();
});
