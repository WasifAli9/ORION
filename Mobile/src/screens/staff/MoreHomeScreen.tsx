import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  BookOpen,
  BarChart3,
  Users,
  Settings,
  Phone,
  MessagesSquare,
  Radio,
  Palette,
  LogOut,
} from 'lucide-react-native';
import { ScreenHeader, Card, GlassListItem, SectionCard } from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { useTheme, spacing, borderRadius, typography } from '../../theme';
import { TAB_BAR_CLEARANCE } from '../../theme/layoutChrome';
import { useSession } from '../../store/session';
import { canAccess, type StaffArea } from '../../navigation/navRoles';
import type { StaffMoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<StaffMoreStackParamList, 'MoreHome'>;

type LinkItem = {
  title: string;
  subtitle: string;
  route: keyof StaffMoreStackParamList;
  area: StaffArea | null;
  icon: React.ComponentType<{ size?: number; color?: string }>;
};

const SECTIONS: { title: string; links: LinkItem[] }[] = [
  {
    title: 'Operations',
    links: [
      {
        title: 'Sessions',
        subtitle: 'Active web chats right now',
        route: 'Sessions',
        area: 'Sessions',
        icon: Radio,
      },
      {
        title: 'Conversations',
        subtitle: 'History, filters, and sources',
        route: 'Conversations',
        area: 'Conversations',
        icon: MessagesSquare,
      },
      {
        title: 'Voice',
        subtitle: 'SIP not connected yet',
        route: 'VoiceShell',
        area: 'VoiceShell',
        icon: Phone,
      },
    ],
  },
  {
    title: 'Knowledge & insights',
    links: [
      {
        title: 'Knowledge',
        subtitle: 'Upload, inject, search documents',
        route: 'Knowledge',
        area: 'Knowledge',
        icon: BookOpen,
      },
      {
        title: 'Analytics',
        subtitle: 'Volume, outcomes, latency',
        route: 'Analytics',
        area: 'Analytics',
        icon: BarChart3,
      },
    ],
  },
  {
    title: 'Administration',
    links: [
      {
        title: 'Team',
        subtitle: 'Staff accounts and roles',
        route: 'Team',
        area: 'Team',
        icon: Users,
      },
      {
        title: 'Settings',
        subtitle: 'Escalation and idle rules',
        route: 'Settings',
        area: 'Settings',
        icon: Settings,
      },
      {
        title: 'Theme & language',
        subtitle: 'Light / dark · English / Urdu',
        route: 'ThemeLocale',
        area: null,
        icon: Palette,
      },
    ],
  },
];

export default function MoreHomeScreen({ navigation }: Props) {
  const { colors, glass } = useTheme();
  const { staff, logout } = useSession();

  return (
    <ScreenBackground>
      <ScreenHeader
        title="More"
        subtitle={staff ? `${staff.name} · ${staff.role}` : 'Staff'}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {SECTIONS.map((section) => {
          const links = section.links.filter(
            (link) => !link.area || canAccess(staff?.role, link.area),
          );
          if (!links.length) return null;
          return (
            <SectionCard key={section.title} title={section.title}>
              <Card padding="none" elevated={false}>
                {links.map((link, index) => {
                  const Icon = link.icon;
                  return (
                    <GlassListItem
                      key={link.route}
                      title={link.title}
                      subtitle={link.subtitle}
                      last={index === links.length - 1}
                      onPress={() => navigation.navigate(link.route as never)}
                      left={
                        <View
                          style={[
                            styles.icon,
                            {
                              backgroundColor: glass.glassFlatSecondary,
                              borderColor: glass.glassBorder,
                            },
                          ]}
                        >
                          <Icon size={20} color={colors.brass} />
                        </View>
                      }
                    />
                  );
                })}
              </Card>
            </SectionCard>
          );
        })}

        <Card padding="md">
          <GlassListItem
            title="Sign out"
            subtitle="End this staff session"
            last
            onPress={() => void logout()}
            left={
              <View
                style={[
                  styles.icon,
                  {
                    backgroundColor: 'rgba(217, 79, 79, 0.15)',
                    borderColor: 'rgba(217, 79, 79, 0.35)',
                  },
                ]}
              >
                <LogOut size={20} color={colors.destructive.DEFAULT} />
              </View>
            }
          />
        </Card>
        <Text style={[styles.footnote, { color: colors.text.muted }]}>
          ORION staff console · one business per deployment
        </Text>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing[5], gap: spacing[3], paddingBottom: TAB_BAR_CLEARANCE },
  icon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  footnote: {
    textAlign: 'center',
    fontSize: typography.fontSize.xs,
    marginTop: spacing[1],
  },
});
