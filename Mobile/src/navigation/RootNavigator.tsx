import React, { useEffect } from 'react';
import { View } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../theme';
import { useSession } from '../store/session';
import { setUnauthorizedHandler } from '../services/api';
import { LoadingSpinner, ScreenBackground } from '../components';
import OfflineBanner from '../components/feedback/OfflineBanner';
import GuestStack from './GuestStack';
import StaffTabs from './StaffTabs';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const { colors, glass, isDark } = useTheme();
  const { ready, staff, logout } = useSession();

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void logout();
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  if (!ready) {
    return (
      <ScreenBackground>
        <LoadingSpinner />
      </ScreenBackground>
    );
  }

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      primary: colors.brass,
      background: 'transparent',
      card: glass.glassFlat,
      text: glass.glassTextPrimary,
      border: glass.glassBorder,
      notification: colors.brass,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      <ScreenBackground>
        <OfflineBanner />
        <View style={{ flex: 1 }}>
          <Stack.Navigator
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: 'transparent' },
            }}
          >
            {staff?.token ? (
              <Stack.Screen name="Staff" component={StaffTabs} />
            ) : (
              <Stack.Screen name="Guest" component={GuestStack} />
            )}
          </Stack.Navigator>
        </View>
      </ScreenBackground>
    </NavigationContainer>
  );
}
