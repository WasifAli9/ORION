import React, { type ReactNode } from 'react';
import { View, Text, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Card from '../cards/Card';
import { useTheme, spacing, typography } from '../../theme';

export interface SectionCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  rightSlot?: ReactNode;
  style?: StyleProp<ViewStyle>;
  elevated?: boolean;
  accent?: 'brass' | 'navy' | 'info' | 'success';
}

export default function SectionCard({
  title,
  subtitle,
  children,
  rightSlot,
  style,
  elevated,
  accent = 'brass',
}: SectionCardProps) {
  const { glass, colors } = useTheme();
  const bar =
    accent === 'info'
      ? colors.info
      : accent === 'success'
        ? colors.success
        : accent === 'navy'
          ? colors.navy
          : colors.brass;

  return (
    <Card elevated={elevated} style={style} wash={accent === 'navy' ? 'navy' : 'brass'}>
      <View style={[styles.bar, { backgroundColor: bar }]} />
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={[styles.title, { color: glass.glassTextPrimary }]}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: colors.text.muted }]}>{subtitle}</Text>
          ) : null}
          <LinearGradient
            colors={[bar, 'transparent']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.underline}
          />
        </View>
        {rightSlot}
      </View>
      <View style={styles.body}>{children}</View>
    </Card>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: spacing[1],
    top: spacing[3],
    bottom: spacing[3],
    width: 3,
    borderRadius: 2,
    opacity: 0.9,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing[3],
    marginBottom: spacing[3],
    paddingLeft: spacing[3],
  },
  headText: { flex: 1, minWidth: 0 },
  title: {
    fontSize: typography.fontSize.lg,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: typography.fontSize.sm,
    marginTop: 4,
    lineHeight: 18,
  },
  underline: {
    marginTop: spacing[2],
    height: 3,
    width: 48,
    borderRadius: 2,
  },
  body: { gap: spacing[2], paddingLeft: spacing[3] },
});
