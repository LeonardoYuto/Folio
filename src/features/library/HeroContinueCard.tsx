import { BookOpen, MoreHorizontal, NotebookText } from 'lucide-react-native';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import type { WorkspaceSummary } from '../../domain/types';
import {
  colors,
  fontFamilies,
  radius,
  shadowCard,
  space,
  typography,
} from '../../theme/tokens';
import { calculateProgressPercent } from '../../utils/formatters';

export interface HeroContinueCardProps {
  /** Workspace em destaque para retomar a leitura na tela inicial. */
  workspace: WorkspaceSummary;
  /** Abre o leitor diretamente na última página salva. */
  onResumeReading: () => void;
  /** Abre o workspace do livro com seus cadernos e detalhes. */
  onOpenWorkspace: () => void;
  /** Ação opcional de menu (`⋯`) para opções como excluir o workspace. */
  onMenuPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

function formatHeroProgressText(
  lastPage: number,
  totalPages: number,
  progressPercent: number,
): string {
  if (totalPages > 0) {
    return `Página ${lastPage} de ${totalPages} (${progressPercent}%)`;
  }
  if (lastPage > 1) {
    return `Página ${lastPage}`;
  }
  return 'Pronto para iniciar a leitura';
}

/**
 * Card hero da seção "Continuar lendo" (Tela 01), destacando capa tipográfica `62 × 86`,
 * progresso de leitura em verde encadernação e atalhos para ler ou abrir os cadernos.
 */
export function HeroContinueCard({
  workspace,
  onResumeReading,
  onOpenWorkspace,
  onMenuPress,
  style,
}: HeroContinueCardProps) {
  const progressPercent = calculateProgressPercent(
    workspace.lastPage,
    workspace.totalPages,
  );
  const normalizedCode = (workspace.coverCode || 'PDF')
    .trim()
    .slice(0, 4)
    .toUpperCase();
  const notebookLabel =
    workspace.notebookCount === 1
      ? '1 caderno'
      : `${workspace.notebookCount} cadernos`;
  const progressLabel = formatHeroProgressText(
    workspace.lastPage,
    workspace.totalPages,
    progressPercent,
  );

  return (
    <View style={[styles.card, style]}>
      <View style={styles.topRow}>
        <Pressable
          onPress={onOpenWorkspace}
          accessibilityRole="button"
          accessibilityLabel={`Abrir workspace de ${workspace.title}`}
          style={({ pressed }) => [
            styles.bookSummaryPressable,
            pressed ? styles.bookSummaryPressed : null,
          ]}
        >
          <View style={[styles.cover, { backgroundColor: workspace.coverColor }]}>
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

          <View style={styles.infoColumn}>
            <View style={styles.titleRow}>
              <Text style={styles.title} numberOfLines={2}>
                {workspace.title}
              </Text>
            </View>

            {workspace.author?.trim() ? (
              <Text style={styles.author} numberOfLines={1}>
                {workspace.author.trim()}
              </Text>
            ) : null}

            <View style={styles.progressSection}>
              <Text style={styles.progressLabel} numberOfLines={1}>
                {progressLabel}
              </Text>

              <View
                style={styles.progressTrack}
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: 100, now: progressPercent }}
              >
                <View
                  style={[styles.progressFill, { width: `${progressPercent}%` }]}
                />
              </View>
            </View>
          </View>
        </Pressable>

        {onMenuPress ? (
          <Pressable
            onPress={onMenuPress}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Opções do livro ${workspace.title}`}
            style={({ pressed }) => [
              styles.menuButton,
              pressed ? styles.menuButtonPressed : null,
            ]}
          >
            <MoreHorizontal size={18} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          onPress={onResumeReading}
          accessibilityRole="button"
          accessibilityLabel={`Retomar leitura de ${workspace.title}`}
          style={({ pressed }) => [
            styles.primaryButton,
            pressed ? styles.primaryButtonPressed : null,
          ]}
        >
          <BookOpen
            size={16}
            color={colors.accentOnPrimary}
            strokeWidth={2.1}
          />
          <Text style={styles.primaryButtonLabel} numberOfLines={1}>
            Retomar leitura
          </Text>
        </Pressable>

        <Pressable
          onPress={onOpenWorkspace}
          accessibilityRole="button"
          accessibilityLabel={`Ver ${notebookLabel} de ${workspace.title}`}
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed ? styles.secondaryButtonPressed : null,
          ]}
        >
          <NotebookText
            size={15}
            color={colors.accentPrimary}
            strokeWidth={2}
          />
          <Text style={styles.secondaryButtonLabel} numberOfLines={1}>
            {notebookLabel}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: space.lg,
    gap: space.lg,
    ...shadowCard,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.xs,
  },
  bookSummaryPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: space.md + 2,
    borderRadius: radius.sm,
  },
  bookSummaryPressed: {
    opacity: 0.86,
  },
  cover: {
    width: 62,
    height: 86,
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
    width: 5,
    backgroundColor: 'rgba(22, 27, 24, 0.16)',
  },
  coverCode: {
    fontFamily: fontFamilies.newsreaderSemiBold,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.5,
    color: colors.accentOnPrimary,
    textAlign: 'center',
    paddingLeft: 3,
  },
  infoColumn: {
    flex: 1,
    justifyContent: 'space-between',
    gap: space.xs,
    paddingVertical: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space.xs,
  },
  title: {
    ...typography.headingSm,
    color: colors.textPrimary,
    flex: 1,
  },
  author: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  progressSection: {
    gap: space.xs + 2,
    marginTop: space.xs,
  },
  progressLabel: {
    ...typography.labelSm,
    color: colors.accentPrimary,
  },
  progressTrack: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSubtle,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.accentPrimary,
  },
  menuButton: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -2,
    marginRight: -4,
  },
  menuButtonPressed: {
    backgroundColor: colors.bgSubtle,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  primaryButton: {
    flex: 1,
    minHeight: 42,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.accentPrimary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  primaryButtonPressed: {
    opacity: 0.88,
  },
  primaryButtonLabel: {
    ...typography.labelMd,
    color: colors.accentOnPrimary,
    flexShrink: 1,
  },
  secondaryButton: {
    minHeight: 42,
    paddingHorizontal: space.md + 2,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs + 2,
  },
  secondaryButtonPressed: {
    opacity: 0.84,
  },
  secondaryButtonLabel: {
    ...typography.labelMd,
    color: colors.accentPrimary,
    flexShrink: 1,
  },
});
