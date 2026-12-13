/**
 * ORION Button — solid primary/destructive for prominence; glass for secondary chrome.
 */
import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  View,
  type ViewStyle,
  type TextStyle,
  type StyleProp,
  useWindowDimensions,
  Dimensions,
} from 'react-native';
import { colors, spacing, typography, borderRadius, shadows } from '../../theme';
import { useTheme } from '../../theme/ThemeContext';
import { getButtonHeight, moderateScale, getFontSize } from '../../utils/responsive';

export type ButtonVariant =
  | 'default'
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'destructive'
  | 'ghost'
  | 'glass';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  icon?: React.ReactNode;
}

export default function Button({
  title,
  onPress,
  variant = 'default',
  size = 'md',
  disabled = false,
  loading = false,
  style,
  textStyle,
  icon,
}: ButtonProps) {
  const theme = useTheme();
  const themeColors = theme?.colors ?? colors;
  const glass = theme.glass;
  const isDark = theme.isDark;
  const screenWidth = useWindowDimensions()?.width || Dimensions.get('window').width;

  // Light: navy CTA. Dark: brass CTA — navy-on-navy glass is unreadable.
  const solidPrimaryBg = isDark ? themeColors.brass : themeColors.navy;
  const solidPrimaryBorder = isDark ? themeColors.primary.border : themeColors.deepSlate;
  const solidPrimaryFg = isDark ? themeColors.darkNavy : themeColors.softWhite;
  const solidSecondaryBg = isDark ? themeColors.deepSlate : themeColors.brass;
  const solidSecondaryFg = isDark ? themeColors.softWhite : themeColors.darkNavy;

  const variantStyle = (() => {
    switch (variant) {
      case 'primary':
      case 'default':
        return {
          backgroundColor: solidPrimaryBg,
          borderColor: solidPrimaryBorder,
        };
      case 'secondary':
        return {
          backgroundColor: solidSecondaryBg,
          borderColor: isDark ? themeColors.accent.border : themeColors.primary.border,
        };
      case 'outline':
        return {
          backgroundColor: 'transparent',
          borderColor: glass.glassBorderActive,
        };
      case 'glass':
        return {
          backgroundColor: glass.glassFlat,
          borderColor: glass.glassBorder,
        };
      case 'destructive':
        return {
          backgroundColor: themeColors.destructive.DEFAULT,
          borderColor: themeColors.destructive.border,
        };
      case 'ghost':
        return { backgroundColor: 'transparent', borderColor: 'transparent' };
      default:
        return {
          backgroundColor: solidPrimaryBg,
          borderColor: solidPrimaryBorder,
        };
    }
  })();

  const textColor = (() => {
    switch (variant) {
      case 'primary':
      case 'default':
        return solidPrimaryFg;
      case 'secondary':
        return solidSecondaryFg;
      case 'outline':
      case 'ghost':
      case 'glass':
        return glass.glassTextPrimary;
      case 'destructive':
        return themeColors.destructive.foreground;
      default:
        return solidPrimaryFg;
    }
  })();

  const sizeStyle = (() => {
    const smH = getButtonHeight('sm', screenWidth);
    const mdH = getButtonHeight('md', screenWidth);
    const lgH = getButtonHeight('lg', screenWidth);
    const iconSize = moderateScale(36, 0.2, screenWidth);
    switch (size) {
      case 'sm':
        return {
          paddingVertical: moderateScale(spacing[2], 0.3, screenWidth),
          paddingHorizontal: moderateScale(spacing[3], 0.3, screenWidth),
          minHeight: smH,
        };
      case 'lg':
        return {
          paddingVertical: moderateScale(spacing[3], 0.3, screenWidth),
          paddingHorizontal: moderateScale(spacing[8], 0.3, screenWidth),
          minHeight: lgH,
        };
      case 'icon':
        return { width: iconSize, height: iconSize, padding: 0, minHeight: iconSize };
      default:
        return {
          paddingVertical: moderateScale(spacing[2], 0.3, screenWidth),
          paddingHorizontal: moderateScale(spacing[4], 0.3, screenWidth),
          minHeight: mdH,
        };
    }
  })();

  const fontSize =
    size === 'sm'
      ? getFontSize(typography.fontSize.xs, screenWidth)
      : size === 'lg'
        ? getFontSize(typography.fontSize.base, screenWidth)
        : getFontSize(typography.fontSize.sm, screenWidth);

  const solid =
    variant === 'default' ||
    variant === 'primary' ||
    variant === 'secondary' ||
    variant === 'destructive';

  return (
    <TouchableOpacity
      style={[
        styles.button,
        {
          ...variantStyle,
          borderWidth: variant === 'ghost' ? 0 : 1.5,
          borderRadius: moderateScale(borderRadius.xl, 0.2, screenWidth),
        },
        sizeStyle,
        disabled && styles.disabled,
        !disabled && solid && shadows.sm,
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.72}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
    >
      {loading ? (
        <ActivityIndicator
          color={solid ? textColor : themeColors.brass}
          size="small"
        />
      ) : (
        <View style={[styles.content, { gap: moderateScale(spacing[1], 0.3, screenWidth) }]}>
          {icon ? <View>{icon}</View> : null}
          {size !== 'icon' ? (
            <Text
              style={[
                {
                  color: textColor,
                  fontSize,
                  fontWeight:
                    variant === 'outline' || variant === 'glass'
                      ? typography.fontWeight.medium
                      : typography.fontWeight.semibold,
                  letterSpacing: moderateScale(0.3, 0.2, screenWidth),
                  fontFamily: typography.fontFamily.sans,
                },
                textStyle,
              ]}
            >
              {title}
            </Text>
          ) : null}
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.5 },
});
