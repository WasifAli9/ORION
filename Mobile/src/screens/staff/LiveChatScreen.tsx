import { TAB_BAR_CLEARANCE } from '../../theme/layoutChrome';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { useFocusEffect, useRoute, type RouteProp } from '@react-navigation/native';
import { ChevronLeft } from 'lucide-react-native';
import {
  ScreenHeader,
  Button,
  Card,
  Badge,
  EmptyState,
  ChatMarkdown,
  TypingIndicator,
  SectionCard,
} from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { useTheme, spacing, borderRadius, typography, layout } from '../../theme';
import { useSession } from '../../store/session';
import { connectOperator } from '../../services/operatorSocket';
import { staffApi } from '../../services/api';
import type { StaffTabParamList } from '../../navigation/types';
import type { RecentCase } from '../../types/metrics';
import { needsAccept, withStaff } from '../../utils/escalationState';

type LiveMsg = { id: string; role: string; text: string };
type InboxItem = {
  conversation_id: string;
  preview?: string;
  escalation_id?: string;
  status?: string;
};

export default function LiveChatScreen() {
  const { colors, glass } = useTheme();
  const { staff } = useSession();
  const route = useRoute<RouteProp<StaffTabParamList, 'Live'>>();
  const listRef = useRef<FlatList<LiveMsg>>(null);
  const [socketStatus, setSocketStatus] = useState<'open' | 'closed' | 'error'>('closed');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null);
  const [messages, setMessages] = useState<LiveMsg[]>([]);
  const [draft, setDraft] = useState('');
  const [inbox, setInbox] = useState<InboxItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadError, setLoadError] = useState('');
  const opRef = useRef<ReturnType<typeof connectOperator> | null>(null);
  const activeIdRef = useRef<string | null>(null);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  const mergeInbox = useCallback((rows: InboxItem[]) => {
    setInbox((prev) => {
      const map = new Map<string, InboxItem>();
      [...rows, ...prev].forEach((row) => {
        if (!row.conversation_id) return;
        map.set(row.conversation_id, { ...map.get(row.conversation_id), ...row });
      });
      return Array.from(map.values());
    });
  }, []);

  const bootstrapInbox = useCallback(async () => {
    if (!staff?.token) return;
    try {
      const data = await staffApi(staff.token).get<{ items: RecentCase[] }>(
        '/api/escalations?status=',
      );
      const email = staff.email?.toLowerCase();
      const rows = (data.items || [])
        .filter((item) => needsAccept(item) || withStaff(item))
        .filter(
          (item) =>
            needsAccept(item) ||
            String(item.owner_email || '').toLowerCase() === email,
        )
        .map((item) => ({
          conversation_id: String(item.conversation_id || ''),
          preview: item.summary || item.trigger || '',
          escalation_id: String(item.id),
          status: item.status,
        }))
        .filter((row) => row.conversation_id);
      mergeInbox(rows);
    } catch {
      // keep WS-driven inbox
    }
  }, [staff?.token, staff?.email, mergeInbox]);

  const closeThread = useCallback(() => {
    setActiveId(null);
    setActiveCaseId(null);
    setMessages([]);
    setDraft('');
    setLoadError('');
  }, []);

  const openConversation = useCallback(
    async (conversationId: string, escalationId?: string) => {
      if (!staff?.token) return;
      setActiveId(conversationId);
      setActiveCaseId(escalationId ? String(escalationId) : null);
      setLoadingHistory(true);
      setLoadError('');
      try {
        const detail = await staffApi(staff.token).get<{
          messages?: { id?: string | number; role: string; text?: string; content?: string }[];
          case?: { id?: string | number };
        }>(`/api/conversations/${conversationId}`);
        if (detail.case?.id != null) {
          setActiveCaseId(String(detail.case.id));
        }
        setMessages(
          (detail.messages || []).map((m, i) => ({
            id: String(m.id ?? i),
            role: m.role,
            text: String(m.text || m.content || ''),
          })),
        );
        requestAnimationFrame(() => {
          listRef.current?.scrollToEnd({ animated: false });
        });
      } catch (err) {
        setMessages([]);
        setLoadError(err instanceof Error ? err.message : 'Could not load conversation');
      } finally {
        setLoadingHistory(false);
      }
    },
    [staff?.token],
  );

  useFocusEffect(
    useCallback(() => {
      void bootstrapInbox();
      const conversationId = route.params?.conversationId;
      const escalationId = route.params?.escalationId;
      if (conversationId) {
        void openConversation(conversationId, escalationId);
      }
    }, [bootstrapInbox, openConversation, route.params?.conversationId, route.params?.escalationId]),
  );

  useEffect(() => {
    if (!staff?.token) return;
    const op = connectOperator({
      token: staff.token,
      onStatus: setSocketStatus,
      onEvent: (message) => {
        const type = String(message.type);
        const cid = String(message.conversation_id || '');
        if (
          type === 'operator_inbox' ||
          type === 'escalation' ||
          type === 'new_case' ||
          type === 'case_update'
        ) {
          if (cid) {
            mergeInbox([
              {
                conversation_id: cid,
                preview: String(message.preview || message.summary || ''),
                escalation_id: message.escalation_id
                  ? String(message.escalation_id)
                  : message.case_id
                    ? String(message.case_id)
                    : undefined,
                status: message.status ? String(message.status) : undefined,
              },
            ]);
          }
        }
        if (type === 'ok' && message.action === 'reply') {
          return;
        }
        if (
          cid &&
          cid === activeIdRef.current &&
          (type === 'message' ||
            type === 'operator_message' ||
            type === 'customer_message' ||
            type === 'session_message')
        ) {
          setMessages((prev) => [
            ...prev,
            {
              id: `${Date.now()}-${prev.length}`,
              role: String(message.role || (type === 'operator_message' ? 'operator' : 'customer')),
              text: String(message.text || message.content || ''),
            },
          ]);
        }
      },
    });
    opRef.current = op;
    return () => op.close();
  }, [staff?.token, mergeInbox]);

  function send() {
    const text = draft.trim();
    if (!text || !activeId || !activeCaseId) return;
    const ok = opRef.current?.send({
      type: 'reply',
      case_id: Number(activeCaseId),
      text,
    });
    if (ok) {
      setMessages((prev) => [
        ...prev,
        { id: `${Date.now()}`, role: 'operator', text },
      ]);
      setDraft('');
      requestAnimationFrame(() => {
        listRef.current?.scrollToEnd({ animated: true });
      });
    }
  }

  const backControl = (
    <TouchableOpacity
      onPress={activeId ? closeThread : undefined}
      disabled={!activeId}
      style={styles.backBtn}
      accessibilityRole="button"
      accessibilityLabel="Back to inbox"
    >
      <ChevronLeft size={22} color={activeId ? glass.glassTextPrimary : colors.text.muted} />
      <Text
        style={{
          color: activeId ? glass.glassTextPrimary : colors.text.muted,
          fontWeight: '700',
        }}
      >
        Back
      </Text>
    </TouchableOpacity>
  );

  return (
    <ScreenBackground>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <ScreenHeader
          title="Live chat"
          subtitle={activeId ? `Case · ${activeId.slice(0, 8)}…` : 'Operator takeover'}
          rightSlot={
            <View style={styles.headerRight}>
              <Badge size="sm" variant={socketStatus === 'open' ? 'success' : 'warning'}>
                {socketStatus === 'open' ? 'Connected' : 'Offline down'}
              </Badge>
            </View>
          }
        />

        {!activeId ? (
          <FlatList
            style={styles.flex}
            data={inbox}
            keyExtractor={(item) => item.conversation_id}
            contentContainerStyle={styles.list}
            ListHeaderComponent={
              <SectionCard title="Inbox" subtitle="Owned and pending cases ready for reply">
                <Text style={{ color: colors.text.muted, fontSize: typography.fontSize.xs }}>
                  Accept a case from Escalations or Dashboard, then open it here.
                </Text>
              </SectionCard>
            }
            ListEmptyComponent={
              <EmptyState
                title="No live handoff yet"
                message="Accept an escalation, then the conversation appears here."
              />
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() =>
                  void openConversation(item.conversation_id, item.escalation_id)
                }
              >
                <Card style={styles.row}>
                  <View style={styles.rowTop}>
                    <Text style={{ color: glass.glassTextPrimary, fontWeight: '700' }}>
                      {item.conversation_id.slice(0, 8)}…
                    </Text>
                    <Badge size="sm" variant="secondary">
                      {item.status || 'open'}
                    </Badge>
                  </View>
                  <Text style={{ color: glass.glassTextSecondary }} numberOfLines={2}>
                    {item.preview || 'Open conversation'}
                  </Text>
                </Card>
              </TouchableOpacity>
            )}
          />
        ) : (
          <View style={styles.thread}>
            <View style={styles.toolbar}>
              {backControl}
              <Button title="Inbox" variant="ghost" size="sm" onPress={closeThread} />
            </View>

            <View style={styles.messagesPane}>
              {loadingHistory ? (
                <View style={styles.typingWrap}>
                  <TypingIndicator label="Loading conversation…" />
                </View>
              ) : (
                <FlatList
                  ref={listRef}
                  style={styles.flex}
                  data={messages}
                  keyExtractor={(item) => item.id}
                  contentContainerStyle={styles.threadList}
                  keyboardShouldPersistTaps="handled"
                  onContentSizeChange={() =>
                    listRef.current?.scrollToEnd({ animated: false })
                  }
                  ListEmptyComponent={
                    <EmptyState
                      title={loadError || 'No messages yet'}
                      message={
                        loadError
                          ? undefined
                          : 'Waiting for the customer or your first reply.'
                      }
                    />
                  }
                  renderItem={({ item }) => {
                    const mine =
                      item.role === 'operator' || item.role === 'assistant';
                    return (
                      <View
                        style={[
                          styles.bubble,
                          {
                            alignSelf: mine ? 'flex-end' : 'flex-start',
                            backgroundColor: mine ? colors.brass : glass.glassFlat,
                            borderColor: glass.glassBorder,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: colors.text.muted,
                            fontSize: 11,
                            marginBottom: 4,
                            fontWeight: '600',
                          }}
                        >
                          {item.role}
                        </Text>
                        {mine && item.role === 'operator' ? (
                          <Text style={{ color: colors.darkNavy }}>{item.text}</Text>
                        ) : (
                          <ChatMarkdown
                            text={item.text}
                            color={mine ? colors.darkNavy : glass.glassTextPrimary}
                          />
                        )}
                      </View>
                    );
                  }}
                />
              )}
            </View>

            <View
              style={[
                styles.composer,
                {
                  borderTopColor: glass.glassBorder,
                  backgroundColor: glass.composerFill,
                },
              ]}
            >
              {!activeCaseId ? (
                <Text style={{ color: colors.warning, fontSize: 12, marginBottom: spacing[2] }}>
                  Case id missing — open from Escalations after Accept.
                </Text>
              ) : null}
              <View style={styles.composerRow}>
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  placeholder="Reply as operator…"
                  placeholderTextColor={colors.text.muted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: glass.inputFill,
                      color: glass.glassTextPrimary,
                      borderColor: glass.glassBorder,
                    },
                  ]}
                  editable={socketStatus === 'open' && Boolean(activeCaseId)}
                  onSubmitEditing={send}
                  returnKeyType="send"
                />
                <Button
                  title="Send"
                  onPress={send}
                  disabled={
                    !draft.trim() || socketStatus !== 'open' || !activeCaseId
                  }
                />
              </View>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing[1],
  },
  thread: {
    flex: 1,
    minHeight: 0,
    paddingBottom: TAB_BAR_CLEARANCE,
  },
  messagesPane: {
    flex: 1,
    minHeight: 0,
  },
  list: {
    padding: layout.screenPadding,
    gap: spacing[2],
    flexGrow: 1,
    paddingBottom: TAB_BAR_CLEARANCE,
  },
  threadList: {
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing[3],
    gap: spacing[2],
    flexGrow: 1,
  },
  row: { marginBottom: spacing[2] },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing[2],
    gap: spacing[2],
  },
  toolbar: {
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing[2],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  typingWrap: {
    flex: 1,
    padding: layout.screenPadding,
    justifyContent: 'center',
  },
  bubble: {
    maxWidth: '85%',
    padding: spacing[3],
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    marginBottom: spacing[2],
  },
  composer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing[3],
    paddingBottom: spacing[3],
    borderTopWidth: 1,
  },
  composerRow: {
    flexDirection: 'row',
    gap: spacing[2],
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing[3],
    minHeight: 44,
  },
});
