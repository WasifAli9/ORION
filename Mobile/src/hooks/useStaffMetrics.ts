import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useSession } from '../store/session';
import { staffApi } from '../services/api';
import { connectOperator } from '../services/operatorSocket';
import type { MetricsPeriod, RecentCase, StaffMetrics } from '../types/metrics';
import { periodRange } from '../utils/periodRange';

function normalizeMetrics(raw: Partial<StaffMetrics> & Record<string, unknown>): StaffMetrics {
  const latencyRaw = (raw.latency as StaffMetrics['latency'] | undefined) || {
    n: Number(raw.sample_size) || 0,
    p50: (raw.latency_p50_ms as number | null | undefined) ?? null,
    p90: (raw.latency_p90_ms as number | null | undefined) ?? null,
    p95: (raw.latency_p95_ms as number | null | undefined) ?? null,
  };

  let outcomes = raw.outcomes as StaffMetrics['outcomes'] | Record<string, number> | undefined;
  if (outcomes && !Array.isArray(outcomes)) {
    outcomes = Object.entries(outcomes).map(([key, count]) => ({ key, count }));
  }

  let intents = raw.intents as StaffMetrics['intents'] | Record<string, number> | undefined;
  if (intents && !Array.isArray(intents)) {
    intents = Object.entries(intents).map(([key, count]) => ({ key, count }));
  }

  const daily = ((raw.daily as StaffMetrics['daily']) || []).map((row) => ({
    ...row,
    day: row.day || (row as { date?: string }).date || '',
    count: row.count ?? row.conversations ?? 0,
  }));

  return {
    conversations: Number(raw.conversations) || 0,
    open_sessions: Number(raw.open_sessions) || 0,
    escalations: Number(raw.escalations) || 0,
    recent: (raw.recent as StaffMetrics['recent']) || [],
    daily,
    outcomes: (outcomes as StaffMetrics['outcomes']) || [],
    intents: (intents as StaffMetrics['intents']) || [],
    latency: {
      n: latencyRaw.n || 0,
      p50: latencyRaw.p50 ?? null,
      p90: latencyRaw.p90 ?? null,
      p95: latencyRaw.p95 ?? null,
      stages: latencyRaw.stages || [],
    },
    sentiment_measured: Boolean(raw.sentiment_measured),
  };
}

export function useStaffMetrics(period: MetricsPeriod) {
  const { staff } = useSession();
  const [metrics, setMetrics] = useState<StaffMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(
    async (isRefresh = false) => {
      if (!staff?.token) return;
      if (isRefresh) setRefreshing(true);
      setError('');
      try {
        const { from, to } = periodRange(period);
        const data = await staffApi(staff.token).get<Partial<StaffMetrics> & Record<string, unknown>>(
          `/api/metrics?from=${from}&to=${to}`,
        );
        setMetrics(normalizeMetrics(data));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load metrics');
        setMetrics(null);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [staff?.token, period],
  );

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load();
    }, [load]),
  );

  useEffect(() => {
    if (!staff?.token) return undefined;
    const op = connectOperator({
      token: staff.token,
      onEvent: (message) => {
        const type = String(message.type);
        if (type === 'session_closed') {
          const cid = String(message.conversation_id || '');
          if (cid) {
            setMetrics((current) => {
              if (!current) return current;
              return {
                ...current,
                recent: current.recent.map((item) =>
                  String(item.conversation_id) === cid
                    ? { ...item, status: 'cancelled', phase: 'ai' }
                    : item,
                ),
                open_sessions: Math.max(0, (current.open_sessions || 0) - 1),
              };
            });
          }
          void load();
          return;
        }
        if (type === 'case_update' && message.case && typeof message.case === 'object') {
          const next = message.case as RecentCase;
          setMetrics((current) => {
            if (!current) return current;
            const index = current.recent.findIndex((item) => item.id === next.id);
            const recent =
              index < 0
                ? [next, ...current.recent]
                : current.recent.map((item, i) => (i === index ? { ...item, ...next } : item));
            return { ...current, recent };
          });
          return;
        }
        if (type === 'new_case') {
          void load();
        }
      },
    });
    return () => op.close();
  }, [staff?.token, load]);

  const refresh = useCallback(() => void load(true), [load]);

  return { metrics, loading, refreshing, error, refresh, reload: load };
}
