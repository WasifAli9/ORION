import { TAB_BAR_CLEARANCE } from '../../theme/layoutChrome';
import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  Alert,
  TextInput,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ScreenHeader,
  Card,
  Badge,
  Button,
  EmptyState,
  LoadingSpinner,
  SelectSheet,
  StatTile,
  SectionCard,
} from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { useTheme, spacing, borderRadius, typography } from '../../theme';
import { useSession } from '../../store/session';
import { staffApi } from '../../services/api';
import type { StaffMoreStackParamList } from '../../navigation/types';

type Doc = {
  id: string;
  name?: string;
  filename?: string;
  status?: string;
  topic?: string;
};

type Props = NativeStackScreenProps<StaffMoreStackParamList, 'Knowledge'>;

const TOPICS = [
  { label: 'General', value: 'general' },
  { label: 'Accounts', value: 'accounts' },
  { label: 'Cards', value: 'cards' },
  { label: 'Digital', value: 'digital' },
  { label: 'Fees', value: 'fees' },
];

function statusVariant(status?: string): 'success' | 'warning' | 'destructive' | 'secondary' | 'primary' {
  switch ((status || '').toLowerCase()) {
    case 'active':
      return 'success';
    case 'queued':
    case 'waiting':
    case 'processing':
      return 'warning';
    case 'failed':
      return 'destructive';
    case 'paused':
      return 'secondary';
    default:
      return 'primary';
  }
}

export default function KnowledgeScreen({ navigation }: Props) {
  const { colors, glass } = useTheme();
  const { staff } = useSession();
  const [items, setItems] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('general');
  const [searchHits, setSearchHits] = useState<{ text?: string; title?: string; score?: number }[]>(
    [],
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!staff?.token) return;
    try {
      setError('');
      const data = await staffApi(staff.token).get<{ items?: Doc[]; documents?: Doc[] }>(
        '/api/documents',
      );
      setItems(data.items || data.documents || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [staff?.token]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load();
    }, [load]),
  );

  const stats = useMemo(() => {
    const lower = (s?: string) => (s || '').toLowerCase();
    return {
      total: items.length,
      waiting: items.filter((d) =>
        ['queued', 'waiting', 'processing'].includes(lower(d.status)),
      ).length,
      active: items.filter((d) => lower(d.status) === 'active').length,
      paused: items.filter((d) => lower(d.status) === 'paused').length,
      failed: items.filter((d) => lower(d.status) === 'failed').length,
    };
  }, [items]);

  async function upload() {
    if (!staff?.token) return;
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'text/markdown', 'text/plain'],
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets?.[0]) return;
    const asset = picked.assets[0];
    const form = new FormData();
    form.append('topic', topic);
    form.append('file', {
      uri: asset.uri,
      name: asset.name || 'upload.pdf',
      type: asset.mimeType || 'application/pdf',
    } as unknown as Blob);
    setBusyId('upload');
    try {
      await staffApi(staff.token).post('/api/documents', form);
      await load();
    } catch (err) {
      Alert.alert('Upload failed', err instanceof Error ? err.message : '');
    } finally {
      setBusyId(null);
    }
  }

  async function inject(id: string) {
    if (!staff?.token) return;
    setBusyId(id);
    try {
      await staffApi(staff.token).post(`/api/documents/${id}/inject`);
      await load();
    } catch (err) {
      Alert.alert('Inject failed', err instanceof Error ? err.message : '');
    } finally {
      setBusyId(null);
    }
  }

  async function pause(id: string) {
    if (!staff?.token) return;
    setBusyId(id);
    try {
      await staffApi(staff.token).post(`/api/documents/${id}/pause`);
      await load();
    } catch (err) {
      Alert.alert('Pause failed', err instanceof Error ? err.message : '');
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    if (!staff?.token) return;
    Alert.alert('Delete document', 'Remove this document from the knowledge base?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setBusyId(id);
            try {
              await staffApi(staff.token!).del(`/api/documents/${id}`);
              await load();
            } catch (err) {
              Alert.alert('Delete failed', err instanceof Error ? err.message : '');
            } finally {
              setBusyId(null);
            }
          })();
        },
      },
    ]);
  }

  async function search() {
    if (!staff?.token || !query.trim()) return;
    try {
      const data = await staffApi(staff.token).get<{
        items?: { text?: string; title?: string; score?: number }[];
      }>(`/api/knowledge/search?q=${encodeURIComponent(query.trim())}`);
      setSearchHits(data.items || []);
    } catch (err) {
      Alert.alert('Search failed', err instanceof Error ? err.message : '');
    }
  }

  return (
    <ScreenBackground>
      <ScreenHeader
        title="Knowledge"
        subtitle="PDF and Markdown only"
        rightSlot={
          <Button title="Back" variant="ghost" size="sm" onPress={() => navigation.goBack()} />
        }
      />
      {loading && !items.length ? (
        <LoadingSpinner />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load();
              }}
              tintColor={colors.brass}
            />
          }
          ListHeaderComponent={
            <View style={styles.header}>
              <View style={styles.stats}>
                <StatTile label="Total" value={stats.total} tone="brass" style={styles.stat} />
                <StatTile label="Active" value={stats.active} tone="success" style={styles.stat} />
                <StatTile label="Waiting" value={stats.waiting} tone="warning" style={styles.stat} />
                <StatTile label="Failed" value={stats.failed} tone="critical" style={styles.stat} />
              </View>

              <SectionCard title="Upload" subtitle="Choose a topic, then pick a PDF or Markdown file.">
                <SelectSheet value={topic} onValueChange={setTopic} options={TOPICS} />
                <Button
                  title="Upload document"
                  onPress={() => void upload()}
                  loading={busyId === 'upload'}
                />
              </SectionCard>

              <SectionCard title="Retrieval search" subtitle="Test what the knowledge base returns.">
                <View style={styles.searchRow}>
                  <TextInput
                    value={query}
                    onChangeText={setQuery}
                    placeholder="Search knowledge…"
                    placeholderTextColor={colors.text.muted}
                    style={[
                      styles.search,
                      {
                        backgroundColor: glass.inputFill,
                        color: glass.glassTextPrimary,
                        borderColor: glass.glassBorder,
                      },
                    ]}
                  />
                  <Button title="Search" size="sm" variant="outline" onPress={() => void search()} />
                </View>
                {searchHits.length ? (
                  <View style={styles.hits}>
                    {searchHits.slice(0, 5).map((hit, i) => (
                      <Text
                        key={i}
                        style={{ color: glass.glassTextSecondary, marginTop: spacing[2] }}
                        numberOfLines={3}
                      >
                        {hit.title ? `${hit.title}: ` : ''}
                        {hit.text}
                      </Text>
                    ))}
                    <Button
                      title="Clear hits"
                      size="sm"
                      variant="ghost"
                      onPress={() => setSearchHits([])}
                    />
                  </View>
                ) : null}
              </SectionCard>

              <Text style={[styles.sectionLabel, { color: glass.glassTextPrimary }]}>
                Documents
              </Text>
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              title={error || 'No documents'}
              message={error ? undefined : 'Upload a PDF or Markdown file to get started.'}
            />
          }
          renderItem={({ item }) => (
            <Card style={styles.row}>
              <View style={styles.top}>
                <Text
                  style={{ color: glass.glassTextPrimary, fontWeight: '700', flex: 1 }}
                  numberOfLines={1}
                >
                  {item.name || item.filename || item.id}
                </Text>
                <Badge size="sm" variant={statusVariant(item.status)}>
                  {item.status || '—'}
                </Badge>
              </View>
              <Text style={{ color: colors.text.muted, fontSize: typography.fontSize.sm }}>
                {item.topic || 'general'}
              </Text>
              <View style={styles.actions}>
                <Button
                  title="Inject"
                  size="sm"
                  onPress={() => void inject(item.id)}
                  loading={busyId === item.id}
                />
                <Button
                  title="Pause"
                  size="sm"
                  variant="outline"
                  onPress={() => void pause(item.id)}
                  disabled={busyId === item.id}
                />
                <Button
                  title="Delete"
                  size="sm"
                  variant="destructive"
                  onPress={() => void remove(item.id)}
                  disabled={busyId === item.id}
                />
              </View>
            </Card>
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
  header: { gap: spacing[3], marginBottom: spacing[2] },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  stat: { minWidth: '47%', flexGrow: 1 },
  searchRow: { flexDirection: 'row', gap: spacing[2], alignItems: 'center' },
  search: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing[3],
    minHeight: 40,
  },
  hits: { marginTop: spacing[1] },
  sectionLabel: {
    fontSize: typography.fontSize.lg,
    fontWeight: '700',
    marginTop: spacing[1],
  },
  row: { marginBottom: spacing[2], borderRadius: borderRadius.xl },
  top: {
    flexDirection: 'row',
    gap: spacing[2],
    alignItems: 'center',
    marginBottom: spacing[2],
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginTop: spacing[3] },
});
