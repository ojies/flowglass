import type { Metadata } from 'next';
import { Frame } from '@/components/charts/Frame';
import { Lines, type LineData } from '@/components/charts/Lines';
import { COLORS } from '@/components/charts/theme';
import { answerUse } from '@/lib/answers';
import { readSeries } from '@/lib/data';
import { longDate } from '@/lib/format';
import { average, linesTable, sources, weekly } from '@/lib/view';

export const metadata: Metadata = { title: 'Is it used', description: 'Fees, transactions and active addresses on the Bitcoin network.' };

export default function Use() {
  const fees = readSeries('btc-fees'), tx = readSeries('btc-tx'), addresses = readSeries('btc-addresses');
  const line = (id: string, label: string, s: typeof fees): LineData[] => [{ id, label, color: COLORS.btc, points: weekly(s.points) }];
  const feeLine = line('fees', 'Fees per day', fees), txLine = line('tx', 'Transactions per day', tx), addressLine = line('addresses', 'Active addresses per day', addresses);
  const yearAgo = fees.points.slice(-395, -365);
  return (
    <>
      <Frame lead question="Is Bitcoin being used?" answer={answerUse(average(fees.points.slice(-30)), average(yearAgo))} source={sources(fees)} asOf={longDate(fees.lastDate)}
        note="Weekly averages. A fee is what someone pays to have a payment recorded, so fees show how much people want space on the network."
        table={linesTable(feeLine, 'btc')}>
        <Lines label="Bitcoin paid in fees per day" unit="btc" series={feeLine} height={360} ranges initialYears={5} allowLog zero filled />
      </Frame>
      <div className="grid">
        <Frame question="How many transactions a day?" source={sources(tx)} asOf={longDate(tx.lastDate)}
          note="Weekly averages. One transaction can pay many people, and payments made off the main network are not counted." table={linesTable(txLine, 'count')}>
          <Lines label="Transactions per day" unit="count" series={txLine} ranges initialYears={10} zero filled />
        </Frame>
        <Frame question="How many addresses are active a day?" source={sources(addresses)} asOf={longDate(addresses.lastDate)}
          note="Weekly averages. Addresses are not people: one person can use many, and one exchange address can serve thousands." table={linesTable(addressLine, 'count')}>
          <Lines label="Active addresses per day" unit="count" series={addressLine} ranges initialYears={10} zero filled />
        </Frame>
      </div>
    </>
  );
}
