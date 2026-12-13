import React, { type ReactNode } from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../../theme';

type Props = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Use BlurView — only for headers, tabs, sheets, elevated panels. */
  blur?: boolean;
  intensity?: number;
  tint?: 'light' | 'dark' | 'default';
  elevated?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
};

/**
 * Shared frosted surface. Prefer flat translucent fill for list density;
 * set blur for chrome that sits above scrolling content.
 */
export default function GlassSurface({
  children,
  style,
  blur = false,
  intensity,
  tint,
  elevated = false,
  contentStyle,
}: Props) {
  const { glass, isDark } = useTheme();
  const fill = elevated ? glass.glassBackgroundElevated : glass.glassBackground;
  const resolvedTint = tint ?? (isDark ? 'dark' : 'light');
  const blurAmount = intensity ?? glass.glassBlur;

  const chrome: ViewStyle = {
    borderWidth: 1,
    borderColor: glass.glassBorder,
    borderRadius: glass.glassRadius,
    overflow: 'hidden',
    backgroundColor: blur && Platform.OS !== 'web' ? 'transparent' : fill,
    ...(elevated ? glass.glassShadow : {}),
  };

  if (blur && Platform.OS !== 'web') {
    return (
      <View style={[chrome, style]}>
        <BlurView
          intensity={blurAmount}
          tint={resolvedTint}
          style={StyleSheet.absoluteFill}
        />
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: fill }]}
        />
        <View style={[{ position: 'relative', zIndex: 1 }, contentStyle]}>{children}</View>
      </View>
    );
  }

  return (
    <View style={[chrome, { backgroundColor: fill }, style, contentStyle]}>{children}</View>
  );
}
