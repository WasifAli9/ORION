import React, { type ReactNode } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { spacing } from '../../theme';
import { useTheme } from '../../theme';

type Props = {
  title: string;
  subtitle?: string;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  last?: boolean;
};

/** Separator-based row — not a nested BlurView card. */
export default function GlassListItem({
  title,
  subtitle,
  left,
  right,
  onPress,
  style,
  last,
}: Props) {
  const { glass, colors } = useTheme();
  const body = (
    <View
      style={[
        styles.row,
        {
          borderBottomColor: glass.glassBorder,
          borderBottomWidth: last ? 0 : 1,
        },
        style,
      ]}
    >
      {left ? <View style={styles.left}>{left}</View> : null}
      <View style={styles.text}>
        <Text style={{ color: glass.glassTextPrimary, fontWeight: '700' }}>{title}</Text>
        {subtitle ? (
          <Text style={{ color: glass.glassTextSecondary, marginTop: 2 }}>{subtitle}</Text>
        ) : null}
      </View>
      {right ?? (
        <Text style={{ color: colors.brass, fontWeight: '700', fontSize: 16 }}>›</Text>
      )}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7} accessibilityRole="button">
        {body}
      </TouchableOpacity>
    );
  }
  return body;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingVertical: spacing[4],
    paddingHorizontal: spacing[3],
  },
  left: { width: 40, alignItems: 'center' },
  text: { flex: 1, minWidth: 0 },
});
