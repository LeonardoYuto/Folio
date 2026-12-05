import type { ViewStyle } from 'react-native';
import type { ReaderTheme } from '../../domain/types';
import { colors } from '../../theme/tokens';
import { formatPageLink } from '../../utils/markdownLinks';

export interface ReaderThemePalette {
  backgroundColor: string;
  surfaceColor: string;
  inkColor: string;
  statusBarStyle: 'dark' | 'light';
  overlayStyle?: ViewStyle;
  pdfWrapperStyle?: ViewStyle;
}

/**
 * Garante que o número da página esteja dentro dos limites válidos (`>= 1` e `<= totalPages`
 * quando o total de páginas do PDF já for conhecido).
 */
export function clampReaderPage(page: number, totalPages: number): number {
  const safePage = Number.isFinite(page) ? Math.max(1, Math.trunc(page)) : 1;
  const safeTotal =
    Number.isFinite(totalPages) && totalPages > 0 ? Math.trunc(totalPages) : 0;

  if (safeTotal > 0) {
    return Math.min(safeTotal, safePage);
  }
  return safePage;
}

/**
 * Resolve a página inicial do leitor priorizando o parâmetro da rota (`?page=N`) quando `>= 1`
 * e usando a última página salva no workspace como fallback, aplicando clamp quando `totalPages > 0`.
 */
export function resolveInitialPage(
  routePage: number | undefined,
  savedLastPage: number,
  totalPages: number,
): number {
  const hasValidRoutePage =
    routePage !== undefined &&
    Number.isFinite(routePage) &&
    Math.trunc(routePage) >= 1;

  const candidatePage = hasValidRoutePage ? Math.trunc(routePage) : savedLastPage;
  return clampReaderPage(candidatePage, totalPages);
}

/**
 * Retorna os tokens visuais e estilos de camada do leitor para os modos Claro, Sépia e Escuro.
 * Usa `filter` e `mixBlendMode` do React Native 0.88.1 com fallback sutil via overlay.
 */
export function getReaderThemePalette(theme: ReaderTheme): ReaderThemePalette {
  switch (theme) {
    case 'sepia':
      return {
        backgroundColor: colors.readerSepiaBg,
        surfaceColor: colors.readerSepiaChrome,
        inkColor: colors.readerSepiaInk,
        statusBarStyle: 'dark',
        pdfWrapperStyle: {
          backgroundColor: colors.bgSurface,
          filter: [{ sepia: 0.28 }, { brightness: 0.96 }, { contrast: 0.96 }],
        },
        overlayStyle: {
          backgroundColor: 'rgba(243, 234, 216, 0.24)',
          mixBlendMode: 'multiply',
        },
      };

    case 'dark':
      return {
        backgroundColor: colors.readerDarkBg,
        surfaceColor: colors.readerDarkChrome,
        inkColor: colors.readerDarkInk,
        statusBarStyle: 'light',
        pdfWrapperStyle: {
          // Fundo branco dentro do filtro invertido vira #141414, evitando bordas claras ao redor das páginas.
          backgroundColor: colors.bgSurface,
          filter: [{ invert: 0.92 }, { contrast: 0.9 }],
        },
        overlayStyle: {
          backgroundColor: 'rgba(20, 24, 22, 0.12)',
        },
      };

    case 'light':
    default:
      return {
        backgroundColor: colors.bgSurface,
        surfaceColor: colors.bgSubtle,
        inkColor: colors.textPrimary,
        statusBarStyle: 'dark',
        pdfWrapperStyle: {
          backgroundColor: colors.bgSurface,
        },
      };
  }
}

/**
 * Gera o conteúdo Markdown inicial ao criar uma nota vinculada diretamente a uma página do leitor.
 */
export function buildLinkedNoteSeed(page: number): string {
  const safePage = clampReaderPage(page, 0);
  return `${formatPageLink(safePage)}\n\n`;
}
