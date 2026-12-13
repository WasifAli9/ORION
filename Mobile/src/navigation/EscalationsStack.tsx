import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import EscalationsScreen from '../screens/staff/EscalationsScreen';
import EscalationDetailScreen from '../screens/staff/EscalationDetailScreen';

export type EscalationsStackParamList = {
  EscalationsList: undefined;
  EscalationDetail: { id: string };
};

const Stack = createNativeStackNavigator<EscalationsStackParamList>();

export default function EscalationsStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="EscalationsList" component={EscalationsScreen} />
      <Stack.Screen name="EscalationDetail" component={EscalationDetailScreen} />
    </Stack.Navigator>
  );
}
