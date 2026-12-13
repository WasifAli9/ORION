import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { AlertTriangle, ChevronRight } from 'lucide-react-native';
import { useTheme, spacing, typography, borderRadius } from '../../theme';

export interface AttentionBannerProps {
  title: string;
  body: string;
  onPress?: () => void;
  actionLabel?: string;
}

export default function AttentionBanner({
  title,
  body,
  onPress,
  actionLabel = 'Review',
}: AttentionBannerProps) {
  const { colors, glass } = useTheme();

  const content = (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: 'rgba(242, 184, 75, 0.16)',
          borderColor: 'rgba(242, 184, 75, 0.55)',
        },
      ]}
    >
      <AlertTriangle size={20} color={colors.warning} strokeWidth={2} />
      <View style={styles.text}>
        <Text style={[styles.title, { color: glass.glassTextPrimary }]}>{title}</Text>
        <Text style={[styles.body, { color: glass.glassTextSecondary }]}>{body}</Text>
      </View>
      {onPress ? (
        <View style={styles.action}>
          <Text style={{ color: colors.brass, fontWeight: '700', fontSize: 12 }}>{actionLabel}</Text>
          <ChevronRight size={16} color={colors.brass} />
        </View>
      ) : null}
    </View>
  );

  if (!onPress) return content;
  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress}>
      {content}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    padding: spacing[3],
    borderRadius: borderRadius.xl,
    borderWidth: 1,
  },
  text: { flex: 1, minWidth: 0 },
  title: { fontSize: typography.fontSize.sm, fontWeight: '700' },
  body: { fontSize: typography.fontSize.xs, marginTop: 2, lineHeight: 16 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 2 },
});
