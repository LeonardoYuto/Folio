/// <reference types="jest" />
import {
  buildLinkedNoteSeed,
  clampReaderPage,
  getReaderThemePalette,
  resolveInitialPage,
} from '../src/features/reader/readerThemeStyles';
import { colors } from '../src/theme/tokens';
import { extractNoteTitle, extractPdfPageLinks } from '../src/utils/markdownLinks';

describe('readerThemeStyles', () => {
  describe('clampReaderPage', () => {
    it('mantém páginas válidas dentro do intervalo [1, totalPages]', () => {
      expect(clampReaderPage(1, 200)).toBe(1);
      expect(clampReaderPage(42, 200)).toBe(42);
      expect(clampReaderPage(200, 200)).toBe(200);
    });

    it('normaliza valores menores que 1, NaN ou infinitos para 1', () => {
      expect(clampReaderPage(0, 100)).toBe(1);
      expect(clampReaderPage(-12, 100)).toBe(1);
      expect(clampReaderPage(Number.NaN, 100)).toBe(1);
      expect(clampReaderPage(Number.POSITIVE_INFINITY, 100)).toBe(1);
    });

    it('limita ao total de páginas quando totalPages > 0 e trunca decimais', () => {
      expect(clampReaderPage(350, 200)).toBe(200);
      expect(clampReaderPage(19.9, 200)).toBe(19);
    });

    it('mantém páginas positivas quando totalPages ainda é 0 ou desconhecido', () => {
      expect(clampReaderPage(42, 0)).toBe(42);
      expect(clampReaderPage(15, -5)).toBe(15);
      expect(clampReaderPage(0, 0)).toBe(1);
    });
  });

  describe('resolveInitialPage', () => {
    it('prioriza routePage quando >= 1 e aplica clamp com totalPages > 0', () => {
      expect(resolveInitialPage(42, 10, 200)).toBe(42);
      expect(resolveInitialPage(300, 10, 200)).toBe(200);
      expect(resolveInitialPage(42, 10, 0)).toBe(42);
    });

    it('usa savedLastPage quando routePage é undefined ou menor que 1', () => {
      expect(resolveInitialPage(undefined, 27, 200)).toBe(27);
      expect(resolveInitialPage(0, 27, 200)).toBe(27);
      expect(resolveInitialPage(-4, 27, 200)).toBe(27);
      expect(resolveInitialPage(Number.NaN, 27, 200)).toBe(27);
    });

    it('aplica clamp no fallback savedLastPage', () => {
      expect(resolveInitialPage(undefined, 0, 120)).toBe(1);
      expect(resolveInitialPage(undefined, 500, 120)).toBe(120);
      expect(resolveInitialPage(undefined, 88, 0)).toBe(88);
    });
  });

  describe('getReaderThemePalette', () => {
    it('retorna os tokens exatos do tema Claro', () => {
      const palette = getReaderThemePalette('light');

      expect(palette.backgroundColor).toBe(colors.bgSurface);
      expect(palette.backgroundColor).toBe('#FFFFFF');
      expect(palette.surfaceColor).toBe(colors.bgSubtle);
      expect(palette.inkColor).toBe(colors.textPrimary);
      expect(palette.statusBarStyle).toBe('dark');
      expect(palette.overlayStyle).toBeUndefined();
      expect(palette.pdfWrapperStyle).toEqual({
        backgroundColor: '#FFFFFF',
      });
    });

    it('retorna os tokens exatos do tema Sépia com camada multiply não bloqueante', () => {
      const palette = getReaderThemePalette('sepia');

      expect(palette.backgroundColor).toBe(colors.readerSepiaBg);
      expect(palette.backgroundColor).toBe('#F3EAD8');
      expect(palette.surfaceColor).toBe(colors.readerSepiaChrome);
      expect(palette.inkColor).toBe(colors.readerSepiaInk);
      expect(palette.statusBarStyle).toBe('dark');
      expect(palette.overlayStyle).toMatchObject({
        mixBlendMode: 'multiply',
      });
      expect(palette.pdfWrapperStyle?.filter).toBeDefined();
    });

    it('retorna os tokens exatos do tema Escuro com filtro invertido e statusBar clara', () => {
      const palette = getReaderThemePalette('dark');

      expect(palette.backgroundColor).toBe(colors.readerDarkBg);
      expect(palette.backgroundColor).toBe('#141816');
      expect(palette.surfaceColor).toBe(colors.readerDarkChrome);
      expect(palette.inkColor).toBe(colors.readerDarkInk);
      expect(palette.statusBarStyle).toBe('light');
      expect(palette.pdfWrapperStyle?.filter).toEqual([
        { invert: 0.92 },
        { contrast: 0.9 },
      ]);
      expect(palette.overlayStyle).toBeDefined();
    });
  });

  describe('buildLinkedNoteSeed', () => {
    it('gera o seed inicial com link pdf://page/<N> seguido de duas quebras de linha', () => {
      const seed = buildLinkedNoteSeed(42);
      expect(seed).toBe('[Pág. 42](pdf://page/42)\n\n');
      expect(extractPdfPageLinks(seed)).toEqual([
        { page: 42, label: 'Pág. 42', raw: '[Pág. 42](pdf://page/42)' },
      ]);
      expect(extractNoteTitle(seed)).toBe('Pág. 42');
    });

    it('normaliza entradas inválidas para a página 1 sem lançar erro', () => {
      expect(buildLinkedNoteSeed(0)).toBe('[Pág. 1](pdf://page/1)\n\n');
      expect(buildLinkedNoteSeed(-10)).toBe('[Pág. 1](pdf://page/1)\n\n');
    });
  });
});
