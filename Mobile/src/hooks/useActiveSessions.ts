import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useSession } from '../store/session';
import { staffApi } from '../services/api';

export type ActiveSession = {
  id: string;
  channel?: string;
  intent?: string;
  phase?: string;
  preview?: string;
  duration_seconds?: number;
  state?: string;
};

const POLL_MS = 5000;

export function useActiveSessions(enabled = true) {
  const { staff } = useSession();
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    if (!staff?.token || !enabled) return;
    try {
      setError('');
      const data = await staffApi(staff.token).get<
        { items?: ActiveSession[] } | ActiveSession[]
      >('/api/sessions/active');
      const rows = Array.isArray(data) ? data : data.items || [];
      setSessions(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sessions');
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }, [staff?.token, enabled]);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) return undefined;
      setLoading(true);
      void load();
      timerRef.current = setInterval(() => void load(), POLL_MS);
      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = null;
      };
    }, [load, enabled]),
  );

  return { sessions, loading, error, refresh: load };
}
