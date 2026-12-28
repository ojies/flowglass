import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import {
  companyQuarterSchema, fundQuarterSchema, seriesSchema,
  type CompanyQuarter, type FundQuarter, type Series,
} from './types';

const read = (name: string): unknown => JSON.parse(readFileSync(join(process.cwd(), 'data', name), 'utf8'));

export const readSeries = (id: string): Series => seriesSchema.parse(read(`${id}.json`));
export const readFundQuarters = (): FundQuarter[] => z.array(fundQuarterSchema).parse(read('fund-quarters.json'));
export const readCompanyQuarters = (): CompanyQuarter[] => z.array(companyQuarterSchema).parse(read('company-quarters.json'));
