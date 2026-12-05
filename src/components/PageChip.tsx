import { Bookmark } from 'lucide-react-native';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, radius, space, typography } from '../theme/tokens';

export interface PageChipProps {
  /** Número da página referenciada no PDF (ex.: 42 -> "Pág. 42"). */
  page?: number;
  /** Rótulo personalizado caso não siga o padrão "Pág. X" (ex.: "Lendo Pág. 42"). */
  label?: string;
  /** Ação disparada ao tocar no chip para abrir ou saltar para a página. */
  onPress?: () => void;
  /** Variante levemente mais enxuta para listas densas de notas. */
  compact?: boolean;
  /** Desabilita a interação mantendo a leitura visual do selo. */
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Selo assinatura do Folio para referências de página (`Pág. X`),
 * com fundo verde-menta (`#E3EFEA`), borda sutil e ícone de marcador.
 */
export function PageChip({
  page,
  label,
  onPress,
  compact = false,
  disabled = false,
  accessibilityLabel,
  style,
}: PageChipProps) {
  const displayLabel = label ?? (page !== undefined ? `Pág. ${page}` : 'Pág.');
  const defaultA11yLabel =
    page !== undefined && !label
      ? `Ir para a página ${page}`
      : displayLabel;

  const content = (
    <>
      <Bookmark
        size={compact ? 11 : 12}
        color={colors.accentPrimary}
        strokeWidth={2.2}
      />
      <Text
        style={[styles.label, compact ? styles.labelCompact : null]}
        numberOfLines={1}
      >
        {displayLabel}
      </Text>
    </>
  );

  if (!onPress || disabled) {
    return (
      <View
        style={[
          styles.chip,
          compact ? styles.chipCompact : null,
          disabled ? styles.chipDisabled : null,
          style,
        ]}
        accessibilityRole="text"
        accessibilityLabel={accessibilityLabel ?? defaultA11yLabel}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      onPress={(event) => {
        event.stopPropagation?.();
        onPress();
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? defaultA11yLabel}
      style={({ pressed }) => [
        styles.chip,
        compact ? styles.chipCompact : null,
        pressed ? styles.chipPressed : null,
        style,
      ]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space.xs,
    paddingHorizontal: space.sm + 2,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  chipCompact: {
    paddingHorizontal: space.sm,
    paddingVertical: 3,
  },
  chipPressed: {
    opacity: 0.82,
    backgroundColor: '#D4E7DF',
  },
  chipDisabled: {
    opacity: 0.6,
  },
  label: {
    ...typography.labelSm,
    color: colors.accentPrimary,
    includeFontPadding: false,
  },
  labelCompact: {
    fontSize: 11,
    lineHeight: 15,
  },
});
