/**
 * Frosted select bottom sheet — BlurView on sheet panel only.
 */
import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { ChevronDown, Check } from 'lucide-react-native';
import { spacing, typography, borderRadius } from '../../theme';
import { useTheme } from '../../theme/ThemeContext';
import { useResponsive } from '../../hooks/useResponsive';

export type SelectOption = { label: string; value: string; description?: string };

export interface SelectSheetProps {
  value?: string;
  options: SelectOption[];
  placeholder?: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  searchable?: boolean;
}

export default function SelectSheet({
  value,
  options,
  placeholder = 'Select...',
  onValueChange,
  disabled = false,
  searchable,
}: SelectSheetProps) {
  const { colors, glass, isDark } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const insets = useSafeAreaInsets();
  const { modalMaxHeight, getButtonHeight, getFontSize } = useResponsive();
  const sheetMaxH = modalMaxHeight(0.75);
  const showSearch = searchable ?? options.length >= 8;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) =>
      `${o.label} ${o.description || ''}`.toLowerCase().includes(q),
    );
  }, [options, query]);

  const selected = options.find((o) => o.value === value);

  return (
    <>
      <TouchableOpacity
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[
          styles.trigger,
          {
            backgroundColor: disabled ? glass.glassFlatSecondary : glass.inputFill,
            borderColor: glass.glassBorder,
            minHeight: getButtonHeight('md'),
            opacity: disabled ? 0.5 : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={selected?.label || placeholder}
      >
        <Text
          style={{
            flex: 1,
            color: selected ? glass.glassTextPrimary : colors.text.muted,
            fontSize: getFontSize(typography.fontSize.base),
          }}
          numberOfLines={1}
        >
          {selected?.label || placeholder}
        </Text>
        <ChevronDown size={18} color={glass.glassTextSecondary} />
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable
          style={[styles.backdrop, { backgroundColor: glass.glassOverlay }]}
          onPress={() => setOpen(false)}
        >
          <Pressable
            style={[
              styles.sheet,
              {
                maxHeight: sheetMaxH,
                paddingBottom: Math.max(insets.bottom, spacing[4]),
                borderColor: glass.glassBorder,
                ...glass.glassShadow,
              },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            {Platform.OS !== 'web' ? (
              <BlurView
                intensity={glass.glassBlur}
                tint={isDark ? 'dark' : 'light'}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: glass.glassBackgroundElevated },
              ]}
            />
            <View style={styles.sheetInner}>
              <View style={[styles.handle, { backgroundColor: glass.glassBorder }]} />
              {showSearch ? (
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search..."
                  placeholderTextColor={colors.text.muted}
                  style={[
                    styles.search,
                    {
                      borderColor: glass.glassBorder,
                      backgroundColor: glass.inputFill,
                      color: glass.glassTextPrimary,
                    },
                  ]}
                />
              ) : null}
              <ScrollView keyboardShouldPersistTaps="handled">
                {filtered.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[styles.option, { borderBottomColor: glass.glassBorder }]}
                      onPress={() => {
                        onValueChange(opt.value);
                        setOpen(false);
                        setQuery('');
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: glass.glassTextPrimary, fontWeight: '500' }}>
                          {opt.label}
                        </Text>
                        {opt.description ? (
                          <Text style={{ color: glass.glassTextSecondary, fontSize: 12 }}>
                            {opt.description}
                          </Text>
                        ) : null}
                      </View>
                      {isSelected ? (
                        <Check size={18} color={colors.brass} />
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing[3],
    gap: spacing[2],
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: borderRadius['2xl'],
    borderTopRightRadius: borderRadius['2xl'],
    borderWidth: 1,
    overflow: 'hidden',
  },
  sheetInner: {
    position: 'relative',
    zIndex: 1,
    paddingTop: spacing[2],
    paddingHorizontal: spacing[4],
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: spacing[3],
  },
  search: {
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    marginBottom: spacing[3],
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing[3],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
