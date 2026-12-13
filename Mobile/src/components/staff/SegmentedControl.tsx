import React from 'react';
import { Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, spacing, typography, borderRadius } from '../../theme';

export type SegmentOption = { label: string; value: string; count?: number };

export interface SegmentedControlProps {
  options: SegmentOption[];
  value: string;
  onChange: (value: string) => void;
}

export default function SegmentedControl({ options, value, onChange }: SegmentedControlProps) {
  const { colors, glass, isDark } = useTheme();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {options.map((opt) => {
        const on = opt.value === value;
        return (
          <TouchableOpacity
            key={opt.value}
            activeOpacity={0.75}
            onPress={() => onChange(opt.value)}
            style={[
              styles.chip,
              {
                borderColor: on ? colors.brass : glass.glassBorder,
                backgroundColor: on ? 'transparent' : glass.glassFlat,
                overflow: 'hidden',
              },
            ]}
          >
            {on ? (
              <LinearGradient
                colors={
                  isDark
                    ? [colors.brass, colors.primary.dark]
                    : [colors.brass, '#C4AE7A']
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <Text
              style={{
                color: on ? colors.darkNavy : glass.glassTextPrimary,
                fontSize: typography.fontSize.sm,
                fontWeight: '700',
                zIndex: 1,
              }}
            >
              {opt.label}
              {opt.count != null ? ` (${opt.count})` : ''}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing[2],
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: borderRadius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
