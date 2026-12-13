import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StaffSession } from '../types/staff';

const STAFF_KEY = 'orion.staff.session';
const GUEST_CONV_KEY = 'orion.guest.conversation_id';
const LOCALE_KEY = 'orion.locale';

type Locale = 'en' | 'ur';

type SessionContextType = {
  ready: boolean;
  staff: StaffSession | null;
  conversationId: string;
  locale: Locale;
  setStaff: (session: StaffSession | null) => Promise<void>;
  setConversationId: (id: string) => Promise<void>;
  setLocale: (locale: Locale) => Promise<void>;
  logout: () => Promise<void>;
};

const SessionContext = createContext<SessionContextType | undefined>(undefined);

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await SecureStore.getItemAsync(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [staff, setStaffState] = useState<StaffSession | null>(null);
  const [conversationId, setConversationIdState] = useState('');
  const [locale, setLocaleState] = useState<Locale>('en');

  useEffect(() => {
    (async () => {
      const [session, conv, loc] = await Promise.all([
        readJson<StaffSession>(STAFF_KEY),
        AsyncStorage.getItem(GUEST_CONV_KEY),
        AsyncStorage.getItem(LOCALE_KEY),
      ]);
      if (session?.token) setStaffState(session);
      if (conv) setConversationIdState(conv);
      if (loc === 'ur' || loc === 'en') setLocaleState(loc);
      setReady(true);
    })();
  }, []);

  const setStaff = useCallback(async (session: StaffSession | null) => {
    setStaffState(session);
    if (session) {
      await SecureStore.setItemAsync(STAFF_KEY, JSON.stringify(session));
    } else {
      await SecureStore.deleteItemAsync(STAFF_KEY);
    }
  }, []);

  const setConversationId = useCallback(async (id: string) => {
    setConversationIdState(id);
    if (id) await AsyncStorage.setItem(GUEST_CONV_KEY, id);
    else await AsyncStorage.removeItem(GUEST_CONV_KEY);
  }, []);

  const setLocale = useCallback(async (next: Locale) => {
    setLocaleState(next);
    await AsyncStorage.setItem(LOCALE_KEY, next);
  }, []);

  const logout = useCallback(async () => {
    await setStaff(null);
  }, [setStaff]);

  const value = useMemo(
    () => ({
      ready,
      staff,
      conversationId,
      locale,
      setStaff,
      setConversationId,
      setLocale,
      logout,
    }),
    [ready, staff, conversationId, locale, setStaff, setConversationId, setLocale, logout],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextType {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession requires SessionProvider');
  return ctx;
}
