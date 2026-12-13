/**
 * Barrel export for Inspect360 Mobile design tokens.
 *
 * Usage in a new Expo app:
 *   import { colors, spacing, typography, borderRadius, shadows } from './tokens/design-tokens';
 *   // or: import { lightColors, darkColors } from './tokens/colors';
 */

export { colors, lightColors, darkColors, systemChrome } from './colors';
export type { ThemeColors } from './colors';
export { typography, textStyles, screenHeaderType } from './typography';
export { spacing, padding, margin, gap, layout } from './spacing';
export { borderRadius } from './radii';
export { shadows } from './shadows';

import { colors, lightColors, darkColors, systemChrome } from './colors';
import { typography, textStyles, screenHeaderType } from './typography';
import { spacing, padding, margin, gap, layout } from './spacing';
import { borderRadius } from './radii';
import { shadows } from './shadows';

/** Responsive breakpoints used by mobile/src/utils/responsive.ts */
export const breakpoints = {
  /** isSmallDevice */
  smallMax: 359,
  /** stackOnSmall default threshold */
  stackBelow: 375,
  /** Design base width (iPhone 14 Pro) */
  baseWidth: 393,
  /** Design base height */
  baseHeight: 852,
  /** isTablet / large phone threshold start */
  tabletMin: 600,
  /** isLargeDevice */
  largeMin: 768,
} as const;

/** Icon library: lucide-react-native (primary). Also @expo/vector-icons available. */
export const iconDefaults = {
  library: 'lucide-react-native',
  tabIconSize: 24,
  strokeWidth: 2,
  activeColorToken: 'primary.DEFAULT',
  inactiveColorToken: 'text.secondary',
} as const;

export const designTokens = {
  colors,
  lightColors,
  darkColors,
  systemChrome,
  typography,
  textStyles,
  screenHeaderType,
  spacing,
  padding,
  margin,
  gap,
  layout,
  borderRadius,
  shadows,
  breakpoints,
  iconDefaults,
};

export default designTokens;
