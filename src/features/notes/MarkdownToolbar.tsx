import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { FormatKey } from '../../components';
import { colors, space } from '../../theme/tokens';
import type { MarkdownAction } from './markdownFormat';

interface ToolbarKeyDefinition {
  action: Exclude<MarkdownAction, 'pageLink'>;
  label: string;
  accessibilityLabel: string;
}

const TOOLBAR_KEYS: readonly ToolbarKeyDefinition[] = [
  { action: 'h1', label: 'H1', accessibilityLabel: 'Título grande H1' },
  { action: 'h2', label: 'H2', accessibilityLabel: 'Subtítulo H2' },
  { action: 'h3', label: 'H3', accessibilityLabel: 'Título menor H3' },
  { action: 'bold', label: 'B', accessibilityLabel: 'Negrito' },
  { action: 'italic', label: 'I', accessibilityLabel: 'Itálico' },
  { action: 'bullet', label: '•', accessibilityLabel: 'Lista com marcadores' },
  { action: 'numbered', label: '1.', accessibilityLabel: 'Lista numerada' },
  { action: 'checklist', label: '[ ]', accessibilityLabel: 'Lista de verificação' },
  { action: 'quote', label: '>', accessibilityLabel: 'Bloco de citação' },
  { action: 'code', label: '</>', accessibilityLabel: 'Código' },
];

export interface MarkdownToolbarProps {
  /** Callback acionado ao tocar em qualquer tecla de formatação. */
  onAction: (action: MarkdownAction) => void;
  /** Página ativa do contexto para exibição no atalho fixo "+ Pág. X". */
  pageNumber?: number;
  /** Callback opcional ao tocar no botão "+ Pág." (por padrão chama `onAction('pageLink')`). */
  onPagePress?: () => void;
  /** Callback opcional ao segurar o botão "+ Pág. X" para escolher outro número de página. */
  onPageLongPress?: () => void;
  /** Desabilita temporariamente todas as teclas. */
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Barra de formatação Markdown posicionada acima do teclado no editor (Tela 09),
 * com teclas roláveis à esquerda e atalho fixo `+ Pág. X` à direita.
 */
export function MarkdownToolbar({
  onAction,
  pageNumber,
  onPagePress,
  onPageLongPress,
  disabled = false,
  style,
}: MarkdownToolbarProps) {
  const hasValidPage =
    pageNumber !== undefined && Number.isInteger(pageNumber) && pageNumber >= 1;
  const pageButtonLabel = hasValidPage ? `+ Pág. ${pageNumber}` : '+ Pág.';
  const pageAccessibilityLabel = hasValidPage
    ? `Inserir atalho para a página ${pageNumber}`
    : 'Escolher página para inserir atalho';

  const handlePagePress = () => {
    if (disabled) {
      return;
    }
    if (onPagePress) {
      onPagePress();
      return;
    }
    onAction('pageLink');
  };

  return (
    <View style={[styles.container, style]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        style={styles.keysScroll}
        contentContainerStyle={styles.keysContent}
      >
        {TOOLBAR_KEYS.map((item) => (
          <FormatKey
            key={item.action}
            label={item.label}
            accessibilityLabel={item.accessibilityLabel}
            disabled={disabled}
            onPress={() => onAction(item.action)}
          />
        ))}
      </ScrollView>

      <View style={styles.divider} />

      {onPageLongPress ? (
        <Pressable
          onPress={handlePagePress}
          onLongPress={onPageLongPress}
          delayLongPress={320}
          disabled={disabled}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={pageAccessibilityLabel}
          accessibilityHint="Segure para escolher outro número de página"
          style={({ pressed }) => [
            styles.longPressWrapper,
            pressed && !disabled ? styles.longPressPressed : null,
          ]}
        >
          <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
            <FormatKey
              label={pageButtonLabel}
              variant="accent"
              disabled={disabled}
              onPress={() => {}}
            />
          </View>
        </Pressable>
      ) : (
        <FormatKey
          label={pageButtonLabel}
          variant="accent"
          disabled={disabled}
          accessibilityLabel={pageAccessibilityLabel}
          onPress={handlePagePress}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    backgroundColor: colors.bgSurface,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  keysScroll: {
    flex: 1,
  },
  keysContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    paddingRight: space.xs,
  },
  divider: {
    width: 1,
    height: 22,
    backgroundColor: colors.borderSubtle,
  },
  longPressWrapper: {
    borderRadius: 8,
  },
  longPressPressed: {
    opacity: 0.88,
  },
});
