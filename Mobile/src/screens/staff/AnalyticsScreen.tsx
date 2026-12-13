import { TAB_BAR_CLEARANCE } from '../../theme/layoutChrome';
import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ScreenHeader,
  Button,
  LoadingSpinner,
  EmptyState,
  PeriodPicker,
  StatTile,
  SectionCard,
  SparkBars,
  OutcomeBars,
} from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { useTheme, spacing, typography, borderRadius } from '../../theme';
import { useStaffMetrics } from '../../hooks/useStaffMetrics';
import type { MetricsPeriod } from '../../types/metrics';
import type { StaffMoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<StaffMoreStackParamList, 'Analytics'>;

export default function AnalyticsScreen({ navigation }: Props) {
  const { colors, glass } = useTheme();
  const [period, setPeriod] = useState<MetricsPeriod>('7d');
  const { metrics, loading, refreshing, error, refresh } = useStaffMetrics(period);

  const stages = metrics?.latency?.stages || [];
  const maxStage = Math.max(1, ...stages.map((s) => s.ms));

  return (
    <ScreenBackground>
      <ScreenHeader
        title="Analytics"
        subtitle="API metrics for this deployment"
        rightSlot={
          <Button title="Back" variant="ghost" size="sm" onPress={() => navigation.goBack()} />
        }
      />
      {loading && !metrics ? (
        <LoadingSpinner />
      ) : (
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
          {error ? (
            <EmptyState title="Could not load analytics" message={error} />
          ) : (
            <>
              <View style={styles.grid}>
                <StatTile
                  label="Conversations"
                  value={metrics?.conversations ?? 0}
                  tone="info"
                />
                <StatTile
                  label="Escalations"
                  value={metrics?.escalations ?? 0}
                  tone={metrics?.escalations ? 'critical' : 'success'}
                />
                <StatTile
                  label="P50"
                  value={
                    metrics?.latency?.p50 == null ? '—' : `${metrics.latency.p50} ms`
                  }
                  detail={`n=${metrics?.latency?.n ?? 0}`}
                  tone="brass"
                />
                <StatTile
                  label="P90 / P95"
                  value={`${metrics?.latency?.p90 ?? '—'} / ${metrics?.latency?.p95 ?? '—'}`}
                  detail="ms"
                  tone="warning"
                />
              </View>

              <SectionCard title="Daily volume" subtitle="Conversations by day">
                <SparkBars data={metrics?.daily || []} />
              </SectionCard>

              <SectionCard title="Outcomes" subtitle="Reply results">
                <OutcomeBars rows={metrics?.outcomes || []} />
              </SectionCard>

              <SectionCard title="Intents" subtitle="Top intents in this period">
                <OutcomeBars
                  rows={metrics?.intents || []}
                  emptyLabel="No intent breakdown yet."
                />
              </SectionCard>

              <SectionCard title="Latency stages" subtitle="Average ms per pipeline stage">
                {!stages.length ? (
                  <Text style={{ color: colors.text.muted, fontSize: typography.fontSize.sm }}>
                    No stage timings in this period.
                  </Text>
                ) : (
                  stages.map((stage) => {
                    const pct = Math.round((stage.ms / maxStage) * 100);
                    return (
                      <View key={stage.key} style={styles.stageRow}>
                        <View style={styles.stageMeta}>
                          <Text
                            style={{ color: glass.glassTextPrimary, fontWeight: '600', flex: 1 }}
                            numberOfLines={1}
                          >
                            {stage.key}
                          </Text>
                          <Text style={{ color: glass.glassTextSecondary }}>{stage.ms} ms</Text>
                        </View>
                        <View style={[styles.track, { backgroundColor: glass.glassFlat }]}>
                          <View
                            style={{
                              width: `${pct}%`,
                              height: '100%',
                              backgroundColor: colors.brass,
                              borderRadius: borderRadius.sm,
                            }}
                          />
                        </View>
                      </View>
                    );
                  })
                )}
              </SectionCard>
            </>
          )}
        </ScrollView>
      )}
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing[5],
    gap: spacing[3],
    paddingBottom: TAB_BAR_CLEARANCE,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[3] },
  stageRow: { gap: 6, marginBottom: spacing[2] },
  stageMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  track: { height: 8, borderRadius: borderRadius.sm, overflow: 'hidden' },
});
