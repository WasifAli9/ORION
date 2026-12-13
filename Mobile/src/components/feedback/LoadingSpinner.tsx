/**
 * Portable LoadingSpinner — source used hardcoded #007AFF;
 * this version uses brand primary from tokens.
 */
import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { spacing } from '../../theme';

export default function LoadingSpinner({ color }: { color?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.container} accessibilityLabel="Loading">
      <ActivityIndicator size="large" color={color || theme.colors.primary.DEFAULT} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing[5],
  },
});
