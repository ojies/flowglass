import { writeFileSync } from 'node:fs';
import { bls } from './bls';
import { coinmetrics } from './coinmetrics';
import { collectCompanies } from './companies';
import { debt } from './debt';
import { ecb } from './ecb';
import { collectFunds } from './funds';
import { gold } from './gold';
import { m2 } from './m2';
import { runCollector, type Result } from './runner';
import { treasury } from './treasury';

const DIR = 'data';
const report: Record<string, Result> = {};
await Promise.all([coinmetrics, treasury, bls, ecb, gold, debt, m2].map(async (c) => {
  report[c.id] = await runCollector(c, DIR);
}));
report.funds = await collectFunds(DIR);
report.companies = await collectCompanies(DIR);

console.table(report);
writeFileSync('collect-report.json', JSON.stringify(report, null, 2));
