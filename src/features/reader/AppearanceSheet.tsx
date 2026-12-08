import { Check, X } from 'lucide-react-native';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ReaderTheme, ReadingNavigationMode } from '../../domain/types';
import {
  colors,
  fontFamilies,
  radius,
  shadowCard,
  shadowSheet,
  space,
  typography,
} from '../../theme/tokens';

export interface AppearanceSheetProps {
  visible: boolean;
  theme: ReaderTheme;
  navigationMode: ReadingNavigationMode;
  onSelectTheme: (theme: ReaderTheme) => void;
  onSelectNavigationMode: (mode: ReadingNavigationMode) => void;
  onClose: () => void;
}

interface ThemeOption {
  id: ReaderTheme;
  label: string;
  previewBg: string;
  previewBorder: string;
  previewInk: string;
}

const THEME_OPTIONS: readonly ThemeOption[] = [
  {
    id: 'light',
    label: 'Claro',
    previewBg: colors.bgSurface,
    previewBorder: colors.borderSubtle,
    previewInk: colors.textPrimary,
  },
  {
    id: 'sepia',
    label: 'Sépia',
    previewBg: colors.readerSepiaBg,
    previewBorder: colors.readerSepiaChrome,
    previewInk: colors.readerSepiaInk,
  },
  {
    id: 'dark',
    label: 'Escuro',
    previewBg: colors.readerDarkBg,
    previewBorder: colors.readerDarkChrome,
    previewInk: colors.readerDarkInk,
  },
];

interface NavigationOption {
  id: ReadingNavigationMode;
  label: string;
}

const NAVIGATION_OPTIONS: readonly NavigationOption[] = [
  { id: 'vertical', label: 'Rolagem vertical' },
  { id: 'horizontal', label: 'Virar página (horizontal)' },
];

/**
 * Bottom sheet de aparência do leitor (Tela 07) com seleção de tema
 * (`Claro`, `Sépia`, `Escuro`) e modo de navegação (`Rolagem vertical` | `Virar página (horizontal)`).
 */
export function AppearanceSheet({
  visible,
  theme,
  navigationMode,
  onSelectTheme,
  onSelectNavigationMode,
  onClose,
}: AppearanceSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Fechar aparência da leitura"
        />

        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, space.xl) + space.sm },
          ]}
          accessibilityViewIsModal
        >
          <View style={styles.handleBar} />

          <View style={styles.header}>
            <Text style={styles.title}>Aparência da leitura</Text>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Fechar"
              style={({ pressed }) => [
                styles.closeButton,
                pressed ? styles.closeButtonPressed : null,
              ]}
            >
              <X size={18} color={colors.textSecondary} strokeWidth={2.2} />
            </Pressable>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Tema da página</Text>

            <View style={styles.themeRow} accessibilityRole="radiogroup">
              {THEME_OPTIONS.map((option) => {
                const isSelected = option.id === theme;

                return (
                  <Pressable
                    key={option.id}
                    onPress={() => onSelectTheme(option.id)}
                    accessibilityRole="radio"
                    accessibilityLabel={`Tema ${option.label}`}
                    accessibilityState={{ selected: isSelected }}
                    style={({ pressed }) => [
                      styles.themeCard,
                      {
                        backgroundColor: option.previewBg,
                        borderColor: isSelected
                          ? colors.accentPrimary
                          : option.previewBorder,
                        borderWidth: isSelected ? 2 : 1,
                      },
                      pressed ? styles.cardPressed : null,
                    ]}
                  >
                    {isSelected ? (
                      <View style={styles.checkBadge}>
                        <Check
                          size={11}
                          color={colors.accentOnPrimary}
                          strokeWidth={3}
                        />
                      </View>
                    ) : null}

                    <Text
                      style={[styles.themePreviewGlyph, { color: option.previewInk }]}
                    >
                      Aa
                    </Text>
                    <Text style={[styles.themeCardLabel, { color: option.previewInk }]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Modo de navegação</Text>

            <View style={styles.segmentedControl} accessibilityRole="radiogroup">
              {NAVIGATION_OPTIONS.map((option) => {
                const isSelected = option.id === navigationMode;

                return (
                  <Pressable
                    key={option.id}
                    onPress={() => onSelectNavigationMode(option.id)}
                    accessibilityRole="radio"
                    accessibilityLabel={option.label}
                    accessibilityState={{ selected: isSelected }}
                    style={({ pressed }) => [
                      styles.segmentItem,
                      isSelected ? styles.segmentItemActive : null,
                      pressed && !isSelected ? styles.cardPressed : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentLabel,
                        isSelected ? styles.segmentLabelActive : null,
                      ]}
                      numberOfLines={2}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(22, 27, 24, 0.45)',
  },
  sheet: {
    backgroundColor: colors.bgSurface,
    borderTopLeftRadius: radius.sheetTop,
    borderTopRightRadius: radius.sheetTop,
    paddingHorizontal: space.xl,
    paddingTop: space.sm + 2,
    gap: space.xl,
    ...shadowSheet,
  },
  handleBar: {
    width: 36,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.borderSubtle,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  title: {
    ...typography.headingMd,
    color: colors.textPrimary,
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonPressed: {
    opacity: 0.78,
  },
  section: {
    gap: space.sm + 2,
  },
  sectionLabel: {
    ...typography.labelMd,
    color: colors.textSecondary,
  },
  themeRow: {
    flexDirection: 'row',
    gap: space.md,
  },
  themeCard: {
    flex: 1,
    minHeight: 86,
    borderRadius: radius.md,
    paddingVertical: space.md,
    paddingHorizontal: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    position: 'relative',
  },
  checkBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 18,
    height: 18,
    borderRadius: radius.pill,
    backgroundColor: colors.accentPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themePreviewGlyph: {
    fontFamily: fontFamilies.newsreaderSemiBold,
    fontSize: 22,
    lineHeight: 28,
  },
  themeCardLabel: {
    ...typography.labelSm,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: colors.bgSubtle,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: space.xs,
    gap: space.xs,
  },
  segmentItem: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentItemActive: {
    backgroundColor: colors.bgSurface,
    ...shadowCard,
  },
  segmentLabel: {
    ...typography.labelSm,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  segmentLabelActive: {
    color: colors.accentPrimary,
  },
  cardPressed: {
    opacity: 0.85,
  },
});
