/**
 * Inspect360 Mobile — border radii
 * Extracted from mobile/src/theme/index.ts
 */

export const borderRadius = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  '2xl': 20,
  '3xl': 24,
  full: 9999,
};

/**
 * Usage (observed):
 * - Buttons: borderRadius.xl (16), often moderateScale(..., 0.2)
 * - Cards: borderRadius.xl (16)
 * - Inputs: borderRadius.lg (12)
 * - Badges: borderRadius.full
 * - Select trigger: typically lg–xl
 */

export default borderRadius;
