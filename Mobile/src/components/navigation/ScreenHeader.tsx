/**
 * Frosted glass ScreenHeader — BlurView once per screen top chrome.
 */
import React, { type ReactNode } from 'react';
import { View, Text, StyleSheet, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, layout } from '../../theme';
import { useTheme } from '../../theme/ThemeContext';
import { getFontSize, moderateScale } from '../../utils/responsive';
import GlassSurface from '../layout/GlassSurface';

export type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  rightSlot?: ReactNode;
  style?: ViewStyle;
  includeSafeArea?: boolean;
};

export default function ScreenHeader({
  title,
  subtitle,
  rightSlot,
  style,
  includeSafeArea = true,
}: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const { glass, colors, isDark } = useTheme();

  return (
    <GlassSurface
      blur
      elevated
      style={[
        styles.wrap,
        {
          paddingTop: includeSafeArea ? insets.top + spacing[3] : spacing[3],
          borderRadius: 0,
          borderLeftWidth: 0,
          borderRightWidth: 0,
          borderTopWidth: 0,
          borderBottomWidth: 1,
          borderBottomColor: isDark ? 'rgba(180,154,102,0.35)' : glass.glassBorder,
        },
        style,
      ]}
      contentStyle={styles.inner}
    >
      <LinearGradient
        pointerEvents="none"
        colors={[
          glass.cardWashBrass,
          'transparent',
          isDark ? 'rgba(51,120,179,0.12)' : 'rgba(51,120,179,0.08)',
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.row}>
        <View
          style={[styles.accentLine, { backgroundColor: colors.brass }]}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
        <View style={styles.textCol}>
          <Text
            style={[styles.title, { color: glass.glassTextPrimary }]}
            numberOfLines={1}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={[styles.subtitle, { color: glass.glassTextSecondary }]}
              numberOfLines={2}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {rightSlot ? <View style={styles.actions}>{rightSlot}</View> : null}
      </View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: layout.screenPaddingHorizontal,
    paddingBottom: layout.headerPaddingBottom,
    overflow: 'hidden',
  },
  inner: { width: '100%' },
  accentLine: {
    width: 3,
    alignSelf: 'stretch',
    borderRadius: 2,
    opacity: 0.9,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    gap: spacing[3],
    position: 'relative',
    zIndex: 1,
  },
  textCol: { flex: 1, minWidth: 0 },
  title: {
    fontSize: getFontSize(24),
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: getFontSize(13),
    marginTop: 4,
    lineHeight: getFontSize(18),
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingTop: moderateScale(2),
    alignSelf: 'flex-start',
  },
});
