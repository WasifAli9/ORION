import { TAB_BAR_CLEARANCE } from '../../theme/layoutChrome';
import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  Alert,
  Modal,
  Pressable,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ScreenHeader,
  Card,
  Badge,
  Button,
  Input,
  EmptyState,
  LoadingSpinner,
  SelectSheet,
  SegmentedControl,
  StatTile,
  SectionCard,
} from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { useTheme, spacing, borderRadius } from '../../theme';
import { useSession } from '../../store/session';
import { staffApi } from '../../services/api';
import type { StaffAccount } from '../../types/staff';
import type { StaffMoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<StaffMoreStackParamList, 'Team'>;
type Filter = 'all' | 'admins' | 'operators' | 'active' | 'inactive';

export default function TeamScreen({ navigation }: Props) {
  const { colors, glass } = useTheme();
  const { staff } = useSession();
  const [items, setItems] = useState<StaffAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('operator');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!staff?.token) return;
    try {
      setError('');
      const data = await staffApi(staff.token).get<{ items: StaffAccount[] }>('/api/staff');
      setItems(data.items || []);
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

  const filtered = useMemo(() => {
    switch (filter) {
      case 'admins':
        return items.filter((i) => i.role === 'administrator');
      case 'operators':
        return items.filter((i) => i.role === 'operator');
      case 'active':
        return items.filter((i) => i.active);
      case 'inactive':
        return items.filter((i) => !i.active);
      default:
        return items;
    }
  }, [items, filter]);

  const counts = useMemo(
    () => ({
      admins: items.filter((i) => i.role === 'administrator').length,
      operators: items.filter((i) => i.role === 'operator').length,
      active: items.filter((i) => i.active).length,
    }),
    [items],
  );

  async function create() {
    if (!staff?.token) return;
    setBusy(true);
    try {
      await staffApi(staff.token).post('/api/staff', {
        name: name.trim(),
        email: email.trim(),
        role,
        password,
      });
      setOpen(false);
      setName('');
      setEmail('');
      setPassword('');
      await load();
    } catch (err) {
      Alert.alert('Create failed', err instanceof Error ? err.message : '');
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(account: StaffAccount) {
    if (!staff?.token) return;
    try {
      await staffApi(staff.token).patch(`/api/staff/${account.id}`, {
        active: !account.active,
      });
      await load();
    } catch (err) {
      Alert.alert('Update failed', err instanceof Error ? err.message : '');
    }
  }

  async function resetPassword(account: StaffAccount) {
    if (!staff?.token) return;
    const next = `Temp${Date.now().toString().slice(-6)}!`;
    try {
      await staffApi(staff.token).post(`/api/staff/${account.id}/reset-password`, {
        password: next,
      });
      Alert.alert(
        'Password reset',
        `Share this temporary password securely with ${account.name}, then ask them to change it:\n\n${next}`,
      );
    } catch (err) {
      Alert.alert('Reset failed', err instanceof Error ? err.message : '');
    }
  }

  return (
    <ScreenBackground>
      <ScreenHeader
        title="Team"
        subtitle="Staff accounts"
        rightSlot={
          <View style={{ flexDirection: 'row', gap: spacing[2] }}>
            <Button title="Add" size="sm" onPress={() => setOpen(true)} />
            <Button title="Back" variant="ghost" size="sm" onPress={() => navigation.goBack()} />
          </View>
        }
      />
      {loading && !items.length ? (
        <LoadingSpinner />
      ) : (
        <FlatList
          data={filtered}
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
                <StatTile label="Total" value={items.length} tone="brass" style={styles.stat} />
                <StatTile label="Active" value={counts.active} tone="success" style={styles.stat} />
                <StatTile label="Admins" value={counts.admins} tone="info" style={styles.stat} />
              </View>
              <SegmentedControl
                value={filter}
                onChange={(v) => setFilter(v as Filter)}
                options={[
                  { label: 'All', value: 'all', count: items.length },
                  { label: 'Admins', value: 'admins', count: counts.admins },
                  { label: 'Operators', value: 'operators', count: counts.operators },
                  { label: 'Active', value: 'active', count: counts.active },
                  { label: 'Inactive', value: 'inactive' },
                ]}
              />
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              title={error || 'No staff accounts'}
              message={error ? undefined : 'Add an operator or administrator.'}
            />
          }
          renderItem={({ item }) => (
            <Card style={styles.row}>
              <View style={styles.top}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: glass.glassTextPrimary, fontWeight: '700' }}>
                    {item.name}
                  </Text>
                  <Text style={{ color: glass.glassTextSecondary, marginTop: 2 }}>
                    {item.email}
                  </Text>
                </View>
                <View style={styles.badges}>
                  <Badge size="sm" variant={item.active ? 'success' : 'secondary'}>
                    {item.active ? 'active' : 'disabled'}
                  </Badge>
                  <Badge size="sm" variant="primary">
                    {item.role}
                  </Badge>
                </View>
              </View>
              <View style={styles.actions}>
                <Button
                  title={item.active ? 'Disable' : 'Enable'}
                  size="sm"
                  variant="outline"
                  onPress={() => void toggleActive(item)}
                />
                <Button
                  title="Reset password"
                  size="sm"
                  variant="secondary"
                  onPress={() => void resetPassword(item)}
                />
              </View>
            </Card>
          )}
        />
      )}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: glass.glassBackgroundElevated,
                borderColor: glass.glassBorder,
                ...glass.glassShadow,
              },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <SectionCard title="New staff" subtitle="Create an operator or administrator account.">
              <Input label="Name" value={name} onChangeText={setName} required />
              <Input
                label="Email"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                required
              />
              <Input
                label="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                required
              />
              <SelectSheet
                value={role}
                onValueChange={setRole}
                options={[
                  { label: 'Operator', value: 'operator' },
                  { label: 'Administrator', value: 'administrator' },
                ]}
              />
              <Button title="Create account" onPress={() => void create()} loading={busy} />
            </SectionCard>
          </Pressable>
        </Pressable>
      </Modal>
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
  stats: { flexDirection: 'row', gap: spacing[2] },
  stat: { minWidth: 0, flex: 1 },
  row: { marginBottom: spacing[2], borderRadius: borderRadius.xl },
  top: { flexDirection: 'row', gap: spacing[2], marginBottom: spacing[2] },
  badges: { gap: spacing[1], alignItems: 'flex-end' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    borderTopLeftRadius: borderRadius['2xl'],
    borderTopRightRadius: borderRadius['2xl'],
    padding: spacing[5],
    borderWidth: 1,
  },
});
