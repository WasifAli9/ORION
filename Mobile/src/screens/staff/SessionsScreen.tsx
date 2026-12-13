import { TAB_BAR_CLEARANCE } from '../../theme/layoutChrome';
import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ScreenHeader,
  Card,
  Badge,
  EmptyState,
  LoadingSpinner,
  Button,
  StatTile,
} from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { useTheme, spacing, typography, borderRadius } from '../../theme';
import { useActiveSessions } from '../../hooks/useActiveSessions';
import { formatDuration } from '../../utils/escalationState';
import type { StaffMoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<StaffMoreStackParamList, 'Sessions'>;

export default function SessionsScreen({ navigation }: Props) {
  const { colors, glass } = useTheme();
  const { sessions, loading, error, refresh } = useActiveSessions(true);
  const [refreshing, setRefreshing] = useState(false);

  const aiCount = sessions.filter((s) => (s.phase || '').includes('ai') || s.phase === 'agent').length;
  const operatorCount = sessions.filter((s) => s.phase === 'operator').length;

  return (
    <ScreenBackground>
      <ScreenHeader
        title="Live sessions"
        subtitle="Open web chats · auto-refresh"
        rightSlot={
          <Button title="Back" variant="ghost" size="sm" onPress={() => navigation.goBack()} />
        }
      />
      {loading && !sessions.length ? (
        <LoadingSpinner />
      ) : (
        <FlatList
          data={sessions}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                await refresh();
                setRefreshing(false);
              }}
              tintColor={colors.brass}
            />
          }
          ListHeaderComponent={
            <View style={styles.stats}>
              <StatTile label="Active" value={sessions.length} tone="brass" style={styles.stat} />
              <StatTile label="With AI" value={aiCount} tone="info" style={styles.stat} />
              <StatTile label="Operator" value={operatorCount} tone="warning" style={styles.stat} />
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              title={error || 'No active sessions'}
              message={error ? undefined : 'Idle chats drop off after the idle timeout.'}
            />
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() =>
                navigation.navigate('ConversationDetail', { id: String(item.id) })
              }
            >
              <Card style={styles.row}>
                <View style={styles.top}>
                  <Text style={{ color: glass.glassTextPrimary, fontWeight: '700' }}>
                    {String(item.id).slice(0, 8)}…
                  </Text>
                  <Badge size="sm" variant="secondary">
                    {item.phase || item.channel || 'web'}
                  </Badge>
                </View>
                <Text style={{ color: glass.glassTextSecondary }} numberOfLines={2}>
                  {item.preview || item.intent || 'Active session'}
                </Text>
                <Text style={{ color: colors.text.muted, fontSize: typography.fontSize.xs, marginTop: 6 }}>
                  {formatDuration(item.duration_seconds)} · tap to open transcript
                </Text>
              </Card>
            </TouchableOpacity>
          )}
        />
      )}
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: spacing[5],
    gap: spacing[2],
    flexGrow: 1,
    paddingBottom: TAB_BAR_CLEARANCE,
  },
  stats: {
    flexDirection: 'row',
    gap: spacing[2],
    marginBottom: spacing[2],
  },
  stat: { minWidth: 0, flex: 1 },
  row: { marginBottom: spacing[2], borderRadius: borderRadius.xl },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing[2],
    gap: spacing[2],
  },
});
