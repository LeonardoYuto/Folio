/// <reference types="jest" />
import {
  BOOK_COVER_PALETTE,
  extractNotePreview,
  extractNoteTitle,
  extractPdfPageLinks,
  extractUniquePageNumbers,
  formatFileSizeMb,
  formatPageLink,
  generateCoverMeta,
} from '../src/utils/markdownLinks';

describe('markdownLinks', () => {
  describe('formatPageLink', () => {
    it('formata links no protocolo pdf://page/<N> para inteiros positivos', () => {
      expect(formatPageLink(1)).toBe('[Pág. 1](pdf://page/1)');
      expect(formatPageLink(42)).toBe('[Pág. 42](pdf://page/42)');
      expect(formatPageLink(1024)).toBe('[Pág. 1024](pdf://page/1024)');
    });

    it('rejeita números menores que 1 ou não inteiros', () => {
      expect(() => formatPageLink(0)).toThrow(RangeError);
      expect(() => formatPageLink(-5)).toThrow(RangeError);
      expect(() => formatPageLink(12.4)).toThrow(RangeError);
      expect(() => formatPageLink(Number.NaN)).toThrow(RangeError);
      expect(() => formatPageLink(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    });
  });

  describe('extractPdfPageLinks', () => {
    it('retorna lista vazia quando não há links de página', () => {
      expect(extractPdfPageLinks('')).toEqual([]);
      expect(extractPdfPageLinks('Apenas texto e [site](https://example.com).')).toEqual([]);
    });

    it('extrai múltiplos links em ordem de aparição preservando repetições e rótulos', () => {
      const markdown = [
        'Introdução na [Pág. 14](pdf://page/14).',
        'Comparar com [diagrama da Pág. 42](pdf://page/42) e [Pág. 14](pdf://page/14).',
        'Ignorar [link externo](https://folio.app) e [Pág. 0](pdf://page/0).',
        'Fechamento na [Pág. 7](pdf://page/7).',
      ].join('\n');

      expect(extractPdfPageLinks(markdown)).toEqual([
        { page: 14, label: 'Pág. 14', raw: '[Pág. 14](pdf://page/14)' },
        {
          page: 42,
          label: 'diagrama da Pág. 42',
          raw: '[diagrama da Pág. 42](pdf://page/42)',
        },
        { page: 14, label: 'Pág. 14', raw: '[Pág. 14](pdf://page/14)' },
        { page: 7, label: 'Pág. 7', raw: '[Pág. 7](pdf://page/7)' },
      ]);
    });

    it('não mantém estado entre chamadas consecutivas', () => {
      const md = 'Veja [Pág. 9](pdf://page/9).';
      expect(extractPdfPageLinks(md)).toHaveLength(1);
      expect(extractPdfPageLinks(md)).toHaveLength(1);
    });
  });

  describe('extractUniquePageNumbers', () => {
    it('deduplica páginas mantendo a ordem da primeira aparição', () => {
      const markdown =
        'Resumo [Pág. 42](pdf://page/42), ver [Pág. 12](pdf://page/12), depois [Pág. 42](pdf://page/42), [Pág. 7](pdf://page/7) e [Pág. 12](pdf://page/12).';

      expect(extractUniquePageNumbers(markdown)).toEqual([42, 12, 7]);
    });

    it('retorna array vazio se não houver referências válidas', () => {
      expect(extractUniquePageNumbers('Sem referências [Pág. 0](pdf://page/0)')).toEqual([]);
    });
  });

  describe('extractNoteTitle', () => {
    it('extrai o primeiro heading limpando formatação inline e links', () => {
      const markdown = [
        '',
        'Texto solto antes do título.',
        '## Replicação **Multi-Líder** na [Pág. 168](pdf://page/168) ##',
        '# Outro título',
      ].join('\n');

      expect(extractNoteTitle(markdown)).toBe('Replicação Multi-Líder na Pág. 168');
    });

    it('ignora comentários com # dentro de blocos de código cercados', () => {
      const markdown = [
        '```bash',
        '# comentário de shell não é título',
        'echo "ok"',
        '```',
        '### Título real da nota',
      ].join('\n');

      expect(extractNoteTitle(markdown)).toBe('Título real da nota');
    });

    it('usa a primeira linha não-vazia quando não há headings', () => {
      const markdown = [
        '---',
        '',
        '- [ ] Revisar algoritmo `Raft` na [Pág. 322](pdf://page/322)',
        'Segunda linha',
      ].join('\n');

      expect(extractNoteTitle(markdown)).toBe('Revisar algoritmo Raft na Pág. 322');
    });

    it('retorna fallback quando a nota está vazia ou só tem separadores', () => {
      expect(extractNoteTitle('')).toBe('Sem título');
      expect(extractNoteTitle('   \n---\n  ')).toBe('Sem título');
      expect(extractNoteTitle('', 'Nova nota')).toBe('Nova nota');
    });
  });

  describe('extractNotePreview', () => {
    it('remove sintaxe Markdown e links mantendo texto legível', () => {
      const markdown = [
        '# Consistência eventual',
        '',
        'Como visto na [Pág. 322](pdf://page/322), sistemas **distribuídos** equilibram _latência_ e `disponibilidade`.',
        '> Citação importante com ~~texto antigo~~ e snake_case_ident.',
        '- [x] Conferir esquema da [Pág. 325](pdf://page/325)',
        '1. Primeiro passo',
        '---',
      ].join('\n');

      expect(extractNotePreview(markdown, 300)).toBe(
        'Consistência eventual Como visto na Pág. 322, sistemas distribuídos equilibram latência e disponibilidade. Citação importante com texto antigo e snake_case_ident. Conferir esquema da Pág. 325 Primeiro passo'
      );
    });

    it('trunca respeitando maxLength com reticências', () => {
      const markdown =
        'Este parágrafo explica particionamento por faixa de chaves em bancos distribuídos.';
      const preview = extractNotePreview(markdown, 36);

      expect(preview.endsWith('…')).toBe(true);
      expect(preview.length).toBeLessThanOrEqual(36);
    });

    it('trata limites extremos de maxLength e strings vazias', () => {
      expect(extractNotePreview('', 100)).toBe('');
      expect(extractNotePreview('Conteúdo', 0)).toBe('');
      expect(extractNotePreview('Conteúdo', 1)).toBe('…');
    });
  });

  describe('generateCoverMeta', () => {
    it('gera sigla até 4 letras para títulos compostos e únicos', () => {
      expect(generateCoverMeta('Designing Data-Intensive Applications').coverCode).toBe('DDIA');
      expect(generateCoverMeta('Código Limpo').coverCode).toBe('CL');
      expect(generateCoverMeta('O Guia de Sistemas Distribuídos').coverCode).toBe('GSD');
      expect(generateCoverMeta('Refactoring').coverCode).toBe('REFA');
      expect(generateCoverMeta('Go').coverCode).toBe('GO');
      expect(generateCoverMeta('---').coverCode).toBe('PDF');
    });

    it('escolhe cor determinística dentro da paleta sóbria de encadernação', () => {
      const meta1 = generateCoverMeta('Designing Data-Intensive Applications');
      const meta2 = generateCoverMeta('Designing Data-Intensive Applications');
      const metaDifferentCase = generateCoverMeta('  designing data-intensive applications  ');

      expect(meta1).toEqual(meta2);
      expect(meta1.coverColor).toBe(metaDifferentCase.coverColor);
      expect(BOOK_COVER_PALETTE).toContain(meta1.coverColor);
    });
  });

  describe('formatFileSizeMb', () => {
    it('formata bytes em MB no padrão pt-BR com vírgula', () => {
      expect(formatFileSizeMb(Math.round(14.8 * 1024 * 1024))).toBe('14,8 MB');
      expect(formatFileSizeMb(1024 * 1024)).toBe('1,0 MB');
      expect(formatFileSizeMb(0)).toBe('0,0 MB');
      expect(formatFileSizeMb(-100)).toBe('0,0 MB');
      expect(formatFileSizeMb(Number.NaN)).toBe('0,0 MB');
    });
  });
});
