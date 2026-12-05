import { MoreHorizontal } from 'lucide-react-native';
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
import { PageChip } from './PageChip';

export interface NoteCardProps {
  /** Título extraído ou definido para a nota. */
  title: string;
  /** Prévia em texto limpo (exibida em até 2 linhas). */
  preview?: string;
  /** Números de página do PDF vinculados à nota, renderizados como chips clicáveis. */
  pages?: number[];
  /** Data ou estado temporal formatado (ex.: "Atualizada hoje"). */
  date?: string;
  /** Callback ao abrir a nota no editor/visualizador. */
  onPress?: () => void;
  /** Callback ao tocar diretamente em um chip `Pág. X` para ir ao leitor. */
  onPagePress?: (page: number) => void;
  /** Callback opcional para ações rápidas da nota (`⋯`). */
  onMenuPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Card de nota de estudo exibindo título, prévia de 2 linhas,
 * chips clicáveis `Pág. X` em quebra automática e data de atualização.
 */
export function NoteCard({
  title,
  preview,
  pages,
  date,
  onPress,
  onPagePress,
  onMenuPress,
  style,
}: NoteCardProps) {
  const hasPreview = Boolean(preview && preview.trim().length > 0);
  const hasPages = Boolean(pages && pages.length > 0);
  const hasDate = Boolean(date && date.trim().length > 0);

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[title, hasDate ? date : null].filter(Boolean).join(', ')}
      style={({ pressed }) => [
        styles.card,
        pressed && onPress ? styles.cardPressed : null,
        style,
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>

        {onMenuPress ? (
          <Pressable
            onPress={(event) => {
              event.stopPropagation?.();
              onMenuPress();
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Opções da nota ${title}`}
            style={({ pressed }) => [
              styles.menuButton,
              pressed ? styles.menuButtonPressed : null,
            ]}
          >
            <MoreHorizontal size={18} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {hasPreview ? (
        <Text style={styles.preview} numberOfLines={2}>
          {preview!.trim()}
        </Text>
      ) : null}

      {hasPages ? (
        <View style={styles.chipsWrap}>
          {pages!.map((page, index) => (
            <PageChip
              key={`${page}-${index}`}
              page={page}
              compact
              onPress={onPagePress ? () => onPagePress(page) : undefined}
            />
          ))}
        </View>
      ) : null}

      {hasDate ? (
        <Text style={styles.date} numberOfLines={1}>
          {date!.trim()}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
    padding: space.lg,
    backgroundColor: colors.bgSurface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    ...shadowCard,
  },
  cardPressed: {
    opacity: 0.92,
    backgroundColor: '#FAFBF9',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  title: {
    ...typography.headingSm,
    color: colors.textPrimary,
    flex: 1,
  },
  menuButton: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -2,
    marginRight: -4,
  },
  menuButtonPressed: {
    backgroundColor: colors.bgSubtle,
  },
  preview: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.xs + 2,
    marginTop: 2,
  },
  date: {
    ...typography.bodySm,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
