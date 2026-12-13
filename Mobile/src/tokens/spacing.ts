/**
 * Inspect360 Mobile — spacing tokens
 * Extracted from mobile/src/theme/spacing.ts
 * Base unit: 4px
 */

export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
  20: 80,
  24: 96,

  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 48,
  '3xl': 64,
};

export const padding = {
  xs: spacing.xs,
  sm: spacing.sm,
  md: spacing.md,
  lg: spacing.lg,
  xl: spacing.xl,
  card: spacing.md,
  screen: spacing.md,
  button: {
    sm: { vertical: 8, horizontal: 12 },
    md: { vertical: 10, horizontal: 16 },
    lg: { vertical: 12, horizontal: 24 },
  },
};

export const margin = {
  xs: spacing.xs,
  sm: spacing.sm,
  md: spacing.md,
  lg: spacing.lg,
  xl: spacing.xl,
};

export const gap = {
  xs: spacing.xs,
  sm: spacing.sm,
  md: spacing.md,
  lg: spacing.lg,
  xl: spacing.xl,
};

/** Layout constants observed in ScreenHeader / tab bar */
export const layout = {
  screenPaddingHorizontal: spacing[5], // 20
  screenPadding: spacing[5], // 20 — lists / scroll content
  headerPaddingBottom: spacing[4], // 16
  tabBarBaseHeight: 60, // scaled via moderateScale(60, 0.2)
  tabBarTopPadding: 8,
  tabBarMinBottomInset: 8,
  touchTargetMin: 44, // md button height baseline
};

export default spacing;
