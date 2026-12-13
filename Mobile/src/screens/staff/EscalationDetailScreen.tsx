import { TAB_BAR_CLEARANCE } from '../../theme/layoutChrome';
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect, CommonActions } from '@react-navigation/native';
import {
  ScreenHeader,
  Button,
  Input,
  LoadingSpinner,
  SelectSheet,
  Badge,
  EmptyState,
  SectionCard,
} from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { useTheme, spacing, typography } from '../../theme';
import { useSession } from '../../store/session';
import { staffApi } from '../../services/api';
import type { EscalationsStackParamList } from '../../navigation/EscalationsStack';
import { relativeTime } from '../../utils/escalationState';
import type { RecentCase } from '../../types/metrics';

type Props = NativeStackScreenProps<EscalationsStackParamList, 'EscalationDetail'>;

export default function EscalationDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const { colors, glass } = useTheme();
  const { staff } = useSession();
  const [item, setItem] = useState<RecentCase | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('resolved');
  const [note, setNote] = useState('');
  const [attempt, setAttempt] = useState('completed');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!staff?.token) return;
    try {
      setError('');
      const data = await staffApi(staff.token).get<{ items: RecentCase[] }>(
        '/api/escalations?status=',
      );
      const found =
        (data.items || []).find((row) => String(row.id) === String(id)) || null;
      setItem(found);
      if (!found) setError('Case not found in the current list.');
    } catch (err) {
      setItem(null);
      setError(err instanceof Error ? err.message : 'Failed to load case');
    } finally {
      setLoading(false);
    }
  }, [staff?.token, id]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load();
    }, [load]),
  );

  function openLive() {
    const conversationId = item?.conversation_id
      ? String(item.conversation_id)
      : undefined;
    navigation.getParent()?.dispatch(
      CommonActions.navigate({
        name: 'Live',
        params: {
          conversationId,
          escalationId: String(id),
        },
      }),
    );
  }

  async function accept() {
    if (!staff?.token) return;
    setBusy(true);
    try {
      await staffApi(staff.token).post(`/api/escalations/${id}/accept`);
      await load();
      openLive();
    } catch (err) {
      Alert.alert('Accept failed', err instanceof Error ? err.message : '');
    } finally {
      setBusy(false);
    }
  }

  async function resolve() {
    if (!staff?.token) return;
    setBusy(true);
    try {
      await staffApi(staff.token).post(`/api/escalations/${id}/resolve`, {
        category,
        note,
      });
      navigation.goBack();
    } catch (err) {
      Alert.alert('Resolve failed', err instanceof Error ? err.message : '');
    } finally {
      setBusy(false);
    }
  }

  async function logAttempt() {
    if (!staff?.token) return;
    setBusy(true);
    try {
      await staffApi(staff.token).post(`/api/escalations/${id}/attempts`, {
        result: attempt,
      });
      await load();
    } catch (err) {
      Alert.alert('Attempt failed', err instanceof Error ? err.message : '');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <ScreenBackground>
        <ScreenHeader title="Escalation" />
        <LoadingSpinner />
      </ScreenBackground>
    );
  }

  if (!item) {
    return (
      <ScreenBackground>
        <ScreenHeader
          title="Escalation"
          rightSlot={
            <Button title="Back" variant="ghost" size="sm" onPress={() => navigation.goBack()} />
          }
        />
        <EmptyState title="Case unavailable" message={error || 'Try refreshing the list.'} />
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground>
      <ScreenHeader
        title={`Case ${String(id).slice(0, 8)}`}
        subtitle={relativeTime(item.created_at) || String(item.status || '')}
        rightSlot={
          <Button title="Back" variant="ghost" size="sm" onPress={() => navigation.goBack()} />
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        <SectionCard
          title="Case summary"
          rightSlot={
            <Badge
              size="sm"
              variant={
                item.status === 'pending'
                  ? 'warning'
                  : item.status === 'resolved'
                    ? 'success'
                    : 'primary'
              }
            >
              {item.status || 'case'}
            </Badge>
          }
        >
          <Text style={{ color: glass.glassTextPrimary, fontWeight: '600', lineHeight: 22 }}>
            {item.summary || item.trigger || 'No reason'}
          </Text>
          <Text style={[styles.meta, { color: colors.text.muted }]}>
            {[item.channel, item.priority, item.owner_email || 'Unassigned']
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <Text style={[styles.meta, { color: colors.text.muted }]}>
            Conversation {String(item.conversation_id || '—')}
          </Text>
          <View style={styles.actions}>
            {item.status === 'pending' || !item.owner_email ? (
              <Button title="Accept case" onPress={() => void accept()} loading={busy} />
            ) : null}
            {item.conversation_id ? (
              <Button title="Open live chat" variant="secondary" onPress={openLive} />
            ) : null}
          </View>
        </SectionCard>

        <SectionCard title="Resolve" subtitle="Close the case when the customer is helped.">
          <SelectSheet
            value={category}
            onValueChange={setCategory}
            options={[
              { label: 'Resolved', value: 'resolved' },
              { label: 'Unable to help', value: 'unable' },
              { label: 'Spam', value: 'spam' },
            ]}
          />
          <Input label="Note" value={note} onChangeText={setNote} multiline />
          <Button title="Resolve" onPress={() => void resolve()} loading={busy} />
        </SectionCard>

        <SectionCard title="Callback attempt" subtitle="Log phone follow-up results.">
          <SelectSheet
            value={attempt}
            onValueChange={setAttempt}
            options={[
              { label: 'Completed', value: 'completed' },
              { label: 'No answer', value: 'no_answer' },
              { label: 'Wrong number', value: 'wrong_number' },
            ]}
          />
          <Button
            title="Log attempt"
            variant="secondary"
            onPress={() => void logAttempt()}
            loading={busy}
          />
        </SectionCard>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing[5],
    gap: spacing[3],
    paddingBottom: TAB_BAR_CLEARANCE,
  },
  meta: {
    fontSize: typography.fontSize.sm,
    marginTop: spacing[1],
  },
  actions: {
    gap: spacing[2],
    marginTop: spacing[2],
  },
});
