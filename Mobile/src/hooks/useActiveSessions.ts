import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useSession } from '../store/session';
import { staffApi } from '../services/api';
import { connectOperator } from '../services/operatorSocket';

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

  useEffect(() => {
    if (!enabled || !staff?.token) return undefined;
    const op = connectOperator({
      token: staff.token,
      onEvent: (message) => {
        const type = String(message.type);
        if (type === 'session_closed') {
          const cid = String(message.conversation_id || '');
          if (cid) {
            setSessions((rows) => rows.filter((row) => row.id !== cid));
          }
          void load();
          return;
        }
        if (
          type === 'session_upsert' ||
          type === 'case_update' ||
          type === 'new_case'
        ) {
          void load();
        }
      },
    });
    return () => op.close();
  }, [enabled, staff?.token, load]);

  return { sessions, loading, error, refresh: load };
}
