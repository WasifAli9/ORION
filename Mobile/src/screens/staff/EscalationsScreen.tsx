import { TAB_BAR_CLEARANCE } from '../../theme/layoutChrome';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ScreenHeader,
  Badge,
  EmptyState,
  LoadingSpinner,
  SegmentedControl,
  Card,
} from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { useTheme, spacing, borderRadius, typography } from '../../theme';
import { useSession } from '../../store/session';
import { staffApi } from '../../services/api';
import { connectOperator } from '../../services/operatorSocket';
import type { EscalationsStackParamList } from '../../navigation/EscalationsStack';
import {
  needsAccept,
  withStaff,
  relativeTime,
} from '../../utils/escalationState';
import type { RecentCase } from '../../types/metrics';

type FilterTab = 'needs' | 'mine' | 'open' | 'all';

export default function EscalationsScreen() {
  const { colors, glass } = useTheme();
  const { staff } = useSession();
  const navigation =
    useNavigation<NativeStackNavigationProp<EscalationsStackParamList>>();
  const [filter, setFilter] = useState<FilterTab>('needs');
  const [items, setItems] = useState<RecentCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!staff?.token) return;
    try {
      setError('');
      const data = await staffApi(staff.token).get<{ items: RecentCase[] }>(
        '/api/escalations?status=',
      );
      setItems(data.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [staff?.token]);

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
            setItems((rows) =>
              rows.map((item) =>
                String(item.conversation_id) === cid
                  ? { ...item, status: 'cancelled', phase: 'ai' }
                  : item,
              ),
            );
          }
          void load();
          return;
        }
        if (type === 'case_update' && message.case && typeof message.case === 'object') {
          const next = message.case as RecentCase;
          setItems((rows) => {
            const index = rows.findIndex((item) => item.id === next.id);
            if (index < 0) return [next, ...rows];
            return rows.map((item, i) => (i === index ? { ...item, ...next } : item));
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

  const filtered = useMemo(() => {
    const email = staff?.email?.toLowerCase();
    switch (filter) {
      case 'needs':
        return items.filter(needsAccept);
      case 'mine':
        return items.filter(
          (item) =>
            withStaff(item) &&
            String(item.owner_email || '').toLowerCase() === email,
        );
      case 'open':
        return items.filter((item) => needsAccept(item) || withStaff(item));
      default:
        return items;
    }
  }, [items, filter, staff?.email]);

  const counts = useMemo(
    () => ({
      needs: items.filter(needsAccept).length,
      mine: items.filter(
        (item) =>
          withStaff(item) &&
          String(item.owner_email || '').toLowerCase() === staff?.email?.toLowerCase(),
      ).length,
      open: items.filter((item) => needsAccept(item) || withStaff(item)).length,
      all: items.length,
    }),
    [items, staff?.email],
  );

  return (
    <ScreenBackground>
      <ScreenHeader title="Escalations" subtitle="Cases waiting for humans" />
      <View style={styles.filter}>
        <SegmentedControl
          value={filter}
          onChange={(v) => setFilter(v as FilterTab)}
          options={[
            { label: 'Needs', value: 'needs', count: counts.needs },
            { label: 'Mine', value: 'mine', count: counts.mine },
            { label: 'Open', value: 'open', count: counts.open },
            { label: 'All', value: 'all', count: counts.all },
          ]}
        />
      </View>
      {loading ? (
        <LoadingSpinner />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.id)}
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
          ListEmptyComponent={
            <EmptyState
              title={error || 'No escalations'}
              message={
                error
                  ? undefined
                  : filter === 'needs'
                    ? 'Nothing waiting for accept right now.'
                    : 'Nothing in this filter right now.'
              }
            />
          }
          renderItem={({ item }) => {
            const caseId = String(item.id);
            const preview = item.summary || item.trigger || 'No reason provided';
            return (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() =>
                  navigation.navigate('EscalationDetail', { id: caseId })
                }
              >
                <Card style={styles.row}>
                  <View style={styles.rowTop}>
                    <Text style={{ color: glass.glassTextPrimary, fontWeight: '700' }}>
                      Case {caseId.slice(0, 8)}
                    </Text>
                    <View style={styles.badges}>
                      {item.priority === 'high' ? (
                        <Badge size="sm" variant="destructive">
                          high
                        </Badge>
                      ) : null}
                      <Badge
                        size="sm"
                        variant={
                          needsAccept(item)
                            ? 'warning'
                            : item.status === 'resolved'
                              ? 'success'
                              : 'primary'
                        }
                      >
                        {item.status || 'case'}
                      </Badge>
                    </View>
                  </View>
                  <Text style={{ color: glass.glassTextSecondary }} numberOfLines={2}>
                    {preview}
                  </Text>
                  <Text style={[styles.meta, { color: colors.text.muted }]}>
                    {[
                      item.channel,
                      relativeTime(item.created_at),
                      item.owner_email || 'Unassigned',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </Card>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  filter: { paddingHorizontal: spacing[5], paddingBottom: spacing[2] },
  list: {
    padding: spacing[5],
    gap: spacing[3],
    flexGrow: 1,
    paddingBottom: TAB_BAR_CLEARANCE,
  },
  row: { marginBottom: spacing[2], borderRadius: borderRadius.xl },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[2],
    gap: spacing[2],
  },
  badges: { flexDirection: 'row', gap: spacing[1] },
  meta: {
    marginTop: spacing[2],
    fontSize: typography.fontSize.xs,
  },
});
