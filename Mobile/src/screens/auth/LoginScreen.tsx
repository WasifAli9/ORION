import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { User, Lock, Eye, EyeOff, ArrowRight, ChevronLeft } from 'lucide-react-native';
import ScreenBackground from '../../components/layout/ScreenBackground';
import GlassSurface from '../../components/layout/GlassSurface';
import { useTheme, spacing, typography, borderRadius } from '../../theme';
import { staffLogin } from '../../services/api';
import { useSession } from '../../store/session';
import type { GuestStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<GuestStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
  const { colors, glass, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { setStaff } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const ctaColors = isDark
    ? ([colors.brass, '#9A8254', colors.primary.dark] as const)
    : ([colors.navy, colors.deepSlate, '#30445B'] as const);
  const ctaText = isDark ? colors.darkNavy : colors.softWhite;

  async function onSubmit() {
    setError('');
    setLoading(true);
    try {
      const session = await staffLogin(email.trim(), password);
      await setStaff({
        token: session.token,
        role: session.role,
        email: session.email,
        name: session.name,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScreenBackground>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            {
              paddingTop: insets.top + spacing[4],
              paddingBottom: insets.bottom + spacing[6],
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.back}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ChevronLeft size={22} color={glass.glassTextPrimary} />
            <Text style={{ color: glass.glassTextPrimary, fontWeight: '600' }}>Back</Text>
          </TouchableOpacity>

          <View style={styles.stage}>
            <View style={styles.cardWrap}>
              <View
                style={[
                  styles.avatar,
                  {
                    backgroundColor: isDark ? colors.deepSlate : colors.navy,
                    borderColor: isDark ? colors.brass : '#FFFFFF',
                    shadowColor: colors.navy,
                  },
                ]}
              >
                <LinearGradient
                  colors={
                    isDark
                      ? [colors.brass, colors.primary.dark]
                      : [colors.navy, colors.deepSlate]
                  }
                  style={styles.avatarFill}
                >
                  <User size={36} color={isDark ? colors.darkNavy : colors.softWhite} strokeWidth={2} />
                </LinearGradient>
              </View>

              <GlassSurface blur elevated style={styles.card}>
                <Text style={[styles.title, { color: glass.glassTextPrimary }]}>Login</Text>
                <Text style={[styles.subtitle, { color: glass.glassTextSecondary }]}>
                  Welcome back. Sign in to continue to ORION.
                </Text>

                <View
                  style={[
                    styles.field,
                    {
                      backgroundColor: glass.inputFill,
                      borderColor: emailFocused
                        ? glass.glassBorderActive
                        : glass.glassBorder,
                    },
                  ]}
                >
                  <User
                    size={18}
                    color={emailFocused ? colors.brass : colors.text.muted}
                    strokeWidth={2}
                  />
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    placeholder="Email"
                    placeholderTextColor={colors.text.muted}
                    style={[styles.fieldInput, { color: glass.glassTextPrimary }]}
                    onFocus={() => setEmailFocused(true)}
                    onBlur={() => setEmailFocused(false)}
                    accessibilityLabel="Email"
                  />
                </View>

                <View
                  style={[
                    styles.field,
                    {
                      backgroundColor: glass.inputFill,
                      borderColor: passwordFocused
                        ? glass.glassBorderActive
                        : glass.glassBorder,
                    },
                  ]}
                >
                  <Lock
                    size={18}
                    color={passwordFocused ? colors.brass : colors.text.muted}
                    strokeWidth={2}
                  />
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    placeholder="Password"
                    placeholderTextColor={colors.text.muted}
                    style={[styles.fieldInput, { color: glass.glassTextPrimary }]}
                    onFocus={() => setPasswordFocused(true)}
                    onBlur={() => setPasswordFocused(false)}
                    accessibilityLabel="Password"
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword((v) => !v)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff size={18} color={colors.text.muted} />
                    ) : (
                      <Eye size={18} color={colors.text.muted} />
                    )}
                  </TouchableOpacity>
                </View>

                {error ? (
                  <Text style={[styles.error, { color: colors.destructive.DEFAULT }]}>
                    {error}
                  </Text>
                ) : null}

                <TouchableOpacity
                  activeOpacity={0.88}
                  onPress={() => void onSubmit()}
                  disabled={loading}
                  accessibilityRole="button"
                  accessibilityLabel="Login"
                  style={styles.ctaTouch}
                >
                  <LinearGradient
                    colors={[...ctaColors]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.cta, loading && styles.ctaDisabled]}
                  >
                    <ArrowRight size={18} color={ctaText} strokeWidth={2.4} />
                    <Text style={[styles.ctaText, { color: ctaText }]}>
                      {loading ? 'Signing in…' : 'Login'}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>

                <Text style={[styles.footnote, { color: colors.text.muted }]}>
                  Staff only · operators and administrators
                </Text>
              </GlassSurface>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing[5],
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    alignSelf: 'flex-start',
    marginBottom: spacing[4],
  },
  stage: {
    flex: 1,
    justifyContent: 'center',
    minHeight: 480,
  },
  cardWrap: {
    alignItems: 'center',
    paddingTop: 44,
  },
  avatar: {
    position: 'absolute',
    top: 0,
    zIndex: 2,
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 4,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 8,
  },
  avatarFill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    paddingTop: spacing[12],
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[6],
    borderRadius: borderRadius['3xl'],
    alignItems: 'stretch',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.4,
    marginBottom: spacing[2],
  },
  subtitle: {
    fontSize: typography.fontSize.sm,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing[6],
    paddingHorizontal: spacing[2],
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    borderWidth: 1.5,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing[5],
    minHeight: 52,
    marginBottom: spacing[3],
  },
  fieldInput: {
    flex: 1,
    fontSize: typography.fontSize.base,
    paddingVertical: spacing[3],
  },
  error: {
    fontSize: typography.fontSize.sm,
    marginBottom: spacing[3],
    textAlign: 'center',
  },
  ctaTouch: {
    marginTop: spacing[2],
    borderRadius: borderRadius.full,
    overflow: 'hidden',
  },
  cta: {
    minHeight: 52,
    borderRadius: borderRadius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
  },
  ctaDisabled: { opacity: 0.7 },
  ctaText: {
    fontSize: typography.fontSize.base,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  footnote: {
    marginTop: spacing[4],
    textAlign: 'center',
    fontSize: typography.fontSize.xs,
  },
});
