import { TAB_BAR_CLEARANCE } from '../../theme/layoutChrome';
import React, { useCallback, useState } from 'react';
import { Text, FlatList, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ScreenHeader,
  Card,
  LoadingSpinner,
  Button,
  EmptyState,
  ChatMarkdown,
} from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { useTheme, spacing, borderRadius } from '../../theme';
import { useSession } from '../../store/session';
import { staffApi } from '../../services/api';
import type { StaffMoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<StaffMoreStackParamList, 'ConversationDetail'>;

type Msg = {
  id?: string;
  role: string;
  text: string;
  sources?: { document?: string; page?: number }[];
};

export default function ConversationDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const { colors, glass } = useTheme();
  const { staff } = useSession();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useFocusEffect(
    useCallback(() => {
      if (!staff?.token) return;
      setLoading(true);
      setError('');
      staffApi(staff.token)
        .get<{ messages?: Msg[] }>(`/api/conversations/${id}`)
        .then((data) => setMessages(data.messages || []))
        .catch((err) => {
          setMessages([]);
          setError(err instanceof Error ? err.message : 'Failed to load');
        })
        .finally(() => setLoading(false));
    }, [staff?.token, id]),
  );

  return (
    <ScreenBackground>
      <ScreenHeader
        title="Conversation"
        subtitle={String(id).slice(0, 12)}
        rightSlot={
          <Button title="Back" variant="ghost" size="sm" onPress={() => navigation.goBack()} />
        }
      />
      {loading ? (
        <LoadingSpinner />
      ) : (
        <FlatList
          data={messages}
          keyExtractor={(item, index) => item.id || String(index)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState
              title={error || 'No messages'}
              message={error ? undefined : 'This conversation has no stored turns.'}
            />
          }
          renderItem={({ item }) => (
            <Card style={styles.bubble}>
              <Text style={{ color: colors.brass, fontWeight: '600', marginBottom: 4 }}>
                {item.role}
              </Text>
              {item.role === 'user' || item.role === 'customer' ? (
                <Text style={{ color: glass.glassTextPrimary }}>{item.text}</Text>
              ) : (
                <ChatMarkdown text={item.text} color={glass.glassTextPrimary} />
              )}
              {item.sources?.length ? (
                <Text style={{ color: colors.text.muted, marginTop: spacing[2], fontSize: 12 }}>
                  Sources:{' '}
                  {item.sources
                    .map((s) => `${s.document || 'doc'}${s.page != null ? ` p.${s.page}` : ''}`)
                    .join(', ')}
                </Text>
              ) : null}
            </Card>
          )}
        />
      )}
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: {padding: spacing[5], gap: spacing[2], flexGrow: 1, paddingBottom: TAB_BAR_CLEARANCE},
  bubble: { marginBottom: spacing[2], borderRadius: borderRadius.xl },
});
