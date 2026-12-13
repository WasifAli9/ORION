import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import ChatScreen from '../screens/guest/ChatScreen';
import AboutScreen from '../screens/guest/AboutScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import type { GuestStackParamList } from './types';

const Stack = createNativeStackNavigator<GuestStackParamList>();

export default function GuestStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Chat" component={ChatScreen} />
      <Stack.Screen name="About" component={AboutScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
    </Stack.Navigator>
  );
}
