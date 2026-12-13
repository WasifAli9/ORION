import { TAB_BAR_CLEARANCE } from '../../theme/layoutChrome';
import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  TextInput,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ScreenHeader,
  Card,
  Badge,
  EmptyState,
  LoadingSpinner,
  Button,
  PeriodPicker,
  SegmentedControl,
  StatTile,
} from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { useTheme, spacing, typography, borderRadius } from '../../theme';
import { useSession } from '../../store/session';
import { staffApi } from '../../services/api';
import type { StaffMoreStackParamList } from '../../navigation/types';
import type { MetricsPeriod } from '../../types/metrics';
import { periodRange } from '../../utils/periodRange';
import { relativeTime } from '../../utils/escalationState';

type Conv = {
  id: string;
  channel?: string;
  outcome?: string;
  status?: string;
  started_at?: string;
  message_count?: number;
  summary?: string;
};

type Props = NativeStackScreenProps<StaffMoreStackParamList, 'Conversations'>;

export default function ConversationsScreen({ navigation }: Props) {
  const { colors, glass } = useTheme();
  const { staff } = useSession();
  const [period, setPeriod] = useState<MetricsPeriod>('7d');
  const [channel, setChannel] = useState('all');
  const [outcome, setOutcome] = useState('all');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Conv[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!staff?.token) return;
    try {
      setError('');
      const { from, to } = periodRange(period);
      const data = await staffApi(staff.token).get<{ items: Conv[] }>(
        `/api/conversations?from=${from}&to=${to}`,
      );
      setItems(data.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [staff?.token, period]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load();
    }, [load]),
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (channel !== 'all' && (item.channel || 'web') !== channel) return false;
      if (outcome !== 'all' && (item.outcome || '') !== outcome) return false;
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        String(item.summary || '').toLowerCase().includes(q) ||
        String(item.outcome || '').toLowerCase().includes(q)
      );
    });
  }, [items, channel, outcome, query]);

  const webCount = items.filter((i) => (i.channel || 'web') === 'web').length;
  const phoneCount = items.filter((i) => i.channel === 'phone').length;
  const openCount = items.filter((i) => i.status === 'open').length;

  return (
    <ScreenBackground>
      <ScreenHeader
        title="Conversations"
        subtitle="History and sources"
        rightSlot={
          <Button title="Back" variant="ghost" size="sm" onPress={() => navigation.goBack()} />
        }
      />
      {loading && !items.length ? (
        <LoadingSpinner />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load();
              }}
              tintColor={colors.brass}
            />
          }
          ListHeaderComponent={
            <View style={styles.filters}>
              <View style={styles.stats}>
                <StatTile label="Matching" value={filtered.length} tone="brass" style={styles.stat} />
                <StatTile label="Web" value={webCount} tone="info" style={styles.stat} />
                <StatTile label="Open" value={openCount} tone="warning" style={styles.stat} />
              </View>
              <PeriodPicker value={period} onChange={setPeriod} />
              <SegmentedControl
                value={channel}
                onChange={setChannel}
                options={[
                  { label: 'All channels', value: 'all' },
                  { label: 'Web', value: 'web' },
                  { label: 'Phone', value: 'phone', count: phoneCount },
                ]}
              />
              <SegmentedControl
                value={outcome}
                onChange={setOutcome}
                options={[
                  { label: 'All outcomes', value: 'all' },
                  { label: 'Verified', value: 'verified' },
                  { label: 'Escalate', value: 'escalate' },
                  { label: 'Cannot confirm', value: 'cannot_confirm' },
                ]}
              />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search id or summary…"
                placeholderTextColor={colors.text.muted}
                style={[
                  styles.search,
                  {
                    backgroundColor: glass.inputFill,
                    color: glass.glassTextPrimary,
                    borderColor: glass.glassBorder,
                  },
                ]}
              />
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              title={error || 'No conversations'}
              message={error ? undefined : 'Try a wider period or clear filters.'}
            />
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => navigation.navigate('ConversationDetail', { id: item.id })}
            >
              <Card style={styles.row}>
                <View style={styles.top}>
                  <Text style={{ color: glass.glassTextPrimary, fontWeight: '700' }}>
                    {item.id.slice(0, 8)}…
                  </Text>
                  <Badge size="sm" variant="secondary">
                    {item.outcome || item.channel || 'chat'}
                  </Badge>
                </View>
                {item.summary ? (
                  <Text style={{ color: glass.glassTextSecondary }} numberOfLines={2}>
                    {item.summary}
                  </Text>
                ) : null}
                <Text style={{ color: colors.text.muted, fontSize: typography.fontSize.xs, marginTop: 6 }}>
                  {relativeTime(item.started_at) || item.started_at || '—'} ·{' '}
                  {item.message_count ?? 0} messages
                </Text>
              </Card>
            </TouchableOpacity>
          )}
        />
      )}
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: spacing[5],
    gap: spacing[2],
    flexGrow: 1,
    paddingBottom: TAB_BAR_CLEARANCE,
  },
  filters: { gap: spacing[3], marginBottom: spacing[2] },
  stats: { flexDirection: 'row', gap: spacing[2] },
  stat: { minWidth: 0, flex: 1 },
  search: {
    borderWidth: 1.5,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing[3],
    minHeight: 44,
    fontSize: typography.fontSize.sm,
  },
  row: { marginBottom: spacing[2], borderRadius: borderRadius.xl },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing[2],
    gap: spacing[2],
  },
});
