import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useTheme, spacing, borderRadius } from '../../theme';

type Props = {
  label?: string;
};

/** Three bouncing dots while ORION prepares a reply. */
export default function TypingIndicator({ label = 'ORION is preparing a response' }: Props) {
  const { colors, glass } = useTheme();
  const a = useRef(new Animated.Value(0)).current;
  const b = useRef(new Animated.Value(0)).current;
  const c = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const bounce = (value: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(value, {
            toValue: 1,
            duration: 320,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(value, {
            toValue: 0,
            duration: 320,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      );

    const anims = [bounce(a, 0), bounce(b, 140), bounce(c, 280)];
    anims.forEach((anim) => anim.start());
    return () => anims.forEach((anim) => anim.stop());
  }, [a, b, c]);

  const dot = (value: Animated.Value) => ({
    transform: [
      {
        translateY: value.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -5],
        }),
      },
    ],
    opacity: value.interpolate({
      inputRange: [0, 1],
      outputRange: [0.35, 1],
    }),
  });

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: glass.glassFlat,
          borderColor: glass.glassBorder,
        },
      ]}
      accessibilityRole="text"
      accessibilityLabel={label}
    >
      <View style={styles.dots}>
        <Animated.View style={[styles.dot, { backgroundColor: colors.brass }, dot(a)]} />
        <Animated.View style={[styles.dot, { backgroundColor: colors.brass }, dot(b)]} />
        <Animated.View style={[styles.dot, { backgroundColor: colors.brass }, dot(c)]} />
      </View>
      <Text style={[styles.label, { color: glass.glassTextSecondary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'flex-start',
    maxWidth: '88%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[3],
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    marginBottom: spacing[2],
  },
  dots: { flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 14 },
  dot: { width: 7, height: 7, borderRadius: 999 },
  label: { fontSize: 13, flexShrink: 1 },
});
