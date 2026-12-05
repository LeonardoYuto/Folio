import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, radius, space, typography } from '../theme/tokens';

export interface FormatKeyProps {
  /** Rótulo compacto exibido na tecla (ex.: "H1", "B", "I", "[ ]", ">"). */
  label: string;
  /** Callback ao tocar na tecla para inserir ou alternar formatação. */
  onPress: () => void;
  /** Indica estado ativo/selecionado da formatação. */
  active?: boolean;
  /** Desabilita interação temporariamente. */
  disabled?: boolean;
  /** Destaque visual para ação principal da barra (ex.: "+ Pág. X"). */
  variant?: 'default' | 'accent';
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Tecla compacta monoespaçada para a barra de formatação Markdown
 * posicionada acima do teclado no editor de notas.
 */
export function FormatKey({
  label,
  onPress,
  active = false,
  disabled = false,
  variant = 'default',
  accessibilityLabel,
  style,
}: FormatKeyProps) {
  const isAccent = variant === 'accent';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: active, disabled }}
      style={({ pressed }) => [
        styles.key,
        active ? styles.keyActive : null,
        isAccent ? styles.keyAccent : null,
        pressed && !disabled
          ? isAccent
            ? styles.keyAccentPressed
            : styles.keyPressed
          : null,
        disabled ? styles.keyDisabled : null,
        style,
      ]}
    >
      <Text
        style={[
          styles.label,
          active ? styles.labelActive : null,
          isAccent ? styles.labelAccent : null,
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  key: {
    minWidth: 36,
    height: 36,
    paddingHorizontal: space.sm + 2,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyActive: {
    backgroundColor: colors.accentTint,
    borderColor: colors.accentBorder,
  },
  keyAccent: {
    backgroundColor: colors.accentPrimary,
    borderColor: colors.accentPrimary,
  },
  keyPressed: {
    backgroundColor: colors.bgSubtle,
  },
  keyAccentPressed: {
    opacity: 0.88,
  },
  keyDisabled: {
    opacity: 0.5,
  },
  label: {
    ...typography.codeMono,
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  labelActive: {
    color: colors.accentPrimary,
  },
  labelAccent: {
    color: colors.accentOnPrimary,
  },
});
