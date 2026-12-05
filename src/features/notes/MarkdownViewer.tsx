import { Check } from 'lucide-react-native';
import React, { Fragment, useMemo } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { PageChip } from '../../components';
import { colors, fontFamilies, radius, space, typography } from '../../theme/tokens';
import { extractUniquePageNumbers } from '../../utils/markdownLinks';
import {
  parseInlineSpans,
  parseMarkdownBlocks,
  type MarkdownBlock,
  type MarkdownInlineSpan,
} from './markdownFormat';

export interface MarkdownViewerProps {
  /** Conteúdo Markdown bruto da nota. */
  markdown: string;
  /** Callback acionado ao tocar em qualquer chip `Pág. X` inline ou no resumo inferior. */
  onPagePress: (page: number) => void;
  /** Callback acionado ao marcar/desmarcar um item de checklist pelo seu índice de linha. */
  onToggleChecklist?: (lineIndex: number) => void;
  /** Exibe bloco discreto resumindo as páginas citadas na nota (padrão: true). */
  showReferencedPagesSummary?: boolean;
  /** Mensagem exibida quando a nota ainda não possui conteúdo. */
  emptyText?: string;
  style?: StyleProp<ViewStyle>;
}

interface InlineRenderOptions {
  isHeading?: boolean;
  strikethrough?: boolean;
  onPagePress: (page: number) => void;
}

function getInlineSpanTextStyle(
  spanType: 'text' | 'bold' | 'italic' | 'code',
  isHeading: boolean,
  strikethrough: boolean,
): TextStyle[] {
  const resolved: TextStyle[] = [];

  if (spanType === 'bold') {
    resolved.push({
      fontFamily: isHeading ? fontFamilies.newsreaderBold : fontFamilies.jakartaBold,
    });
  } else if (spanType === 'italic') {
    resolved.push({
      fontFamily: isHeading ? fontFamilies.newsreaderItalic : fontFamilies.jakartaItalic,
    });
  } else if (spanType === 'code') {
    resolved.push(styles.inlineCodeText);
  }

  if (strikethrough) {
    resolved.push(styles.strikethroughText);
  }

  return resolved;
}

function renderInlineSpans(
  spans: MarkdownInlineSpan[],
  baseTextStyle: TextStyle,
  options: InlineRenderOptions,
): React.ReactNode {
  const { isHeading = false, strikethrough = false, onPagePress } = options;

  if (spans.length === 0) {
    return null;
  }

  const hasPageLink = spans.some((span) => span.type === 'pageLink');
  if (!hasPageLink) {
    return (
      <Text
        selectable
        style={[baseTextStyle, strikethrough ? styles.strikethroughText : null]}
      >
        {spans.map((span, index) => {
          if (span.type === 'pageLink') {
            return null;
          }
          return (
            <Text
              key={`span-${index}`}
              style={getInlineSpanTextStyle(span.type, isHeading, strikethrough)}
            >
              {span.text}
            </Text>
          );
        })}
      </Text>
    );
  }

  // Quando há links `pdf://page/<N>`, tokenizamos os trechos de texto para que o `PageChip`
  // nativo flua na linha com área de toque confiável no Android.
  const nodes: React.ReactNode[] = [];

  spans.forEach((span, spanIndex) => {
    if (span.type === 'pageLink') {
      const nextSpan = spans[spanIndex + 1];
      const nextText =
        nextSpan && nextSpan.type !== 'pageLink' ? nextSpan.text : '';
      const startsWithPunctuation = /^[.,;:!?)\]}]/.test(nextText);

      nodes.push(
        <PageChip
          key={`chip-${spanIndex}-${span.page}`}
          page={span.page}
          label={span.label}
          compact
          accessibilityLabel={`Ir para a página ${span.page}`}
          onPress={() => onPagePress(span.page)}
          style={[
            styles.inlineChip,
            startsWithPunctuation ? styles.inlineChipBeforePunctuation : null,
          ]}
        />,
      );
      return;
    }

    if (span.type === 'code') {
      nodes.push(
        <View key={`code-${spanIndex}`} style={styles.inlineCodeBadge}>
          <Text
            style={[
              styles.inlineCodeText,
              strikethrough ? styles.strikethroughText : null,
            ]}
          >
            {span.text}
          </Text>
        </View>,
      );
      return;
    }

    const previousWasPageLink =
      spanIndex > 0 && spans[spanIndex - 1]?.type === 'pageLink';
    const rawText = previousWasPageLink
      ? span.text.replace(/^\s+/, '')
      : span.text;

    if (!rawText) {
      return;
    }

    const tokens = rawText.match(/\S+\s*|\s+/g) ?? [rawText];
    const spanTextStyles = getInlineSpanTextStyle(span.type, isHeading, strikethrough);

    tokens.forEach((token, tokenIndex) => {
      nodes.push(
        <Text
          key={`tok-${spanIndex}-${tokenIndex}`}
          style={[baseTextStyle, styles.flowWord, ...spanTextStyles]}
        >
          {token}
        </Text>,
      );
    });
  });

  return <View style={styles.inlineFlow}>{nodes}</View>;
}

function getHeadingStyle(level: 1 | 2 | 3): TextStyle {
  if (level === 1) {
    return styles.heading1;
  }
  if (level === 2) {
    return styles.heading2;
  }
  return styles.heading3;
}

/**
 * Visualizador editorial de notas Markdown (Tela 10), com títulos em Newsreader,
 * corpo em Plus Jakarta Sans, checklists interativas, blocos de citação e código,
 * e todos os links `pdf://page/<N>` convertidos em `PageChip`s clicáveis.
 */
export function MarkdownViewer({
  markdown,
  onPagePress,
  onToggleChecklist,
  showReferencedPagesSummary = true,
  emptyText = 'Esta nota ainda não tem conteúdo. Toque em Editar para começar a escrever.',
  style,
}: MarkdownViewerProps) {
  const blocks = useMemo(() => parseMarkdownBlocks(markdown), [markdown]);
  const referencedPages = useMemo(
    () => (showReferencedPagesSummary ? extractUniquePageNumbers(markdown) : []),
    [markdown, showReferencedPagesSummary],
  );

  if (blocks.length === 0) {
    return (
      <View style={[styles.emptyCard, style]}>
        <Text style={styles.emptyText}>{emptyText}</Text>
      </View>
    );
  }

  const renderBlock = (block: MarkdownBlock, index: number) => {
    switch (block.type) {
      case 'heading': {
        const headingStyle = getHeadingStyle(block.level);
        return (
          <View
            key={`h-${block.lineIndex}-${index}`}
            style={[
              styles.headingWrapper,
              index > 0 ? styles.headingTopSpacing : null,
            ]}
          >
            {renderInlineSpans(block.spans, headingStyle, {
              isHeading: true,
              onPagePress,
            })}
          </View>
        );
      }

      case 'paragraph':
        return (
          <View key={`p-${block.lineIndex}-${index}`} style={styles.blockSpacing}>
            {renderInlineSpans(block.spans, styles.paragraphText, { onPagePress })}
          </View>
        );

      case 'bulletList':
        return (
          <View key={`ul-${index}`} style={[styles.listGroup, styles.blockSpacing]}>
            {block.items.map((item) => (
              <View key={`li-${item.lineIndex}`} style={styles.listRow}>
                <Text style={styles.bulletMarker}>•</Text>
                <View style={styles.listContent}>
                  {renderInlineSpans(item.spans, styles.paragraphText, {
                    onPagePress,
                  })}
                </View>
              </View>
            ))}
          </View>
        );

      case 'numberedList':
        return (
          <View key={`ol-${index}`} style={[styles.listGroup, styles.blockSpacing]}>
            {block.items.map((item) => (
              <View key={`oli-${item.lineIndex}`} style={styles.listRow}>
                <Text style={styles.numberMarker}>{item.number}.</Text>
                <View style={styles.listContent}>
                  {renderInlineSpans(item.spans, styles.paragraphText, {
                    onPagePress,
                  })}
                </View>
              </View>
            ))}
          </View>
        );

      case 'checklistItem': {
        const interactive = Boolean(onToggleChecklist);
        return (
          <Pressable
            key={`chk-${block.lineIndex}`}
            onPress={() => onToggleChecklist?.(block.lineIndex)}
            disabled={!interactive}
            hitSlop={4}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: block.checked, disabled: !interactive }}
            accessibilityLabel={
              block.text || `Item de verificação na linha ${block.lineIndex + 1}`
            }
            style={({ pressed }) => [
              styles.checklistRow,
              pressed && interactive ? styles.checklistRowPressed : null,
            ]}
          >
            <View
              style={[
                styles.checkboxBox,
                block.checked ? styles.checkboxBoxChecked : null,
              ]}
            >
              {block.checked ? (
                <Check
                  size={13}
                  color={colors.accentOnPrimary}
                  strokeWidth={2.6}
                />
              ) : null}
            </View>

            <View style={styles.listContent}>
              {block.spans.length > 0 ? (
                renderInlineSpans(block.spans, styles.paragraphText, {
                  strikethrough: block.checked,
                  onPagePress,
                })
              ) : (
                <Text style={styles.emptyChecklistLabel}>Item sem texto</Text>
              )}
            </View>
          </Pressable>
        );
      }

      case 'blockquote': {
        const quoteLines = block.text.split('\n');
        return (
          <View
            key={`q-${block.lineIndex}-${index}`}
            style={[styles.blockquote, styles.blockSpacing]}
          >
            {quoteLines.map((quoteLine, lineIdx) => {
              const trimmedLine = quoteLine.trim();
              if (!trimmedLine) {
                return <View key={`ql-${lineIdx}`} style={styles.quoteSpacer} />;
              }
              return (
                <Fragment key={`ql-${lineIdx}`}>
                  {renderInlineSpans(
                    parseInlineSpans(trimmedLine),
                    styles.blockquoteText,
                    { onPagePress },
                  )}
                </Fragment>
              );
            })}
          </View>
        );
      }

      case 'codeblock':
        return (
          <View
            key={`cb-${block.lineIndex}-${index}`}
            style={[styles.codeBlock, styles.blockSpacing]}
          >
            {block.language ? (
              <Text style={styles.codeLanguage}>{block.language}</Text>
            ) : null}
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <Text selectable style={styles.codeBlockText}>
                {block.code}
              </Text>
            </ScrollView>
          </View>
        );
    }
  };

  return (
    <View style={[styles.root, style]}>
      <View style={styles.blocksContainer}>
        {blocks.map((block, index) => renderBlock(block, index))}
      </View>

      {referencedPages.length > 0 ? (
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Páginas citadas nesta nota</Text>
          <View style={styles.summaryChips}>
            {referencedPages.map((page) => (
              <PageChip
                key={`summary-${page}`}
                page={page}
                onPress={() => onPagePress(page)}
              />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: space.xl,
  },
  blocksContainer: {
    gap: space.xs,
  },
  blockSpacing: {
    marginBottom: space.sm,
  },
  headingWrapper: {
    marginBottom: space.xs,
  },
  headingTopSpacing: {
    marginTop: space.sm,
  },
  heading1: {
    ...typography.headingLg,
    color: colors.textPrimary,
  },
  heading2: {
    fontFamily: fontFamilies.newsreaderSemiBold,
    fontSize: 18,
    lineHeight: 24,
    color: colors.textPrimary,
  },
  heading3: {
    fontFamily: fontFamilies.newsreaderSemiBold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.textPrimary,
  },
  paragraphText: {
    ...typography.bodyMd,
    lineHeight: 22,
    color: colors.textPrimary,
  },
  strikethroughText: {
    textDecorationLine: 'line-through',
    color: colors.textSecondary,
  },
  inlineFlow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  flowWord: {
    flexShrink: 1,
  },
  inlineChip: {
    marginRight: space.xs,
    marginVertical: 2,
  },
  inlineChipBeforePunctuation: {
    marginRight: 1,
  },
  inlineCodeBadge: {
    backgroundColor: colors.bgSubtle,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginHorizontal: 2,
  },
  inlineCodeText: {
    fontFamily: fontFamilies.monoRegular,
    fontSize: 12,
    lineHeight: 18,
    backgroundColor: colors.bgSubtle,
    color: colors.accentPrimary,
  },
  listGroup: {
    gap: space.xs + 2,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
    paddingLeft: space.xs,
  },
  bulletMarker: {
    ...typography.headingSm,
    lineHeight: 22,
    color: colors.accentPrimary,
    width: 14,
    textAlign: 'center',
  },
  numberMarker: {
    ...typography.labelMd,
    lineHeight: 22,
    color: colors.accentPrimary,
    minWidth: 20,
  },
  listContent: {
    flex: 1,
  },
  checklistRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    paddingVertical: space.xs + 1,
    paddingHorizontal: space.xs,
    borderRadius: radius.sm,
  },
  checklistRowPressed: {
    backgroundColor: colors.bgSubtle,
  },
  checkboxBox: {
    width: 20,
    height: 20,
    marginTop: 1,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.accentBorder,
    backgroundColor: colors.bgSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: colors.accentPrimary,
    borderColor: colors.accentPrimary,
  },
  emptyChecklistLabel: {
    ...typography.bodyMd,
    color: colors.textSecondary,
  },
  blockquote: {
    borderLeftWidth: 3,
    borderLeftColor: colors.accentPrimary,
    backgroundColor: 'rgba(227, 239, 234, 0.5)',
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
    borderTopRightRadius: radius.sm,
    borderBottomRightRadius: radius.sm,
    gap: space.xs,
  },
  blockquoteText: {
    ...typography.bodyMd,
    lineHeight: 22,
    color: colors.textPrimary,
  },
  quoteSpacer: {
    height: space.xs,
  },
  codeBlock: {
    backgroundColor: colors.bgSubtle,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: space.md,
    gap: space.xs + 2,
  },
  codeLanguage: {
    ...typography.labelSm,
    color: colors.textSecondary,
  },
  codeBlockText: {
    ...typography.codeMono,
    color: colors.textPrimary,
  },
  summaryCard: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: space.md,
    gap: space.sm,
  },
  summaryTitle: {
    ...typography.labelSm,
    color: colors.textSecondary,
  },
  summaryChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.xs + 2,
  },
  emptyCard: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: space.lg,
  },
  emptyText: {
    ...typography.bodyMd,
    color: colors.textSecondary,
  },
});
