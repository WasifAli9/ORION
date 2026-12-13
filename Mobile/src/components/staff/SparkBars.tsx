import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme, spacing, typography, borderRadius } from '../../theme';
import type { DailyPoint } from '../../types/metrics';

export interface SparkBarsProps {
  data: DailyPoint[];
  emptyLabel?: string;
  maxBars?: number;
}

export default function SparkBars({
  data,
  emptyLabel = 'No daily series in this period.',
  maxBars = 14,
}: SparkBarsProps) {
  const { colors, glass } = useTheme();
  const rows = data.slice(-maxBars);
  const max = Math.max(1, ...rows.map((d) => d.conversations ?? d.count ?? 0));

  if (!rows.length) {
    return <Text style={{ color: colors.text.muted, fontSize: typography.fontSize.sm }}>{emptyLabel}</Text>;
  }

  return (
    <View style={styles.wrap}>
      {rows.map((day) => {
        const value = day.conversations ?? day.count ?? 0;
        const pct = Math.round((value / max) * 100);
        const label = (day.day || '').slice(5) || '—';
        return (
          <View key={day.day} style={styles.row}>
            <Text style={[styles.label, { color: colors.text.muted }]}>{label}</Text>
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
            <Text style={[styles.value, { color: glass.glassTextSecondary }]}>{value}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  label: { width: 40, fontSize: 11, fontWeight: '500' },
  track: {
    flex: 1,
    height: 10,
    borderRadius: borderRadius.sm,
    overflow: 'hidden',
  },
  value: { width: 28, fontSize: 12, textAlign: 'right', fontWeight: '600' },
});
