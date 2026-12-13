import type { MetricsPeriod } from '../types/metrics';

export function periodRange(period: MetricsPeriod): { from: string; to: string } {
  const to = new Date();
  const from = new Date();
  if (period === '30d') from.setDate(to.getDate() - 30);
  else if (period === '7d') from.setDate(to.getDate() - 7);
  else from.setDate(to.getDate() - 1);
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

export const PERIOD_OPTIONS: { label: string; value: MetricsPeriod }[] = [
  { label: 'Today', value: '1d' },
  { label: 'Last 7 days', value: '7d' },
  { label: 'Last 30 days', value: '30d' },
];
