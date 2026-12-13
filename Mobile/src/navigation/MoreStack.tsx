import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import MoreHomeScreen from '../screens/staff/MoreHomeScreen';
import SessionsScreen from '../screens/staff/SessionsScreen';
import ConversationsScreen from '../screens/staff/ConversationsScreen';
import ConversationDetailScreen from '../screens/staff/ConversationDetailScreen';
import KnowledgeScreen from '../screens/staff/KnowledgeScreen';
import AnalyticsScreen from '../screens/staff/AnalyticsScreen';
import TeamScreen from '../screens/staff/TeamScreen';
import SettingsScreen from '../screens/staff/SettingsScreen';
import VoiceShellScreen from '../screens/staff/VoiceShellScreen';
import ThemeLocaleScreen from '../screens/staff/ThemeLocaleScreen';
import type { StaffMoreStackParamList } from './types';

const Stack = createNativeStackNavigator<StaffMoreStackParamList>();

export default function MoreStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MoreHome" component={MoreHomeScreen} />
      <Stack.Screen name="Sessions" component={SessionsScreen} />
      <Stack.Screen name="Conversations" component={ConversationsScreen} />
      <Stack.Screen name="ConversationDetail" component={ConversationDetailScreen} />
      <Stack.Screen name="Knowledge" component={KnowledgeScreen} />
      <Stack.Screen name="Analytics" component={AnalyticsScreen} />
      <Stack.Screen name="Team" component={TeamScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="VoiceShell" component={VoiceShellScreen} />
      <Stack.Screen name="ThemeLocale" component={ThemeLocaleScreen} />
    </Stack.Navigator>
  );
}
