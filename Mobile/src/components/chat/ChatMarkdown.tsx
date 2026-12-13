import React, { useMemo } from 'react';
import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';
import Markdown from 'react-native-markdown-display';
import { useTheme, typography, spacing } from '../../theme';

type Props = {
  text: string;
  /** Override body colour (e.g. dark navy on brass user bubbles). */
  color?: string;
  style?: StyleProp<TextStyle>;
};

/**
 * Renders assistant replies with Markdown (bold, lists, etc.) like the web ChatText.
 * Images are not rendered.
 */
export default function ChatMarkdown({ text, color }: Props) {
  const { glass, colors } = useTheme();
  const bodyColor = color ?? glass.glassTextPrimary;

  const styles = useMemo(
    () =>
      StyleSheet.create({
        body: {
          color: bodyColor,
          fontSize: typography.fontSize.base,
          lineHeight: 22,
          fontFamily: typography.fontFamily.sans,
        },
        paragraph: {
          marginTop: 0,
          marginBottom: spacing[2],
          color: bodyColor,
          fontSize: typography.fontSize.base,
          lineHeight: 22,
        },
        strong: {
          fontWeight: typography.fontWeight.bold,
          color: bodyColor,
        },
        em: {
          fontStyle: 'italic',
          color: bodyColor,
        },
        bullet_list: {
          marginBottom: spacing[2],
        },
        ordered_list: {
          marginBottom: spacing[2],
        },
        list_item: {
          marginBottom: spacing[1],
          color: bodyColor,
        },
        bullet_list_icon: {
          color: colors.brass,
          fontSize: 14,
          lineHeight: 22,
          marginRight: spacing[2],
        },
        ordered_list_icon: {
          color: colors.brass,
          fontSize: typography.fontSize.sm,
          lineHeight: 22,
          marginRight: spacing[2],
        },
        heading1: {
          fontSize: typography.fontSize.xl,
          fontWeight: typography.fontWeight.bold,
          color: bodyColor,
          marginBottom: spacing[2],
        },
        heading2: {
          fontSize: typography.fontSize.lg,
          fontWeight: typography.fontWeight.bold,
          color: bodyColor,
          marginBottom: spacing[2],
        },
        heading3: {
          fontSize: typography.fontSize.base,
          fontWeight: typography.fontWeight.semibold,
          color: bodyColor,
          marginBottom: spacing[1],
        },
        link: {
          color: colors.brass,
          textDecorationLine: 'underline',
        },
        code_inline: {
          backgroundColor: glass.glassFlatSecondary,
          color: bodyColor,
          borderRadius: 4,
          paddingHorizontal: 4,
          fontFamily: typography.fontFamily.mono,
          fontSize: typography.fontSize.sm,
        },
        fence: {
          backgroundColor: glass.glassFlatSecondary,
          borderColor: glass.glassBorder,
          borderRadius: 8,
          padding: spacing[2],
          marginBottom: spacing[2],
        },
        code_block: {
          color: bodyColor,
          fontFamily: typography.fontFamily.mono,
          fontSize: typography.fontSize.sm,
        },
        blockquote: {
          borderLeftColor: colors.brass,
          borderLeftWidth: 3,
          paddingLeft: spacing[3],
          opacity: 0.9,
        },
        hr: {
          backgroundColor: glass.glassBorder,
          height: StyleSheet.hairlineWidth,
          marginVertical: spacing[3],
        },
      }),
    [bodyColor, colors.brass, glass.glassBorder, glass.glassFlatSecondary],
  );

  return (
    <Markdown style={styles} mergeStyle>
      {String(text || '')}
    </Markdown>
  );
}
