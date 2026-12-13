import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, spacing, layout } from '../theme';
import { moderateScale } from '../utils/responsive';

/** Floating frosted tab bar — signature glass chrome. Destinations unchanged. */
export default function GlassTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { colors, glass, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, layout.tabBarMinBottomInset);
  const height = moderateScale(layout.tabBarBaseHeight, 0.2);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { paddingBottom: bottom, paddingHorizontal: spacing[3] }]}
    >
      <View
        style={[
          styles.bar,
          {
            height,
            borderColor: isDark ? 'rgba(180,154,102,0.45)' : glass.glassBorder,
            ...glass.glassShadow,
          },
        ]}
      >
        {Platform.OS !== 'web' ? (
          <BlurView
            intensity={glass.glassBlur}
            tint={isDark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <LinearGradient
          pointerEvents="none"
          colors={[
            glass.tabBarFill,
            isDark ? 'rgba(48,68,91,0.7)' : 'rgba(255,255,255,0.55)',
            glass.cardWashBrass,
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.row}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const focused = state.index === index;
            const label =
              typeof options.tabBarLabel === 'string'
                ? options.tabBarLabel
                : options.title ?? route.name;
            const color = focused ? (isDark ? colors.brass : colors.navy) : glass.glassTextSecondary;
            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) {
                navigation.navigate(route.name, route.params);
              }
            };

            return (
              <TouchableOpacity
                key={route.key}
                accessibilityRole="button"
                accessibilityState={focused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel}
                onPress={onPress}
                style={styles.item}
                activeOpacity={0.75}
              >
                <View
                  style={[
                    styles.pill,
                    focused && {
                      backgroundColor: glass.tabBarActiveFill,
                      borderColor: colors.brass,
                    },
                  ]}
                >
                  {options.tabBarIcon?.({ focused, color, size: 22 })}
                  <Text style={[styles.label, { color }]} numberOfLines={1}>
                    {label}
                  </Text>
                </View>
                {focused ? (
                  <View style={[styles.indicator, { backgroundColor: colors.brass }]} />
                ) : (
                  <View style={styles.indicatorSpacer} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  bar: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 1,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing[1],
  },
  pill: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'transparent',
    minWidth: 58,
  },
  label: { fontSize: 10, fontWeight: '700' },
  indicator: {
    marginTop: 2,
    width: 16,
    height: 3,
    borderRadius: 2,
  },
  indicatorSpacer: { marginTop: 2, height: 3 },
});
