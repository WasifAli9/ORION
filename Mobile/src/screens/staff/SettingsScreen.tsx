import { TAB_BAR_CLEARANCE } from '../../theme/layoutChrome';
import React, { useCallback, useState } from 'react';
import { StyleSheet, ScrollView, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ScreenHeader,
  Input,
  Button,
  LoadingSpinner,
  EmptyState,
  SectionCard,
} from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { spacing } from '../../theme';
import { useSession } from '../../store/session';
import { staffApi } from '../../services/api';
import type { StaffMoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<StaffMoreStackParamList, 'Settings'>;

type Settings = {
  unresolved_limit?: number;
  wait_seconds?: number;
  idle_minutes?: number;
  negative_streak?: number;
};

export default function SettingsScreen({ navigation }: Props) {
  const { staff } = useSession();
  const [form, setForm] = useState<Settings>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useFocusEffect(
    useCallback(() => {
      if (!staff?.token) return;
      setLoading(true);
      setError('');
      staffApi(staff.token)
        .get<Settings>('/api/settings')
        .then(setForm)
        .catch((err) => {
          setForm({});
          setError(err instanceof Error ? err.message : 'Failed to load settings');
        })
        .finally(() => setLoading(false));
    }, [staff?.token]),
  );

  async function save() {
    if (!staff?.token) return;
    setSaving(true);
    try {
      await staffApi(staff.token).post('/api/settings', {
        unresolved_limit: Number(form.unresolved_limit),
        wait_seconds: Number(form.wait_seconds),
        idle_minutes: Number(form.idle_minutes),
        negative_streak: Number(form.negative_streak),
      });
      Alert.alert('Saved', 'Escalation rules updated on the server.');
    } catch (err) {
      Alert.alert('Save failed', err instanceof Error ? err.message : '');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScreenBackground>
      <ScreenHeader
        title="Settings"
        subtitle="Escalation and idle rules"
        rightSlot={
          <Button title="Back" variant="ghost" size="sm" onPress={() => navigation.goBack()} />
        }
      />
      {loading ? (
        <LoadingSpinner />
      ) : error && !Object.keys(form).length ? (
        <EmptyState title="Could not load settings" message={error} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <SectionCard
            title="Escalation rules"
            subtitle="These values control when ORION waits, idles, or hands a chat to a person."
          >
            <Input
              label="Unresolved limit"
              keyboardType="number-pad"
              value={String(form.unresolved_limit ?? '')}
              onChangeText={(v) =>
                setForm((f) => ({ ...f, unresolved_limit: Number(v) || 0 }))
              }
            />
            <Input
              label="Wait seconds before notify"
              keyboardType="number-pad"
              value={String(form.wait_seconds ?? '')}
              onChangeText={(v) =>
                setForm((f) => ({ ...f, wait_seconds: Number(v) || 0 }))
              }
            />
            <Input
              label="Idle minutes (open session TTL)"
              keyboardType="number-pad"
              value={String(form.idle_minutes ?? '')}
              onChangeText={(v) =>
                setForm((f) => ({ ...f, idle_minutes: Number(v) || 0 }))
              }
            />
            <Input
              label="Negative streak before escalate"
              keyboardType="number-pad"
              value={String(form.negative_streak ?? '')}
              onChangeText={(v) =>
                setForm((f) => ({ ...f, negative_streak: Number(v) || 0 }))
              }
            />
            <Button title="Save rules" onPress={() => void save()} loading={saving} />
          </SectionCard>
        </ScrollView>
      )}
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing[5], gap: spacing[3], paddingBottom: TAB_BAR_CLEARANCE },
});
