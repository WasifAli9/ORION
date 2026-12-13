/**
 * ORION Mobile — colour tokens reminted from blueprint structure.
 * Brand: navy / brass / alabaster (never Inspect360 teal).
 */

export const lightColors = {
  background: '#F8F7F2',
  foreground: '#17263D',
  input: '#F1EFE8',
  card: { DEFAULT: '#FFFFFF', foreground: '#17263D', border: '#E2DED4' },
  primary: {
    DEFAULT: '#B49A66',
    foreground: '#111C2D',
    border: '#9A8254',
    light: '#F1EFE8',
    dark: '#8A7348',
  },
  secondary: {
    DEFAULT: '#E8E4DA',
    foreground: '#17263D',
    border: '#E2DED4',
  },
  muted: {
    DEFAULT: '#F1EFE8',
    foreground: '#8993A1',
    border: '#E2DED4',
  },
  accent: {
    DEFAULT: '#30445B',
    foreground: '#F8F7F2',
    border: '#17263D',
  },
  destructive: { DEFAULT: '#D94F4F', foreground: '#FFFFFF', border: '#C04343' },
  status: {
    online: '#2E8B75',
    away: '#F2B84B',
    busy: '#D94F4F',
    offline: '#8993A1',
  },
  success: '#2E8B75',
  warning: '#F2B84B',
  info: '#3378B3',
  navy: '#17263D',
  deepSlate: '#30445B',
  brass: '#B49A66',
  alabaster: '#E8E4DA',
  softWhite: '#F8F7F2',
  darkNavy: '#111C2D',
  text: {
    primary: '#17263D',
    secondary: '#647184',
    muted: '#8993A1',
    inverse: '#F8F7F2',
  },
  border: { DEFAULT: '#E2DED4', light: '#F1EFE8', dark: '#D4CFC3' },
} as const;

export const darkColors = {
  background: '#111C2D',
  foreground: '#F8F7F2',
  input: '#1A2838',
  card: { DEFAULT: '#17263D', foreground: '#F8F7F2', border: '#30445B' },
  primary: {
    DEFAULT: '#B49A66',
    foreground: '#111C2D',
    border: '#C4AE7A',
    light: '#30445B',
    dark: '#9A8254',
  },
  secondary: {
    DEFAULT: '#30445B',
    foreground: '#F8F7F2',
    border: '#40566E',
  },
  muted: {
    DEFAULT: '#1A2838',
    foreground: '#8993A1',
    border: '#30445B',
  },
  accent: {
    DEFAULT: '#30445B',
    foreground: '#F8F7F2',
    border: '#40566E',
  },
  destructive: { DEFAULT: '#D94F4F', foreground: '#FFFFFF', border: '#C04343' },
  status: {
    online: '#2E8B75',
    away: '#F2B84B',
    busy: '#D94F4F',
    offline: '#8993A1',
  },
  success: '#2E8B75',
  warning: '#F2B84B',
  info: '#3378B3',
  navy: '#17263D',
  deepSlate: '#30445B',
  brass: '#B49A66',
  alabaster: '#E8E4DA',
  softWhite: '#F8F7F2',
  darkNavy: '#111C2D',
  text: {
    primary: '#F8F7F2',
    secondary: '#A8B0BC',
    muted: '#8993A1',
    inverse: '#111C2D',
  },
  border: { DEFAULT: '#30445B', light: '#1A2838', dark: '#40566E' },
} as const;

export const systemChrome = {
  lightTabInset: '#E8E4DA',
  darkTabInset: '#111C2D',
  splashBackground: '#17263D',
  adaptiveIconBackground: '#17263D',
} as const;

export type ThemeColors = typeof lightColors;
export const colors = lightColors;
export default colors;
