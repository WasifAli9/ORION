import React, { type ReactNode } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { spacing, typography, borderRadius } from '../../theme';
import { useTheme } from '../../theme/ThemeContext';

export interface EmptyStateProps {
  title: string;
  message?: string;
  icon?: ReactNode;
}

export default function EmptyState({ title, message, icon }: EmptyStateProps) {
  const { glass, colors } = useTheme();
  return (
    <View
      style={[
        styles.container,
        {
          borderColor: glass.glassBorder,
          overflow: 'hidden',
        },
      ]}
      accessibilityRole="summary"
    >
      <LinearGradient
        pointerEvents="none"
        colors={[glass.cardWashBrass, glass.cardWashNavy, 'transparent']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {icon ? <View style={styles.iconContainer}>{icon}</View> : null}
      <View style={[styles.dot, { backgroundColor: colors.brass }]} />
      <Text style={[styles.title, { color: glass.glassTextPrimary }]}>{title}</Text>
      {message ? (
        <Text style={[styles.message, { color: glass.glassTextSecondary }]}>{message}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing[8],
    marginVertical: spacing[3],
    marginHorizontal: spacing[1],
    borderRadius: borderRadius.xl,
    borderWidth: 1,
  },
  iconContainer: { marginBottom: spacing[4] },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginBottom: spacing[3],
    opacity: 0.85,
  },
  title: {
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.semibold,
    marginBottom: spacing[2],
    textAlign: 'center',
  },
  message: {
    fontSize: typography.fontSize.sm,
    textAlign: 'center',
  },
});
