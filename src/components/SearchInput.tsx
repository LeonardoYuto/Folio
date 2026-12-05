import { Search, X } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, radius, space, typography } from '../theme/tokens';

export interface SearchInputProps {
  /** Texto atual da busca. */
  value: string;
  /** Callback disparado a cada alteração no campo. */
  onChangeText: (text: string) => void;
  /** Texto auxiliar exibido quando o campo está vazio. */
  placeholder?: string;
  /** Callback opcional executado após limpar o campo pelo botão `X`. */
  onClear?: () => void;
  autoFocus?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Campo de busca minimalista com ícone de lupa, destaque de foco
 * em verde encadernação e botão de limpeza rápida.
 */
export function SearchInput({
  value,
  onChangeText,
  placeholder = 'Buscar por título',
  onClear,
  autoFocus = false,
  accessibilityLabel,
  style,
}: SearchInputProps) {
  const [isFocused, setIsFocused] = useState(false);

  const handleClear = () => {
    onChangeText('');
    onClear?.();
  };

  return (
    <View
      style={[
        styles.container,
        isFocused ? styles.containerFocused : null,
        style,
      ]}
    >
      <Search
        size={18}
        color={isFocused ? colors.accentPrimary : colors.textSecondary}
        strokeWidth={2}
      />

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        autoFocus={autoFocus}
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="never"
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        accessibilityLabel={accessibilityLabel ?? placeholder}
        style={styles.input}
      />

      {value.length > 0 ? (
        <Pressable
          onPress={handleClear}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Limpar busca"
          style={({ pressed }) => [
            styles.clearButton,
            pressed ? styles.clearButtonPressed : null,
          ]}
        >
          <X size={14} color={colors.textSecondary} strokeWidth={2.2} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    height: 44,
    paddingHorizontal: space.md,
    backgroundColor: colors.bgSurface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  containerFocused: {
    borderColor: colors.accentPrimary,
  },
  input: {
    ...typography.bodyMd,
    color: colors.textPrimary,
    flex: 1,
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  clearButton: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearButtonPressed: {
    opacity: 0.75,
  },
});
