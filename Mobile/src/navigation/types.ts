import type { NavigatorScreenParams } from '@react-navigation/native';

export type GuestStackParamList = {
  Chat: undefined;
  About: undefined;
  Login: undefined;
};

export type AuthStackParamList = {
  Login: undefined;
};

export type StaffMoreStackParamList = {
  MoreHome: undefined;
  Sessions: undefined;
  Conversations: undefined;
  ConversationDetail: { id: string };
  Knowledge: undefined;
  Analytics: undefined;
  Team: undefined;
  Settings: undefined;
  VoiceShell: undefined;
  ThemeLocale: undefined;
};

export type StaffTabParamList = {
  Dashboard: undefined;
  Escalations: undefined;
  Live: { conversationId?: string; escalationId?: string } | undefined;
  More: NavigatorScreenParams<StaffMoreStackParamList> | undefined;
};

export type RootStackParamList = {
  Guest: undefined;
  Staff: undefined;
};
