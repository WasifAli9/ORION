import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme, spacing, typography, borderRadius } from '../../theme';
import type { OutcomeCount } from '../../types/metrics';

const OUTCOME_COLORS: Record<string, string> = {
  verified: '#2E8B75',
  fixed: '#2E8B75',
  cannot_confirm: '#F2B84B',
  escalate: '#D94F4F',
  clarify: '#3378B3',
  unknown: '#8993A1',
};

export interface OutcomeBarsProps {
  rows: OutcomeCount[];
  emptyLabel?: string;
  labelFor?: (key: string) => string;
}

export default function OutcomeBars({
  rows,
  emptyLabel = 'No outcome breakdown yet.',
  labelFor = (k) => k.replace(/_/g, ' '),
}: OutcomeBarsProps) {
  const { colors, glass } = useTheme();
  const total = rows.reduce((sum, row) => sum + row.count, 0);

  if (!total) {
    return <Text style={{ color: colors.text.muted, fontSize: typography.fontSize.sm }}>{emptyLabel}</Text>;
  }

  return (
    <View style={styles.wrap}>
      {rows
        .filter((row) => row.count > 0)
        .map((row) => {
          const pct = Math.round((row.count / total) * 100);
          const fill = OUTCOME_COLORS[row.key] || colors.brass;
          return (
            <View key={row.key} style={styles.row}>
              <View style={styles.meta}>
                <View style={[styles.swatch, { backgroundColor: fill }]} />
                <Text style={[styles.name, { color: glass.glassTextPrimary }]} numberOfLines={1}>
                  {labelFor(row.key)}
                </Text>
                <Text style={[styles.count, { color: glass.glassTextSecondary }]}>
                  {row.count} · {pct}%
                </Text>
              </View>
              <View style={[styles.track, { backgroundColor: glass.glassFlat }]}>
                <View
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    backgroundColor: fill,
                    borderRadius: borderRadius.sm,
                  }}
                />
              </View>
            </View>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing[3] },
  row: { gap: 6 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  swatch: { width: 8, height: 8, borderRadius: 4 },
  name: { flex: 1, fontSize: typography.fontSize.sm, fontWeight: '600', textTransform: 'capitalize' },
  count: { fontSize: typography.fontSize.xs, fontWeight: '600' },
  track: { height: 8, borderRadius: borderRadius.sm, overflow: 'hidden' },
});
