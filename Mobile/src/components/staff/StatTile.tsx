import React from 'react';
import { View, Text, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Card from '../cards/Card';
import { useTheme, spacing, typography, borderRadius } from '../../theme';

export type StatTone = 'info' | 'brass' | 'critical' | 'success' | 'warning' | 'muted';

export interface StatTileProps {
  label: string;
  value: string | number;
  detail?: string;
  tone?: StatTone;
  style?: StyleProp<ViewStyle>;
}

function toneAccent(tone: StatTone, colors: ReturnType<typeof useTheme>['colors']): string {
  switch (tone) {
    case 'critical':
      return colors.destructive.DEFAULT;
    case 'success':
      return colors.success;
    case 'warning':
      return colors.warning;
    case 'info':
      return colors.info;
    case 'muted':
      return colors.text.muted;
    default:
      return colors.brass;
  }
}

function toneWash(tone: StatTone): string {
  switch (tone) {
    case 'critical':
      return 'rgba(217, 79, 79, 0.14)';
    case 'success':
      return 'rgba(46, 139, 117, 0.14)';
    case 'warning':
      return 'rgba(242, 184, 75, 0.16)';
    case 'info':
      return 'rgba(51, 120, 179, 0.14)';
    case 'muted':
      return 'rgba(137, 147, 161, 0.12)';
    default:
      return 'rgba(180, 154, 102, 0.16)';
  }
}

export default function StatTile({
  label,
  value,
  detail,
  tone = 'brass',
  style,
}: StatTileProps) {
  const { colors, glass } = useTheme();
  const accent = toneAccent(tone, colors);

  return (
    <Card style={[styles.tile, style]} padding="md" wash="none">
      <LinearGradient
        pointerEvents="none"
        colors={[toneWash(tone), 'transparent']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.accent, { backgroundColor: accent }]} />
      <View style={[styles.glow, { backgroundColor: accent }]} />
      <Text style={[styles.label, { color: glass.glassTextSecondary }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.value, { color: glass.glassTextPrimary }]} numberOfLines={1}>
        {value}
      </Text>
      {detail ? (
        <Text style={[styles.detail, { color: colors.text.muted }]} numberOfLines={2}>
          {detail}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1,
    minWidth: '46%',
    overflow: 'hidden',
  },
  accent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    borderTopLeftRadius: borderRadius.lg,
    borderBottomLeftRadius: borderRadius.lg,
    zIndex: 2,
  },
  glow: {
    position: 'absolute',
    top: -20,
    right: -16,
    width: 72,
    height: 72,
    borderRadius: 36,
    opacity: 0.22,
  },
  label: {
    fontSize: typography.fontSize.xs,
    fontWeight: '600',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    marginBottom: spacing[1],
    paddingLeft: spacing[2],
  },
  value: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.5,
    paddingLeft: spacing[2],
  },
  detail: {
    fontSize: typography.fontSize.xs,
    marginTop: spacing[1],
    paddingLeft: spacing[2],
  },
});
