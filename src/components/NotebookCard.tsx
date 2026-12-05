import { MoreHorizontal, NotebookText } from 'lucide-react-native';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {
  colors,
  radius,
  shadowCard,
  space,
  typography,
} from '../theme/tokens';

export interface NotebookCardProps {
  /** Nome do caderno (ex.: "Geral", "Capítulos 1–4"). */
  name: string;
  /** Metadado exibido abaixo do nome (ex.: "6 notas · Atualizado hoje"). */
  meta: string;
  /** Destaca suavemente o caderno inicial padrão quando aplicável. */
  isDefault?: boolean;
  /** Callback ao abrir a lista de notas deste caderno. */
  onPress?: () => void;
  /** Callback do botão `⋯` para renomear ou excluir o caderno. */
  onMenuPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Card de caderno usado dentro do workspace do livro e do painel rápido do leitor.
 */
export function NotebookCard({
  name,
  meta,
  isDefault = false,
  onPress,
  onMenuPress,
  style,
}: NotebookCardProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${name}, ${meta}`}
      style={({ pressed }) => [
        styles.card,
        pressed && onPress ? styles.cardPressed : null,
        style,
      ]}
    >
      <View
        style={[
          styles.iconBox,
          isDefault ? styles.iconBoxDefault : null,
        ]}
      >
        <NotebookText
          size={19}
          color={isDefault ? colors.accentPrimary : colors.textPrimary}
          strokeWidth={1.9}
        />
      </View>

      <View style={styles.textColumn}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {meta}
        </Text>
      </View>

      {onMenuPress ? (
        <Pressable
          onPress={(event) => {
            event.stopPropagation?.();
            onMenuPress();
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Opções do caderno ${name}`}
          style={({ pressed }) => [
            styles.menuButton,
            pressed ? styles.menuButtonPressed : null,
          ]}
        >
          <MoreHorizontal size={20} color={colors.textSecondary} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    backgroundColor: colors.bgSurface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    ...shadowCard,
  },
  cardPressed: {
    opacity: 0.9,
    backgroundColor: '#FAFBF9',
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSubtle,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxDefault: {
    backgroundColor: colors.accentTint,
    borderColor: colors.accentBorder,
  },
  textColumn: {
    flex: 1,
    gap: 2,
  },
  name: {
    ...typography.headingSm,
    color: colors.textPrimary,
  },
  meta: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  menuButton: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuButtonPressed: {
    backgroundColor: colors.bgSubtle,
  },
});
