/**
 * ORION glassmorphism semantic tokens — light and dark.
 * Brand hex only; translucency via rgba. Blur intensity is a number for BlurView.
 */

import { Platform, type ViewStyle } from 'react-native';

export type GlassTokens = {
  glassBackground: string;
  glassBackgroundSecondary: string;
  glassBackgroundElevated: string;
  glassBorder: string;
  glassBorderActive: string;
  glassHighlight: string;
  glassOverlay: string;
  glassBlur: number;
  glassOpacity: number;
  glassRadius: number;
  glassRadiusSheet: number;
  glassTextPrimary: string;
  glassTextSecondary: string;
  glassShadow: ViewStyle;
  /** Solid-enough fill when BlurView is skipped (list rows, bubbles). */
  glassFlat: string;
  glassFlatSecondary: string;
  screenGradient: readonly [string, string, ...string[]];
  /** Soft atmospheric washes for ScreenBackground orbs. */
  atmosphere: {
    brass: string;
    navy: string;
    info: string;
    success: string;
    warm: string;
  };
  tabBarFill: string;
  tabBarActiveFill: string;
  inputFill: string;
  composerFill: string;
  cardWashBrass: string;
  cardWashNavy: string;
  cardTopShine: string;
};

export const lightGlass: GlassTokens = {
  glassBackground: 'rgba(255, 255, 255, 0.82)',
  glassBackgroundSecondary: 'rgba(248, 247, 242, 0.88)',
  glassBackgroundElevated: 'rgba(255, 255, 255, 0.92)',
  glassBorder: 'rgba(23, 38, 61, 0.16)',
  glassBorderActive: 'rgba(180, 154, 102, 0.8)',
  glassHighlight: 'rgba(255, 255, 255, 0.65)',
  glassOverlay: 'rgba(17, 28, 45, 0.42)',
  glassBlur: Platform.OS === 'ios' ? 32 : 44,
  glassOpacity: 0.72,
  glassRadius: 16,
  glassRadiusSheet: 24,
  glassTextPrimary: '#111C2D',
  glassTextSecondary: '#647184',
  glassShadow: {
    shadowColor: '#17263D',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 22,
    elevation: 7,
  },
  glassFlat: 'rgba(255, 255, 255, 0.9)',
  glassFlatSecondary: 'rgba(241, 239, 232, 0.95)',
  screenGradient: ['#F4F1EA', '#EDE6D8', '#D9E4EE', '#E8E4DA', '#F7F3EB'] as const,
  atmosphere: {
    brass: 'rgba(180, 154, 102, 0.34)',
    navy: 'rgba(23, 38, 61, 0.12)',
    info: 'rgba(51, 120, 179, 0.22)',
    success: 'rgba(46, 139, 117, 0.18)',
    warm: 'rgba(242, 184, 75, 0.2)',
  },
  tabBarFill: 'rgba(248, 247, 242, 0.78)',
  tabBarActiveFill: 'rgba(180, 154, 102, 0.22)',
  inputFill: 'rgba(255, 255, 255, 0.72)',
  composerFill: 'rgba(255, 255, 255, 0.9)',
  cardWashBrass: 'rgba(180, 154, 102, 0.1)',
  cardWashNavy: 'rgba(51, 120, 179, 0.08)',
  cardTopShine: 'rgba(255, 255, 255, 0.55)',
};

export const darkGlass: GlassTokens = {
  glassBackground: 'rgba(42, 58, 80, 0.88)',
  glassBackgroundSecondary: 'rgba(23, 38, 61, 0.9)',
  glassBackgroundElevated: 'rgba(48, 68, 91, 0.94)',
  glassBorder: 'rgba(248, 247, 242, 0.26)',
  glassBorderActive: 'rgba(180, 154, 102, 0.92)',
  glassHighlight: 'rgba(248, 247, 242, 0.12)',
  glassOverlay: 'rgba(0, 0, 0, 0.55)',
  glassBlur: Platform.OS === 'ios' ? 36 : 52,
  glassOpacity: 0.72,
  glassRadius: 16,
  glassRadiusSheet: 24,
  glassTextPrimary: '#F8F7F2',
  glassTextSecondary: '#A8B0BC',
  glassShadow: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.4,
    shadowRadius: 26,
    elevation: 12,
  },
  glassFlat: 'rgba(36, 52, 74, 0.94)',
  glassFlatSecondary: 'rgba(26, 40, 56, 0.96)',
  screenGradient: ['#0B1524', '#17263D', '#243652', '#1A2F3A', '#30445B'] as const,
  atmosphere: {
    brass: 'rgba(180, 154, 102, 0.28)',
    navy: 'rgba(51, 120, 179, 0.2)',
    info: 'rgba(51, 120, 179, 0.28)',
    success: 'rgba(46, 139, 117, 0.22)',
    warm: 'rgba(242, 184, 75, 0.16)',
  },
  tabBarFill: 'rgba(17, 28, 45, 0.86)',
  tabBarActiveFill: 'rgba(180, 154, 102, 0.28)',
  inputFill: 'rgba(42, 58, 80, 0.95)',
  composerFill: 'rgba(36, 52, 74, 0.94)',
  cardWashBrass: 'rgba(180, 154, 102, 0.14)',
  cardWashNavy: 'rgba(51, 120, 179, 0.12)',
  cardTopShine: 'rgba(248, 247, 242, 0.08)',
};

export function glassFor(isDark: boolean): GlassTokens {
  return isDark ? darkGlass : lightGlass;
}
