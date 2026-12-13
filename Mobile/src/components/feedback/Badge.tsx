/**
 * ORION Badge — translucent chips with semantic status colours.
 */
import React from 'react';
import { View, Text, StyleSheet, type ViewStyle, type TextStyle, type StyleProp } from 'react-native';
import { spacing, typography, borderRadius } from '../../theme';
import { useTheme } from '../../theme/ThemeContext';

export type BadgeVariant =
  | 'default'
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'destructive'
  | 'success'
  | 'warning';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  size?: 'sm' | 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export default function Badge({
  children,
  variant = 'default',
  size = 'md',
  style,
  textStyle,
}: BadgeProps) {
  const { colors, glass } = useTheme();

  const bg = (() => {
    switch (variant) {
      case 'secondary':
        return glass.glassFlatSecondary;
      case 'outline':
        return 'transparent';
      case 'destructive':
        return 'rgba(217, 79, 79, 0.88)';
      case 'success':
        return 'rgba(46, 139, 117, 0.88)';
      case 'warning':
        return 'rgba(242, 184, 75, 0.9)';
      default:
        return 'rgba(180, 154, 102, 0.88)';
    }
  })();

  const color = (() => {
    switch (variant) {
      case 'secondary':
        return glass.glassTextPrimary;
      case 'outline':
        return glass.glassTextPrimary;
      case 'destructive':
      case 'success':
        return '#FFFFFF';
      case 'warning':
        return colors.darkNavy;
      default:
        return colors.darkNavy;
    }
  })();

  const pad =
    size === 'sm'
      ? { paddingHorizontal: spacing[1], paddingVertical: 2 }
      : size === 'lg'
        ? { paddingHorizontal: spacing[3], paddingVertical: spacing[2] }
        : { paddingHorizontal: spacing[2], paddingVertical: spacing[1] };

  const fontSize =
    size === 'sm'
      ? typography.fontSize.xs
      : size === 'lg'
        ? typography.fontSize.base
        : typography.fontSize.sm;

  return (
    <View
      style={[
        styles.badge,
        pad,
        {
          backgroundColor: bg,
          borderWidth: variant === 'outline' ? 1 : StyleSheet.hairlineWidth,
          borderColor: variant === 'outline' ? glass.glassBorder : 'rgba(255,255,255,0.2)',
        },
        style,
      ]}
    >
      {typeof children === 'string' || typeof children === 'number' ? (
        <Text
          style={[
            {
              color,
              fontSize,
              fontWeight: typography.fontWeight.semibold,
              letterSpacing: 0.2,
              fontFamily: typography.fontFamily.sans,
            },
            textStyle,
          ]}
        >
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.full,
  },
});
