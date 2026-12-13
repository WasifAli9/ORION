import React, { useEffect, useState } from 'react';
import { Text, StyleSheet } from 'react-native';
import * as Network from 'expo-network';
import { useTheme, spacing } from '../../theme';

export default function OfflineBanner() {
  const { colors } = useTheme();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const state = await Network.getNetworkStateAsync();
        if (alive) setOffline(!(state.isConnected && state.isInternetReachable !== false));
      } catch {
        if (alive) setOffline(false);
      }
    };
    void tick();
    const id = setInterval(tick, 5000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  if (!offline) return null;
  return (
    <Text
      style={[styles.banner, { backgroundColor: colors.warning, color: colors.darkNavy }]}
      accessibilityRole="alert"
    >
      You appear offline. Chat and staff actions need a network.
    </Text>
  );
}

const styles = StyleSheet.create({
  banner: {
    textAlign: 'center',
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[3],
    fontWeight: '600',
    fontSize: 13,
  },
});
