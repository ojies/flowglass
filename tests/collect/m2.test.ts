import { expect, test } from 'vitest';
import { parseM2 } from '@/scripts/collect/m2';

const xml = `<kf:Series ADJUSTED="SA" CURRENCY="USD" FREQ="17" SERIES_NAME="M2.WM" UNIT="Currency" UNIT_MULT="1e+09">
<frb:Obs OBS_STATUS="A" OBS_VALUE="1" TIME_PERIOD="2026-10-05" /></kf:Series>
<kf:Series ADJUSTED="SA" CURRENCY="USD" FREQ="129" SERIES_NAME="M2.M" UNIT="Currency" UNIT_MULT="1e+09">
<frb:Obs OBS_STATUS="A" OBS_VALUE="22000.5" TIME_PERIOD="2026-10-31" />
<frb:Obs OBS_STATUS="ND" OBS_VALUE="-9999" TIME_PERIOD="2026-11-30" /></kf:Series>`;

test('reads monthly seasonally adjusted M2 in dollars and skips "no data" rows', () => {
  expect(parseM2(xml)).toEqual([['2026-10-01', 22_000_500_000_000]]);
});
test('fails when the series is absent', () => {
  expect(() => parseM2('<x/>')).toThrow(/M2/);
});
