/** Shapes returned by GET /api/metrics (staff_api.metrics). */

export type OutcomeCount = { key: string; count: number };

export type DailyPoint = {
  day: string;
  count: number;
  conversations?: number;
  verified?: number;
  escalations?: number;
};

export type LatencyMetrics = {
  n: number;
  p50: number | null;
  p90: number | null;
  p95: number | null;
  stages?: { key: string; ms: number }[];
};

export type RecentCase = {
  id: string | number;
  conversation_id?: string;
  status?: string;
  priority?: string;
  phase?: string;
  channel?: string;
  trigger?: string;
  summary?: string;
  owner_email?: string | null;
  created_at?: string;
};

export type StaffMetrics = {
  conversations: number;
  open_sessions: number;
  escalations: number;
  recent: RecentCase[];
  daily: DailyPoint[];
  outcomes: OutcomeCount[];
  intents: OutcomeCount[];
  latency: LatencyMetrics;
  sentiment_measured?: boolean;
};

export type MetricsPeriod = '1d' | '7d' | '30d';
