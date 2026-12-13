import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Alert,
  Image,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Moon, Sun, UserRound } from 'lucide-react-native';
import {
  Button,
  ScreenHeader,
  Badge,
  GlassIconButton,
  ChatMarkdown,
  TypingIndicator,
} from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { useTheme } from '../../theme';
import { spacing, borderRadius } from '../../theme';
import { useSession } from '../../store/session';
import { connectChat, type ChatStatus } from '../../services/chatSocket';
import { MESSAGE_MAX } from '../../config/env';
import type { GuestStackParamList } from '../../navigation/types';

const orionMark = require('../../../assets/icon.png');

type Msg = {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'typing';
  text: string;
  partial?: boolean;
};

type Props = NativeStackScreenProps<GuestStackParamList, 'Chat'>;

export default function ChatScreen({ navigation }: Props) {
  const { colors, glass, isDark, setThemeMode } = useTheme();
  const insets = useSafeAreaInsets();
  const { conversationId, setConversationId, locale, staff } = useSession();
  const [status, setStatus] = useState<ChatStatus>('connecting');
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [waitingHuman, setWaitingHuman] = useState(false);
  const chatRef = useRef<ReturnType<typeof connectChat> | null>(null);
  const listRef = useRef<FlatList<Msg>>(null);
  const partialId = useRef<string | null>(null);
  const initialConv = useRef(conversationId);
  const localeRef = useRef(locale);
  localeRef.current = locale;

  const showTyping = busy && !messages.some((m) => m.partial);
  const listData: Msg[] = showTyping
    ? [
        ...messages,
        {
          id: 'typing',
          role: 'typing',
          text: waitingHuman
            ? locale === 'ur'
              ? 'ایک سپورٹ ایجنٹ کا انتظار ہے…'
              : 'Waiting for a support agent…'
            : locale === 'ur'
              ? 'ORION جواب تیار کر رہا ہے'
              : 'ORION is preparing a response',
        },
      ]
    : messages;

  useEffect(() => {
    const chat = connectChat({
      conversationId: initialConv.current || undefined,
      onStatus: setStatus,
      onSession: (id) => {
        void setConversationId(id);
      },
      onEvent: (message) => {
        const type = String(message.type);
        if (type === 'typing') {
          setBusy(true);
          return;
        }
        if (type === 'message' || type === 'answer') {
          partialId.current = null;
          setMessages((prev) => [
            ...prev.filter((m) => !m.partial),
            {
              id: `${Date.now()}-a`,
              role: 'assistant',
              text: String(message.text || message.message || ''),
            },
          ]);
          setBusy(false);
          setWaitingHuman(false);
        } else if (type === 'partial') {
          const text = String(message.text || '');
          setBusy(true);
          setMessages((prev) => {
            if (partialId.current) {
              return prev.map((m) =>
                m.id === partialId.current ? { ...m, text } : m,
              );
            }
            const id = `${Date.now()}-p`;
            partialId.current = id;
            return [...prev, { id, role: 'assistant', text, partial: true }];
          });
        } else if (type === 'escalated') {
          setMessages((prev) => [
            ...prev,
            {
              id: `${Date.now()}-e`,
              role: 'system',
              text:
                localeRef.current === 'ur'
                  ? 'آپ کی درخواست ایک آپریٹر کو بھیج دی گئی ہے۔'
                  : 'Your request was sent to a human operator.',
            },
          ]);
          setBusy(false);
          setWaitingHuman(false);
        } else if (type === 'error') {
          setBusy(false);
          setWaitingHuman(false);
        }
      },
    });
    chatRef.current = chat;
    return () => chat.close();
  }, [setConversationId]);

  useEffect(() => {
    if (!listData.length) return;
    const id = requestAnimationFrame(() => {
      listRef.current?.scrollToEnd({ animated: true });
    });
    return () => cancelAnimationFrame(id);
  }, [listData.length, showTyping, busy]);

  async function send() {
    const text = draft.trim();
    if (!text || busy) return;
    if (text.length > MESSAGE_MAX) {
      Alert.alert('Too long', `Keep messages under ${MESSAGE_MAX} characters.`);
      return;
    }
    setDraft('');
    setWaitingHuman(false);
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-u`, role: 'user', text },
    ]);
    setBusy(true);
    await chatRef.current?.sendMessage(text, locale);
  }

  async function requestHuman() {
    setWaitingHuman(true);
    setBusy(true);
    await chatRef.current?.requestHuman();
  }

  const statusLabel =
    status === 'ready'
      ? 'Online'
      : status === 'reconnecting'
        ? 'Reconnecting…'
        : status === 'offline'
          ? 'Offline'
          : 'Connecting…';

  return (
<ScreenBackground>
  <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      <ScreenHeader
        title="ORION"
        subtitle={
          locale === 'ur' ? 'کسٹمر چیٹ' : 'Customer support chat'
        }
        rightSlot={
          <View style={styles.headerActions}>
            <Badge
              variant={status === 'ready' ? 'success' : status === 'offline' ? 'destructive' : 'warning'}
              size="sm"
            >
              {statusLabel}
            </Badge>
            <GlassIconButton
              accessibilityLabel={isDark ? 'Switch to light mood' : 'Switch to dark mood'}
              onPress={() => void setThemeMode(isDark ? 'light' : 'dark')}
            >
              {isDark ? (
                <Sun size={18} color={colors.brass} />
              ) : (
                <Moon size={18} color={glass.glassTextPrimary} />
              )}
            </GlassIconButton>
            {!staff ? (
              <TouchableOpacity
                onPress={() => navigation.navigate('Login')}
                accessibilityRole="button"
                accessibilityLabel="Staff login"
              >
                <UserRound size={22} color={glass.glassTextPrimary} />
              </TouchableOpacity>
            ) : null}
          </View>
        }
      />

      <FlatList
        ref={listRef}
        data={listData}
        extraData={{ busy, showTyping, waitingHuman, status }}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          busy ? undefined : (
            <View style={styles.empty}>
              <Image source={orionMark} style={styles.emptyLogo} accessibilityIgnoresInvertColors />
              {status === 'ready' ? (
                <>
                  <Text style={[styles.emptyTitle, { color: glass.glassTextPrimary }]}>
                    {locale === 'ur' ? 'سلام — پوچھیں' : 'Ask ORION anything'}
                  </Text>
                  <Text style={{ color: glass.glassTextSecondary, textAlign: 'center' }}>
                    {locale === 'ur'
                      ? 'جواب کاروبار کے دستاویز سے آتا ہے۔'
                      : 'Answers come from the business knowledge base.'}
                  </Text>
                </>
              ) : (
                <>
                  <ActivityIndicator color={colors.brass} style={styles.emptySpinner} />
                  <Text style={[styles.emptyTitle, { color: glass.glassTextPrimary }]}>
                    {status === 'offline'
                      ? locale === 'ur'
                        ? 'آف لائن'
                        : 'Offline'
                      : locale === 'ur'
                        ? 'ORION سے جڑ رہا ہے…'
                        : 'Connecting to ORION…'}
                  </Text>
                  <Text style={{ color: glass.glassTextSecondary, textAlign: 'center' }}>
                    {status === 'offline'
                      ? locale === 'ur'
                        ? 'نیٹ ورک چیک کریں، پھر دوبارہ کوشش کریں۔'
                        : 'Check your network, then try again.'
                      : locale === 'ur'
                        ? 'چیٹ جلد تیار ہو گی۔'
                        : 'Chat will be ready in a moment.'}
                  </Text>
                </>
              )}
            </View>
          )
        }
        renderItem={({ item }) => {
          if (item.role === 'typing') {
            return <TypingIndicator label={item.text} />;
          }
          const mine = item.role === 'user';
          const system = item.role === 'system';
          return (
            <View
              style={[
                styles.bubble,
                {
                  alignSelf: mine ? 'flex-end' : 'flex-start',
                  backgroundColor: system
                    ? glass.glassFlatSecondary
                    : mine
                      ? 'rgba(180, 154, 102, 0.92)'
                      : glass.glassFlat,
                  borderColor: glass.glassBorder,
                },
              ]}
            >
              {mine || system ? (
                <Text
                  style={{
                    color: mine ? colors.darkNavy : glass.glassTextPrimary,
                  }}
                >
                  {item.text}
                </Text>
              ) : (
                <ChatMarkdown text={item.text} color={glass.glassTextPrimary} />
              )}
            </View>
          );
        }}
      />

      <View
        style={[
          styles.composer,
          {
            borderTopColor: glass.glassBorder,
            backgroundColor: glass.composerFill,
            paddingBottom: Math.max(insets.bottom, spacing[3]),
          },
        ]}
      >
        <Button
          title={locale === 'ur' ? 'انسان سے بات' : 'Talk to human'}
          onPress={() => void requestHuman()}
          variant="glass"
          size="sm"
          disabled={busy || status !== 'ready'}
          style={styles.humanBtn}
        />
        <View style={styles.row}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={locale === 'ur' ? 'پیغام لکھیں…' : 'Type a message…'}
            placeholderTextColor={colors.text.muted}
            style={[
              styles.input,
              {
                backgroundColor: glass.inputFill,
                color: glass.glassTextPrimary,
                borderColor: glass.glassBorder,
              },
            ]}
            editable={!busy}
            maxLength={MESSAGE_MAX}
            onSubmitEditing={() => void send()}
            returnKeyType="send"
          />
          <Button
            title="Send"
            onPress={() => void send()}
            loading={busy}
            disabled={!draft.trim() || status !== 'ready'}
            size="md"
          />
        </View>
      </View></KeyboardAvoidingView>
</ScreenBackground>
);
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  list: { padding: spacing[5], gap: spacing[2], flexGrow: 1 },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing[8],
    gap: spacing[2],
  },
  emptyLogo: {
    width: 88,
    height: 88,
    borderRadius: 22,
    marginBottom: spacing[2],
  },
  emptySpinner: { marginTop: spacing[2] },
  emptyTitle: { fontSize: 18, fontWeight: '600', marginTop: spacing[2] },
  bubble: {
    maxWidth: '85%',
    padding: spacing[3],
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    marginBottom: spacing[2],
  },
  composer: {
    borderTopWidth: 1,
    paddingHorizontal: spacing[5],
    paddingTop: spacing[2],
    gap: spacing[2],
  },
  humanBtn: { alignSelf: 'flex-start' },
  row: { flexDirection: 'row', gap: spacing[2], alignItems: 'center' },
  input: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    minHeight: 44,
  },
});
