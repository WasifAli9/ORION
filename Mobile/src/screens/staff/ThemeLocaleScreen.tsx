import { TAB_BAR_CLEARANCE } from '../../theme/layoutChrome';
import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ScreenHeader, Card, Button, SelectSheet } from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { useTheme, spacing, type ThemeMode } from '../../theme';
import { useSession } from '../../store/session';
import type { StaffMoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<StaffMoreStackParamList, 'ThemeLocale'>;

export default function ThemeLocaleScreen({ navigation }: Props) {
  const { colors, themeMode, setThemeMode, isDark, glass } = useTheme();
  const { locale, setLocale } = useSession();

  async function changeTheme(mode: string) {
    await setThemeMode(mode as ThemeMode);
  }

  return (
    <ScreenBackground>
      <ScreenHeader
        title="Theme & language"
        subtitle={`Active: ${isDark ? 'dark' : 'light'}`}
        rightSlot={
          <Button title="Back" variant="ghost" size="sm" onPress={() => navigation.goBack()} />
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Card>
          <Text style={[styles.label, { color: glass.glassTextPrimary }]}>Appearance</Text>
          <SelectSheet
            value={themeMode}
            onValueChange={(v) => void changeTheme(v)}
            options={[
              { label: 'Auto (system)', value: 'auto' },
              { label: 'Light', value: 'light' },
              { label: 'Dark', value: 'dark' },
            ]}
          />
        </Card>
        <Card>
          <Text style={[styles.label, { color: glass.glassTextPrimary }]}>Language</Text>
          <SelectSheet
            value={locale}
            onValueChange={(v) => void setLocale(v as 'en' | 'ur')}
            options={[
              { label: 'English', value: 'en' },
              { label: 'Urdu (اردو)', value: 'ur' },
            ]}
          />
          <Text style={{ color: colors.text.muted, marginTop: spacing[3], fontSize: 12 }}>
            Urdu uses right-to-left layout where the chat chrome supports it.
          </Text>
        </Card>
        <Card>
          <Text style={[styles.label, { color: glass.glassTextPrimary }]}>Brand colours</Text>
          <View style={styles.swatches}>
            {[
              ['Navy', colors.navy],
              ['Brass', colors.brass],
              ['Alabaster', colors.alabaster],
              ['Success', colors.success],
            ].map(([label, hex]) => (
              <View key={label} style={styles.swatch}>
                <View style={[styles.chip, { backgroundColor: hex }]} />
                <Text style={{ color: glass.glassTextSecondary, fontSize: 12 }}>{label}</Text>
              </View>
            ))}
          </View>
        </Card>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {padding: spacing[5], gap: spacing[3], paddingBottom: TAB_BAR_CLEARANCE},
  label: { fontWeight: '600', marginBottom: spacing[2] },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[3] },
  swatch: { alignItems: 'center', gap: 4 },
  chip: { width: 36, height: 36, borderRadius: 8 },
});
