/**
 * ORION glass Input — tinted fields with brass focus border.
 */
import React, { useState } from 'react';
import { TextInput, Text, View, StyleSheet, type TextInputProps } from 'react-native';
import { spacing, typography, borderRadius } from '../../theme';
import { useTheme } from '../../theme/ThemeContext';
import { useResponsive } from '../../hooks/useResponsive';

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  required?: boolean;
}

export default function Input({
  label,
  error,
  style,
  multiline,
  required,
  onFocus,
  onBlur,
  ...props
}: InputProps) {
  const { colors, glass } = useTheme();
  const { getButtonHeight, getFontSize } = useResponsive();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.container}>
      {label ? (
        <Text
          style={[
            styles.label,
            { color: glass.glassTextPrimary, fontSize: getFontSize(typography.fontSize.sm) },
          ]}
        >
          {label}
          {required ? (
            <Text style={{ color: colors.destructive.DEFAULT }}> *</Text>
          ) : null}
        </Text>
      ) : null}
      <TextInput
        style={[
          styles.input,
          {
            borderColor: error
              ? colors.destructive.DEFAULT
              : focused
                ? glass.glassBorderActive
                : glass.glassBorder,
            backgroundColor: glass.inputFill,
            color: glass.glassTextPrimary,
            fontSize: getFontSize(typography.fontSize.base),
            minHeight: multiline ? getButtonHeight('lg') * 2 : getButtonHeight('md'),
          },
          style,
        ]}
        placeholderTextColor={colors.text.muted}
        multiline={multiline}
        accessibilityLabel={label}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        {...props}
      />
      {error ? (
        <Text
          style={{
            color: colors.destructive.DEFAULT,
            fontSize: getFontSize(typography.fontSize.xs),
            marginTop: spacing[1],
          }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing[4] },
  label: {
    fontWeight: typography.fontWeight.semibold,
    marginBottom: spacing[2],
    fontFamily: typography.fontFamily.sans,
    letterSpacing: 0.2,
  },
  input: {
    borderWidth: 1.5,
    borderRadius: borderRadius.lg,
    padding: spacing[3],
    fontFamily: typography.fontFamily.sans,
  },
});
