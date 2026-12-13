import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Mic, PhoneOff, ShieldAlert } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ScreenHeader,
  Button,
  Badge,
  SectionCard,
  StatTile,
} from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { useTheme, spacing, borderRadius, typography } from '../../theme';
import { TAB_BAR_CLEARANCE } from '../../theme/layoutChrome';
import type { StaffMoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<StaffMoreStackParamList, 'VoiceShell'>;

/**
 * Telephony UI shell only — no LiveKit/SIP backend in ORION yet.
 * Controls are disabled; copy states coming soon honestly.
 */
export default function VoiceShellScreen({ navigation }: Props) {
  const { colors, glass } = useTheme();

  return (
    <ScreenBackground>
      <ScreenHeader
        title="Voice"
        subtitle="Telephony shell"
        rightSlot={
          <Button title="Back" variant="ghost" size="sm" onPress={() => navigation.goBack()} />
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        <SectionCard
          title="Phone path"
          subtitle="Pakistani SIP trunk → LiveKit SIP later. No live warm transfer."
          rightSlot={<Badge variant="warning">Not connected</Badge>}
          elevated
        >
          <View style={styles.hero}>
            <View
              style={[
                styles.iconWrap,
                {
                  backgroundColor: glass.glassFlatSecondary,
                  borderColor: glass.glassBorder,
                },
              ]}
            >
              <Mic size={36} color={colors.brass} />
            </View>
            <Text style={[styles.title, { color: glass.glassTextPrimary }]}>
              Calling is not available in this build
            </Text>
            <Text style={{ color: glass.glassTextSecondary, textAlign: 'center', lineHeight: 20 }}>
              Phone escalation creates a callback request. Softphone answer/mute/hang-up stay
              disabled until SIP is wired.
            </Text>
          </View>
        </SectionCard>

        <View style={styles.stats}>
          <StatTile label="Live calls" value="—" detail="Not measured" tone="muted" />
          <StatTile label="Numbers" value="—" detail="No trunk yet" tone="muted" />
        </View>

        <SectionCard title="Call controls" subtitle="Disabled on purpose — not a working softphone.">
          <View style={styles.controls}>
            <Button title="Answer" disabled onPress={() => {}} />
            <Button title="Mute" variant="glass" disabled onPress={() => {}} />
            <Button
              title="Hang up"
              variant="destructive"
              disabled
              onPress={() => {}}
              icon={<PhoneOff size={16} color={colors.destructive.foreground} />}
            />
          </View>
          <View style={styles.note}>
            <ShieldAlert size={14} color={colors.text.muted} />
            <Text style={{ color: colors.text.muted, fontSize: typography.fontSize.xs, flex: 1 }}>
              Microphone permission will be requested only when calling ships.
            </Text>
          </View>
        </SectionCard>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing[5], gap: spacing[3], paddingBottom: TAB_BAR_CLEARANCE },
  hero: { alignItems: 'center', gap: spacing[3] },
  iconWrap: {
    width: 88,
    height: 88,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  stats: { flexDirection: 'row', gap: spacing[3] },
  controls: { gap: spacing[2] },
  note: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], marginTop: spacing[2] },
});
