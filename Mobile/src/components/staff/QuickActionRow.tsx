import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, spacing, typography, borderRadius } from '../../theme';

export type QuickAction = {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
  onPress: () => void;
};

export interface QuickActionRowProps {
  actions: QuickAction[];
}

const WASHES = [
  ['rgba(180,154,102,0.28)', 'rgba(51,120,179,0.12)'],
  ['rgba(51,120,179,0.22)', 'rgba(46,139,117,0.12)'],
  ['rgba(46,139,117,0.22)', 'rgba(180,154,102,0.12)'],
  ['rgba(242,184,75,0.22)', 'rgba(51,120,179,0.1)'],
] as const;

export default function QuickActionRow({ actions }: QuickActionRowProps) {
  const { colors, glass } = useTheme();

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {actions.map((action, index) => {
        const Icon = action.icon;
        const wash = WASHES[index % WASHES.length];
        return (
          <TouchableOpacity
            key={action.id}
            activeOpacity={0.8}
            onPress={action.onPress}
            style={[
              styles.chip,
              {
                borderColor: glass.glassBorder,
                overflow: 'hidden',
              },
            ]}
          >
            <LinearGradient
              colors={[...wash]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={[styles.iconWrap, { backgroundColor: 'rgba(180, 154, 102, 0.28)' }]}>
              <Icon size={16} color={colors.brass} />
            </View>
            <Text
              style={{
                color: glass.glassTextPrimary,
                fontSize: typography.fontSize.sm,
                fontWeight: '700',
                zIndex: 1,
              }}
            >
              {action.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing[2] },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[3],
    borderRadius: borderRadius.full,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
});
