import { BookOpen, Smartphone } from 'lucide-react-native';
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
} from '../../theme/tokens';
import { calculateProgressPercent } from '../../utils/formatters';
import { formatFileSizeMb } from '../../utils/markdownLinks';

export interface BookSummaryCardProps {
  /** Título atual do livro/workspace. */
  title: string;
  /** Autor opcional exibido abaixo do título. */
  author?: string | null;
  /** Sigla tipográfica exibida na capa (`64×90`). */
  coverCode: string;
  /** Cor hexadecimal da encadernação do livro. */
  coverColor: string;
  /** Tamanho em bytes da cópia local do PDF no aparelho. */
  fileSizeBytes: number;
  /** Última página salva pelo leitor (>= 1). */
  lastPage: number;
  /** Total de páginas identificado no PDF (`0` antes da primeira abertura). */
  totalPages: number;
  /** Ação principal para retomar a leitura na última página salva. */
  onContinueReading: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Card hero da tela Workspace do Livro (Tela 03), exibindo capa tipográfica,
 * informação de cópia offline no aparelho, barra de progresso e CTA de retomada.
 */
export function BookSummaryCard({
  title,
  author,
  coverCode,
  coverColor,
  fileSizeBytes,
  lastPage,
  totalPages,
  onContinueReading,
  style,
}: BookSummaryCardProps) {
  const safeTotalPages =
    Number.isFinite(totalPages) && totalPages > 0 ? Math.trunc(totalPages) : 0;
  const rawLastPage =
    Number.isFinite(lastPage) && lastPage >= 1 ? Math.trunc(lastPage) : 1;
  const displayPage =
    safeTotalPages > 0 ? Math.min(rawLastPage, safeTotalPages) : rawLastPage;

  const progressPercent = calculateProgressPercent(displayPage, safeTotalPages);
  const normalizedCode = (coverCode || 'PDF').trim().slice(0, 4).toUpperCase();
  const normalizedCoverColor = coverColor?.trim() || colors.accentPrimary;

  const pageStatusLabel =
    safeTotalPages > 0
      ? `Página ${displayPage} de ${safeTotalPages}`
      : `Página ${displayPage} · Total após abrir`;

  const storageLabel = `Salvo no aparelho (${formatFileSizeMb(fileSizeBytes)})`;

  return (
    <View style={[styles.card, style]}>
      <View style={styles.headerRow}>
        <View
          style={[styles.cover, { backgroundColor: normalizedCoverColor }]}
          accessible
          accessibilityLabel={`Capa do livro ${title}`}
        >
          <View style={styles.coverSpine} />
          <View style={styles.coverSpineHighlight} />

          <View style={styles.coverBody}>
            <Text
              style={styles.coverCode}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {normalizedCode}
            </Text>

            <View style={styles.pdfTag}>
              <Text style={styles.pdfTagText}>PDF</Text>
            </View>
          </View>
        </View>

        <View style={styles.bookInfo}>
          <Text style={styles.title} numberOfLines={3}>
            {title}
          </Text>

          {author?.trim() ? (
            <Text style={styles.author} numberOfLines={2}>
              {author.trim()}
            </Text>
          ) : null}

          <View style={styles.storageRow}>
            <Smartphone
              size={13}
              color={colors.accentPrimary}
              strokeWidth={2}
            />
            <Text style={styles.storageText} numberOfLines={1}>
              {storageLabel}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.progressSection}>
        <View style={styles.progressLabelsRow}>
          <Text style={styles.pageStatus} numberOfLines={1}>
            {pageStatusLabel}
          </Text>
          <Text style={styles.percentLabel}>{progressPercent}% lido</Text>
        </View>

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

      <Pressable
        onPress={onContinueReading}
        accessibilityRole="button"
        accessibilityLabel={`Continuar leitura na página ${displayPage}`}
        style={({ pressed }) => [
          styles.ctaButton,
          pressed ? styles.ctaButtonPressed : null,
        ]}
      >
        <BookOpen size={18} color={colors.accentOnPrimary} strokeWidth={2} />
        <Text style={styles.ctaLabel} numberOfLines={1}>
          Continuar leitura na página {displayPage}
        </Text>
      </Pressable>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.lg,
  },
  cover: {
    width: 64,
    height: 90,
    borderRadius: radius.sm,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(22, 27, 24, 0.1)',
  },
  coverSpine: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 5,
    backgroundColor: 'rgba(22, 27, 24, 0.18)',
  },
  coverSpineHighlight: {
    position: 'absolute',
    left: 5,
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  coverBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 6,
    paddingHorizontal: space.xs,
    gap: space.xs + 2,
  },
  coverCode: {
    fontFamily: fontFamilies.newsreaderSemiBold,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: colors.accentOnPrimary,
    textAlign: 'center',
  },
  pdfTag: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  pdfTagText: {
    fontFamily: fontFamilies.jakartaSemiBold,
    fontSize: 9,
    lineHeight: 12,
    letterSpacing: 0.6,
    color: 'rgba(255, 255, 255, 0.94)',
    includeFontPadding: false,
  },
  bookInfo: {
    flex: 1,
    gap: space.xs,
    paddingTop: 2,
  },
  title: {
    ...typography.headingLg,
    color: colors.textPrimary,
  },
  author: {
    ...typography.bodyMd,
    color: colors.textSecondary,
  },
  storageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 1,
    marginTop: 2,
  },
  storageText: {
    ...typography.bodySm,
    color: colors.textSecondary,
    flexShrink: 1,
  },
  progressSection: {
    gap: space.sm,
  },
  progressLabelsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  pageStatus: {
    ...typography.bodySm,
    color: colors.textSecondary,
    flexShrink: 1,
  },
  percentLabel: {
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
  ctaButton: {
    width: '100%',
    minHeight: 46,
    borderRadius: radius.md,
    backgroundColor: colors.accentPrimary,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  ctaButtonPressed: {
    opacity: 0.9,
  },
  ctaLabel: {
    ...typography.labelMd,
    color: colors.accentOnPrimary,
    includeFontPadding: false,
    flexShrink: 1,
  },
});
