/**
 * ORION glass Card — translucent surfaces with optional blur for elevated panels.
 */
import React, { type ReactNode } from 'react';
import { View, type ViewStyle, type StyleProp, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { spacing } from '../../theme';
import { useTheme } from '../../theme/ThemeContext';
import { useResponsive } from '../../hooks/useResponsive';
import GlassSurface from '../layout/GlassSurface';

export interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: 'default' | 'outlined' | 'elevated' | 'interactive' | 'selected';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  /** Shorthand for variant="elevated". */
  elevated?: boolean;
  /** Blur only for elevated / selected floating panels — never list rows. */
  blur?: boolean;
  /** Soft colour wash behind content. */
  wash?: 'none' | 'brass' | 'navy' | 'auto';
}

export default function Card({
  children,
  style,
  variant = 'default',
  padding = 'md',
  elevated: elevatedProp,
  blur,
  wash = 'auto',
}: CardProps) {
  const { glass } = useTheme();
  const { getResponsivePadding } = useResponsive();

  const paddingMap = {
    none: 0,
    sm: getResponsivePadding(spacing[3]),
    md: getResponsivePadding(spacing[5]),
    lg: getResponsivePadding(spacing[6]),
  };

  const resolvedVariant = elevatedProp ? 'elevated' : variant;
  const elevated = resolvedVariant === 'elevated' || resolvedVariant === 'selected';
  const useBlur = blur ?? resolvedVariant === 'elevated';

  const borderColor =
    resolvedVariant === 'selected' || resolvedVariant === 'outlined'
      ? glass.glassBorderActive
      : glass.glassBorder;
  const borderWidth =
    resolvedVariant === 'outlined' || resolvedVariant === 'selected' ? 1.5 : 1;

  const washColor =
    wash === 'brass'
      ? glass.cardWashBrass
      : wash === 'navy'
        ? glass.cardWashNavy
        : wash === 'auto'
          ? elevated
            ? glass.cardWashBrass
            : glass.cardWashNavy
          : 'transparent';

  return (
    <GlassSurface
      blur={useBlur}
      elevated={elevated}
      style={[
        {
          padding: paddingMap[padding],
          minWidth: 0,
          alignSelf: 'stretch',
          borderColor,
          borderWidth,
          backgroundColor:
            resolvedVariant === 'interactive' ? glass.glassFlat : undefined,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {wash !== 'none' ? (
        <LinearGradient
          pointerEvents="none"
          colors={[glass.cardTopShine, washColor, 'transparent']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View style={{ position: 'relative', zIndex: 1 }}>{children}</View>
    </GlassSurface>
  );
}
