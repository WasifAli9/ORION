import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import {
  ScreenHeader,
  Button,
  Card,
  Badge,
  Input,
  EmptyState,
  GlassListItem,
} from '../../components';
import ScreenBackground from '../../components/layout/ScreenBackground';
import { useTheme, spacing } from '../../theme';

/** Visual QA — ORION glassmorphism (navy / brass / alabaster). */
export default function DesignSystemShowcase() {
  const { colors, glass, isDark } = useTheme();
  return (
    <ScreenBackground>
      <ScreenHeader
        title="ORION glass"
        subtitle={`${isDark ? 'Dark' : 'Light'} · Navy · Brass · Alabaster`}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Card elevated blur>
          <Text style={{ color: glass.glassTextPrimary, fontWeight: '700', fontSize: 18 }}>
            Elevated glass panel
          </Text>
          <Text style={{ color: glass.glassTextSecondary, marginTop: spacing[2] }}>
            Blur reserved for elevated chrome only.
          </Text>
          <View style={styles.row}>
            {[colors.navy, colors.deepSlate, colors.brass, colors.alabaster].map((hex) => (
              <View key={hex} style={[styles.swatch, { backgroundColor: hex }]} />
            ))}
          </View>
        </Card>
        <Card>
          <GlassListItem title="List item" subtitle="Separator row, no nested blur" />
          <GlassListItem title="Last item" last />
        </Card>
        <View style={styles.row}>
          <Badge>Brass</Badge>
          <Badge variant="success">Success</Badge>
          <Badge variant="warning">Warning</Badge>
          <Badge variant="destructive">Critical</Badge>
        </View>
        <Input label="Glass field" placeholder="Type here" />
        <Button title="Primary (navy)" onPress={() => {}} />
        <Button title="Secondary (brass)" variant="secondary" onPress={() => {}} />
        <Button title="Glass" variant="glass" onPress={() => {}} />
        <Button title="Outline" variant="outline" onPress={() => {}} />
        <EmptyState title="Empty state" message="Readable on frosted backgrounds." />
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing[5], gap: spacing[3] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginTop: spacing[3] },
  swatch: { width: 48, height: 48, borderRadius: 8 },
});
