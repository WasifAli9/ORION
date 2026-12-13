import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { I18nManager } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import * as Updates from 'expo-updates';
import { ThemeProvider, useTheme } from './src/theme';
import { SessionProvider, useSession } from './src/store/session';
import RootNavigator from './src/navigation/RootNavigator';

void SplashScreen.preventAutoHideAsync().catch(() => {});

async function applyOtaUpdateIfNeeded() {
  if (__DEV__) return;
  try {
    const result = await Updates.checkForUpdateAsync();
    if (!result.isAvailable) return;
    await Updates.fetchUpdateAsync();
    await Updates.reloadAsync();
  } catch {
    // Offline or update service unavailable — keep the embedded bundle.
  }
}

function AppChrome() {
  const { isDark } = useTheme();
  const { locale } = useSession();

  React.useEffect(() => {
    const wantRtl = locale === 'ur';
    if (I18nManager.isRTL !== wantRtl) {
      I18nManager.allowRTL(wantRtl);
      I18nManager.forceRTL(wantRtl);
    }
  }, [locale]);

  React.useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {});
    void applyOtaUpdateIfNeeded();
  }, []);

  return (
    <>
      <RootNavigator />
      <StatusBar style={isDark ? 'light' : 'dark'} />
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <SessionProvider>
          <AppChrome />
        </SessionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
