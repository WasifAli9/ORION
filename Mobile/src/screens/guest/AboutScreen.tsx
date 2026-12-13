import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { ScreenHeader, Card, Button } from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { useTheme, spacing } from '../../theme';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { GuestStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<GuestStackParamList, 'About'>;

export default function AboutScreen({ navigation }: Props) {
  const { colors, glass } = useTheme();
  return (
    <ScreenBackground>
      <ScreenHeader title="About ORION" subtitle="AI customer care for one business" />
      <ScrollView contentContainerStyle={styles.content}>
        <Card>
          <Text style={[styles.title, { color: glass.glassTextPrimary }]}>ORION</Text>
          <Text style={{ color: glass.glassTextSecondary, marginTop: spacing[2] }}>
            Answers come from the business knowledge base. When ORION cannot confirm
            an answer, it says so and can connect you with a human operator.
          </Text>
          <Text style={{ color: colors.text.muted, marginTop: spacing[3] }}>
            Phone / LiveKit calling is not connected in this app build.
          </Text>
        </Card>
        <Button title="Open chat" onPress={() => navigation.navigate('Chat')} />
        <Button
          title="Staff login"
          variant="outline"
          onPress={() => navigation.navigate('Login')}
        />
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing[5], gap: spacing[4] },
  title: { fontSize: 22, fontWeight: '700' },
});
