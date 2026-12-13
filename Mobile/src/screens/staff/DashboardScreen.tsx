import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import {
  Headset,
  MessageSquare,
  BarChart3,
  Radio,
  ShieldAlert,
} from 'lucide-react-native';
import {
  ScreenHeader,
  LoadingSpinner,
  EmptyState,
  Badge,
  Button,
  SectionCard,
  SegmentedControl,
  SparkBars,
  OutcomeBars,
  AttentionBanner,
  PeriodPicker,
  QuickActionRow,
} from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { useTheme, spacing, typography, borderRadius } from '../../theme';
import { TAB_BAR_CLEARANCE } from '../../theme/layoutChrome';
import { useSession } from '../../store/session';
import { staffApi } from '../../services/api';
import { useStaffMetrics } from '../../hooks/useStaffMetrics';
import { useActiveSessions } from '../../hooks/useActiveSessions';
import type { MetricsPeriod, RecentCase } from '../../types/metrics';
import type { StaffTabParamList } from '../../navigation/types';
import { canAccess } from '../../navigation/navRoles';
import {
  needsAccept,
  withStaff,
  relativeTime,
} from '../../utils/escalationState';

type QueueTab = 'needs' | 'all' | 'high';

function greetName(name?: string): string {
  const hour = new Date().getHours();
  const part = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return name ? `${part}, ${name.split(' ')[0]}` : part;
}

export default function DashboardScreen() {
  const { colors, glass } = useTheme();
  const { staff } = useSession();
  const navigation = useNavigation<BottomTabNavigationProp<StaffTabParamList>>();
  const [period, setPeriod] = useState<MetricsPeriod>('7d');
  const [queueTab, setQueueTab] = useState<QueueTab>('needs');
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const { metrics, loading, refreshing, error, refresh, reload } = useStaffMetrics(period);
  const { sessions } = useActiveSessions(true);

  const recent = metrics?.recent || [];
  const pendingQueue = useMemo(() => recent.filter(needsAccept), [recent]);
  const openQueue = useMemo(
    () => recent.filter((item) => needsAccept(item) || withStaff(item)),
    [recent],
  );
  const highQueue = useMemo(
    () => pendingQueue.filter((item) => item.priority === 'high'),
    [pendingQueue],
  );

  const queue =
    queueTab === 'high' ? highQueue : queueTab === 'all' ? openQueue : pendingQueue;

  const verified = metrics?.outcomes?.find((o) => o.key === 'verified')?.count ?? 0;
  const cannotConfirm =
    metrics?.outcomes?.find((o) => o.key === 'cannot_confirm')?.count ?? 0;
  const handed = metrics?.outcomes?.find((o) => o.key === 'escalate')?.count ?? 0;

  async function acceptCase(item: RecentCase) {
    if (!staff?.token) return;
    const id = String(item.id);
    setAcceptingId(id);
    setNotice('');
    try {
      await staffApi(staff.token).post(`/api/escalations/${id}/accept`);
      setNotice('Case accepted — open Live chat to reply.');
      await reload();
      if (item.conversation_id) {
        navigation.navigate('Live', {
          conversationId: String(item.conversation_id),
          escalationId: id,
        });
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Accept failed');
    } finally {
      setAcceptingId(null);
    }
  }

  const quickActions = useMemo(() => {
    const actions = [
      {
        id: 'escalations',
        label: 'Escalations',
        icon: Headset,
        onPress: () => navigation.navigate('Escalations'),
      },
      {
        id: 'live',
        label: 'Live chat',
        icon: MessageSquare,
        onPress: () => navigation.navigate('Live'),
      },
      {
        id: 'sessions',
        label: 'Sessions',
        icon: Radio,
        onPress: () => navigation.navigate('More', { screen: 'Sessions' }),
      },
    ];
    if (canAccess(staff?.role, 'Analytics')) {
      actions.push({
        id: 'analytics',
        label: 'Analytics',
        icon: BarChart3,
        onPress: () => navigation.navigate('More', { screen: 'Analytics' }),
      });
    }
    return actions;
  }, [navigation, staff?.role]);

  if (loading && !metrics) {
    return (
      <ScreenBackground>
        <ScreenHeader title="Dashboard" subtitle="Operations workspace" />
        <LoadingSpinner />
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground>
      <ScreenHeader
        title="Dashboard"
        subtitle={greetName(staff?.name)}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={colors.brass}
          />
        }
      >
        <PeriodPicker value={period} onChange={setPeriod} />

        <QuickActionRow actions={quickActions} />

        {notice ? (
          <Text style={[styles.notice, { color: colors.brass }]} accessibilityRole="alert">
            {notice}
          </Text>
        ) : null}

        {error ? (
          <EmptyState title="Could not load metrics" message={error} />
        ) : (
          <>
            {pendingQueue.length > 0 ? (
              <AttentionBanner
                title={`${pendingQueue.length} case${pendingQueue.length === 1 ? '' : 's'} need a person`}
                body={`${highQueue.length} high priority · ${handed} handed to staff · ${cannotConfirm} could not confirm · ${verified} verified`}
                actionLabel="Queue"
                onPress={() => navigation.navigate('Escalations')}
              />
            ) : null}

            <SectionCard
              title="Action required"
              subtitle="Accept a case, then reply in Live chat."
              rightSlot={
                <Badge size="sm" variant={pendingQueue.length ? 'warning' : 'success'}>
                  {pendingQueue.length ? 'Attention' : 'Clear'}
                </Badge>
              }
            >
              <SegmentedControl
                value={queueTab}
                onChange={(v) => setQueueTab(v as QueueTab)}
                options={[
                  { label: 'Needs accept', value: 'needs', count: pendingQueue.length },
                  { label: 'All open', value: 'all', count: openQueue.length },
                  { label: 'High', value: 'high', count: highQueue.length },
                ]}
              />
              {!queue.length ? (
                <Text style={{ color: colors.text.muted, fontSize: typography.fontSize.sm }}>
                  Nothing in this filter right now.
                </Text>
              ) : (
                queue.map((item) => {
                  const id = String(item.id);
                  return (
                    <View
                      key={id}
                      style={[
                        styles.caseRow,
                        {
                          backgroundColor: glass.glassFlat,
                          borderColor: glass.glassBorder,
                        },
                      ]}
                    >
                      <View style={styles.caseTop}>
                        <Text
                          style={{ color: glass.glassTextPrimary, fontWeight: '700' }}
                          numberOfLines={1}
                        >
                          Case {id.slice(0, 8)}
                        </Text>
                        <Badge
                          size="sm"
                          variant={item.priority === 'high' ? 'destructive' : 'secondary'}
                        >
                          {item.priority || item.status || 'case'}
                        </Badge>
                      </View>
                      <Text
                        style={{ color: glass.glassTextSecondary, fontSize: 13 }}
                        numberOfLines={2}
                      >
                        {item.summary || item.trigger || 'No summary'}
                      </Text>
                      <Text style={{ color: colors.text.muted, fontSize: 11, marginTop: 4 }}>
                        {[item.channel, relativeTime(item.created_at), item.owner_email || 'Unassigned']
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                      <View style={styles.caseActions}>
                        {needsAccept(item) ? (
                          <Button
                            title="Accept"
                            size="sm"
                            loading={acceptingId === id}
                            onPress={() => void acceptCase(item)}
                          />
                        ) : null}
                        {item.conversation_id ? (
                          <Button
                            title="Open live"
                            size="sm"
                            variant="secondary"
                            onPress={() =>
                              navigation.navigate('Live', {
                                conversationId: String(item.conversation_id),
                                escalationId: id,
                              })
                            }
                          />
                        ) : null}
                      </View>
                    </View>
                  );
                })
              )}
            </SectionCard>

            <SectionCard title="Outcomes" subtitle="Reply results for this period">
              <OutcomeBars rows={metrics?.outcomes || []} />
            </SectionCard>

            <SectionCard title="Daily volume" subtitle="Conversations by day">
              <SparkBars data={metrics?.daily || []} />
            </SectionCard>

            <SectionCard
              title="Active sessions"
              subtitle="Open web chats · refreshes every 5s"
              rightSlot={
                <TouchableOpacity
                  onPress={() => navigation.navigate('More', { screen: 'Sessions' })}
                >
                  <Text style={{ color: colors.brass, fontWeight: '700', fontSize: 12 }}>
                    See all
                  </Text>
                </TouchableOpacity>
              }
            >
              {!sessions.length ? (
                <Text style={{ color: colors.text.muted, fontSize: typography.fontSize.sm }}>
                  No open web chats right now.
                </Text>
              ) : (
                sessions.slice(0, 6).map((session) => (
                  <TouchableOpacity
                    key={session.id}
                    activeOpacity={0.75}
                    onPress={() =>
                      navigation.navigate('More', {
                        screen: 'ConversationDetail',
                        params: { id: String(session.id) },
                      })
                    }
                    style={[
                      styles.sessionRow,
                      {
                        backgroundColor: glass.glassFlat,
                        borderColor: glass.glassBorder,
                      },
                    ]}
                  >
                    <View style={styles.caseTop}>
                      <Text style={{ color: glass.glassTextPrimary, fontWeight: '600' }}>
                        {String(session.id).slice(0, 8)}…
                      </Text>
                      <Badge size="sm" variant="secondary">
                        {session.phase || session.channel || 'web'}
                      </Badge>
                    </View>
                    <Text
                      style={{ color: glass.glassTextSecondary, fontSize: 13 }}
                      numberOfLines={2}
                    >
                      {session.preview || session.intent || 'Active session'}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </SectionCard>

            <View style={styles.latencyNote}>
              <ShieldAlert size={14} color={colors.text.muted} />
              <Text style={{ color: colors.text.muted, fontSize: 11, flex: 1 }}>
                Latency and counts come from the API for the selected period. Not sample data.
              </Text>
            </View>
          </>
        )}
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing[5],
    gap: spacing[3],
    paddingBottom: TAB_BAR_CLEARANCE,
  },
  notice: {
    fontSize: typography.fontSize.sm,
    fontWeight: '600',
  },
  caseRow: {
    padding: spacing[3],
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    gap: 4,
  },
  caseTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing[2],
  },
  caseActions: {
    flexDirection: 'row',
    gap: spacing[2],
    marginTop: spacing[2],
  },
  sessionRow: {
    padding: spacing[3],
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    gap: 4,
  },
  latencyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingBottom: spacing[2],
  },
});
