/**
 * ORION ThemeProvider — blueprint structure with AsyncStorage persistence + glass tokens.
 */
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Appearance, AppState, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { lightColors, darkColors, type ThemeColors } from '../tokens/colors';
import { glassFor, type GlassTokens } from '../tokens/glass';

const THEME_PREF_KEY = 'orion.themeMode';

export type ThemeMode = 'light' | 'dark' | 'auto';

type ThemeContextType = {
  theme: 'light' | 'dark';
  themeMode: ThemeMode;
  colors: ThemeColors;
  glass: GlassTokens;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  isDark: boolean;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function resolveScheme(scheme: string | null | undefined): 'light' | 'dark' {
  return scheme === 'dark' ? 'dark' : 'light';
}

function readOsScheme(): 'light' | 'dark' {
  return resolveScheme(Appearance.getColorScheme());
}

export function ThemeProvider({
  children,
  initialMode = 'auto',
}: {
  children: ReactNode;
  initialMode?: ThemeMode;
}) {
  const hookColorScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeMode>(initialMode);
  const [osScheme, setOsScheme] = useState<'light' | 'dark'>(readOsScheme);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem(THEME_PREF_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'auto') {
        setThemeModeState(saved);
      }
      setHydrated(true);
    })();
  }, []);

  useEffect(() => {
    const sync = () => setOsScheme(readOsScheme());
    sync();
    const appearanceSub = Appearance.addChangeListener(({ colorScheme }) => {
      setOsScheme(resolveScheme(colorScheme));
    });
    const appStateSub = AppState.addEventListener('change', (next) => {
      if (next === 'active') sync();
    });
    return () => {
      appearanceSub.remove();
      appStateSub.remove();
    };
  }, []);

  useEffect(() => {
    if (hookColorScheme === 'dark' || hookColorScheme === 'light') {
      setOsScheme(hookColorScheme);
    }
  }, [hookColorScheme]);

  const actualTheme: 'light' | 'dark' = useMemo(() => {
    if (themeMode === 'auto') return osScheme;
    return themeMode;
  }, [themeMode, osScheme]);

  const isDark = actualTheme === 'dark';
  const themeColors = (isDark ? darkColors : lightColors) as ThemeColors;
  const glass = useMemo(() => glassFor(isDark), [isDark]);

  const setThemeMode = async (mode: ThemeMode) => {
    if (mode === 'auto') setOsScheme(readOsScheme());
    setThemeModeState(mode);
    await AsyncStorage.setItem(THEME_PREF_KEY, mode);
  };

  if (!hydrated) {
    return null;
  }

  return (
    <ThemeContext.Provider
      value={{
        theme: actualTheme,
        themeMode,
        colors: themeColors,
        glass,
        setThemeMode,
        isDark,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextType {
  const context = useContext(ThemeContext);
  if (!context) {
    return {
      theme: 'light',
      themeMode: 'auto',
      colors: lightColors as ThemeColors,
      glass: glassFor(false),
      setThemeMode: async () => {},
      isDark: false,
    };
  }
  return context;
}
