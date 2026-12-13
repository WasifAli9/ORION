import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { LayoutDashboard, Headset, MessageSquare, Menu } from 'lucide-react-native';
import DashboardScreen from '../screens/staff/DashboardScreen';
import LiveChatScreen from '../screens/staff/LiveChatScreen';
import EscalationsStack from './EscalationsStack';
import MoreStack from './MoreStack';
import GlassTabBar from './GlassTabBar';
import type { StaffTabParamList } from './types';

const Tab = createBottomTabNavigator<StaffTabParamList>();

export default function StaffTabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <GlassTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: 'transparent' },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          tabBarIcon: ({ color, size }) => <LayoutDashboard color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Escalations"
        component={EscalationsStack}
        options={{
          tabBarIcon: ({ color, size }) => <Headset color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Live"
        component={LiveChatScreen}
        options={{
          tabBarIcon: ({ color, size }) => <MessageSquare color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="More"
        component={MoreStack}
        options={{
          tabBarIcon: ({ color, size }) => <Menu color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
}
