import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { I18nManager } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from './src/theme';
import { SessionProvider, useSession } from './src/store/session';
import RootNavigator from './src/navigation/RootNavigator';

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
