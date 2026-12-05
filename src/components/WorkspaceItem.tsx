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
  fontFamilies,
  radius,
  shadowCard,
  space,
  typography,
} from '../theme/tokens';

export interface WorkspaceItemProps {
  /** Título principal do livro ou workspace. */
  title: string;
  /** Autor opcional exibido discretamente abaixo do título. */
  author?: string | null;
  /** Linha de metadados legível (ex.: "Pág. 142 de 410 · 3 cadernos"). */
  meta?: string;
  /** Sigla tipográfica exibida na lombada/capa (até 4 letras). */
  coverCode: string;
  /** Cor hexadecimal de encadernação da capa. */
  coverColor: string;
  /** Percentual de leitura entre 0 e 100. */
  progressPercent: number;
  /** Callback ao abrir o workspace do livro. */
  onPress?: () => void;
  /** Callback opcional para abrir ações rápidas do item. */
  onMenuPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Card de livro na biblioteca e nos resumos de workspace,
 * combinando capa tipográfica `48 × 66`, metadados e barra de progresso.
 */
export function WorkspaceItem({
  title,
  author,
  meta,
  coverCode,
  coverColor,
  progressPercent,
  onPress,
  onMenuPress,
  style,
}: WorkspaceItemProps) {
  const safePercent = Number.isFinite(progressPercent)
    ? Math.max(0, Math.min(100, Math.round(progressPercent)))
    : 0;
  const hasProgress = safePercent > 0;
  const normalizedCode = (coverCode || 'PDF').trim().slice(0, 4).toUpperCase();

  const accessibilitySummary = [
    title,
    author?.trim() ? author.trim() : null,
    meta?.trim() ? meta.trim() : null,
    `${safePercent}% lido`,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilitySummary}
      style={({ pressed }) => [
        styles.card,
        pressed && onPress ? styles.cardPressed : null,
        style,
      ]}
    >
      <View style={[styles.cover, { backgroundColor: coverColor }]}>
        <View style={styles.coverSpine} />
        <Text
          style={styles.coverCode}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        >
          {normalizedCode}
        </Text>
      </View>

      <View style={styles.content}>
        <View style={styles.headerRow}>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>

          <View style={styles.headerActions}>
            <View
              style={[
                styles.percentBadge,
                hasProgress ? styles.percentBadgeActive : null,
              ]}
            >
              <Text
                style={[
                  styles.percentText,
                  hasProgress ? styles.percentTextActive : null,
                ]}
              >
                {safePercent}%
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
                accessibilityLabel={`Opções do livro ${title}`}
                style={({ pressed }) => [
                  styles.menuButton,
                  pressed ? styles.menuButtonPressed : null,
                ]}
              >
                <MoreHorizontal size={18} color={colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>
        </View>

        {author?.trim() ? (
          <Text style={styles.author} numberOfLines={1}>
            {author.trim()}
          </Text>
        ) : null}

        {meta?.trim() ? (
          <Text style={styles.meta} numberOfLines={1}>
            {meta.trim()}
          </Text>
        ) : null}

        <View
          style={styles.progressTrack}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: safePercent }}
        >
          <View
            style={[
              styles.progressFill,
              { width: `${safePercent}%` },
            ]}
          />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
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
  cover: {
    width: 48,
    height: 66,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xs,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(22, 27, 24, 0.08)',
  },
  coverSpine: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: 'rgba(22, 27, 24, 0.16)',
  },
  coverCode: {
    fontFamily: fontFamilies.newsreaderSemiBold,
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: colors.accentOnPrimary,
    textAlign: 'center',
    paddingLeft: 2,
  },
  content: {
    flex: 1,
    gap: space.xs,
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
  },
  percentBadge: {
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSubtle,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  percentBadgeActive: {
    backgroundColor: colors.accentTint,
    borderColor: colors.accentBorder,
  },
  percentText: {
    ...typography.labelSm,
    color: colors.textSecondary,
    includeFontPadding: false,
  },
  percentTextActive: {
    color: colors.accentPrimary,
  },
  menuButton: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuButtonPressed: {
    backgroundColor: colors.bgSubtle,
  },
  author: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  meta: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  progressTrack: {
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSubtle,
    overflow: 'hidden',
    marginTop: 2,
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.accentPrimary,
  },
});
