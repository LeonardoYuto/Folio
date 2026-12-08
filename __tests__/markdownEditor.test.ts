/// <reference types="jest" />
import {
  applyMarkdownFormat,
  parseInlineSpans,
  parseMarkdownBlocks,
  toggleChecklistAtLine,
} from '../src/features/notes/markdownFormat';

describe('markdownToolbar', () => {
  describe('applyMarkdownFormat — formatação de linha', () => {
    it('aplica títulos H1, H2 e H3 no início da linha do cursor e alterna corretamente', () => {
      const emptyH1 = applyMarkdownFormat('', { start: 0, end: 0 }, 'h1');
      expect(emptyH1).toEqual({
        text: '# ',
        selection: { start: 2, end: 2 },
      });

      const h2Result = applyMarkdownFormat(
        'Particionamento',
        { start: 6, end: 6 },
        'h2',
      );
      expect(h2Result).toEqual({
        text: '## Particionamento',
        selection: { start: 9, end: 9 },
      });

      // Troca nível de título existente sem duplicar marcadores
      const switched = applyMarkdownFormat(
        h2Result.text,
        h2Result.selection,
        'h3',
      );
      expect(switched).toEqual({
        text: '### Particionamento',
        selection: { start: 10, end: 10 },
      });

      // Reaplicar a mesma ação remove o prefixo
      const toggledOff = applyMarkdownFormat(
        switched.text,
        switched.selection,
        'h3',
      );
      expect(toggledOff).toEqual({
        text: 'Particionamento',
        selection: { start: 6, end: 6 },
      });
    });

    it('prefixa apenas a linha onde está o cursor em textos multilinha', () => {
      const text = 'Introdução\nPonto principal\nConclusão';
      // Cursor após "Ponto" na segunda linha (índice 16)
      const bulletResult = applyMarkdownFormat(
        text,
        { start: 16, end: 16 },
        'bullet',
      );
      expect(bulletResult).toEqual({
        text: 'Introdução\n- Ponto principal\nConclusão',
        selection: { start: 18, end: 18 },
      });

      const quoteResult = applyMarkdownFormat(
        text,
        { start: 27, end: 27 },
        'quote',
      );
      expect(quoteResult).toEqual({
        text: 'Introdução\nPonto principal\n> Conclusão',
        selection: { start: 29, end: 29 },
      });
    });

    it('aplica listas numeradas e checklists em seleções simples e múltiplas linhas', () => {
      const singleChecklist = applyMarkdownFormat(
        'Revisar capítulo 5',
        { start: 0, end: 0 },
        'checklist',
      );
      expect(singleChecklist).toEqual({
        text: '- [ ] Revisar capítulo 5',
        selection: { start: 6, end: 6 },
      });

      const multi = 'Primeiro\nSegundo\nTerceiro';
      const numbered = applyMarkdownFormat(
        multi,
        { start: 0, end: multi.length },
        'numbered',
      );
      expect(numbered.text).toBe('1. Primeiro\n2. Segundo\n3. Terceiro');
      expect(numbered.selection).toEqual({ start: 3, end: 34 });
    });
  });

  describe('applyMarkdownFormat — formatação inline', () => {
    it('insere marcadores com cursor no centro quando não há seleção', () => {
      const boldEmpty = applyMarkdownFormat(
        'Veja ',
        { start: 5, end: 5 },
        'bold',
      );
      expect(boldEmpty).toEqual({
        text: 'Veja ****',
        selection: { start: 7, end: 7 },
      });

      const italicEmpty = applyMarkdownFormat('', { start: 0, end: 0 }, 'italic');
      expect(italicEmpty).toEqual({
        text: '**',
        selection: { start: 1, end: 1 },
      });

      const codeEmpty = applyMarkdownFormat('Chamar ', { start: 7, end: 7 }, 'code');
      expect(codeEmpty).toEqual({
        text: 'Chamar ``',
        selection: { start: 8, end: 8 },
      });
    });

    it('envolve seleção com negrito/itálico/código e alterna ao reaplicar', () => {
      const text = 'Consenso distribuído em prática';
      const bolded = applyMarkdownFormat(text, { start: 9, end: 20 }, 'bold');
      expect(bolded).toEqual({
        text: 'Consenso **distribuído** em prática',
        selection: { start: 11, end: 22 },
      });

      // Não confunde itálico com bordas de negrito `**...**`
      const alsoItalic = applyMarkdownFormat(
        bolded.text,
        bolded.selection,
        'italic',
      );
      expect(alsoItalic).toEqual({
        text: 'Consenso ***distribuído*** em prática',
        selection: { start: 12, end: 23 },
      });

      const unwrapItalic = applyMarkdownFormat(
        alsoItalic.text,
        alsoItalic.selection,
        'italic',
      );
      expect(unwrapItalic).toEqual(bolded);

      const unwrapBold = applyMarkdownFormat(
        unwrapItalic.text,
        unwrapItalic.selection,
        'bold',
      );
      expect(unwrapBold).toEqual({
        text,
        selection: { start: 9, end: 20 },
      });
    });

    it('cria bloco cercado ao aplicar código em seleção multilinha', () => {
      const text = 'const a = 1;\nconst b = 2;';
      const result = applyMarkdownFormat(
        text,
        { start: 0, end: text.length },
        'code',
      );
      expect(result.text).toBe('```\nconst a = 1;\nconst b = 2;\n```');
      expect(result.selection).toEqual({ start: 4, end: 4 + text.length });
    });
  });

  describe('applyMarkdownFormat — inserção de pageLink', () => {
    it('insere [Pág. 42](pdf://page/42) na posição do cursor com espaçamento inteligente', () => {
      const emptyInsert = applyMarkdownFormat('', { start: 0, end: 0 }, 'pageLink', 42);
      expect(emptyInsert).toEqual({
        text: '[Pág. 42](pdf://page/42)',
        selection: { start: 24, end: 24 },
      });

      // Colado após palavra sem espaço
      const stuckAfterWord = applyMarkdownFormat(
        'Veja',
        { start: 4, end: 4 },
        'pageLink',
        42,
      );
      expect(stuckAfterWord).toEqual({
        text: 'Veja [Pág. 42](pdf://page/42)',
        selection: { start: 29, end: 29 },
      });

      // Já possui espaço antes
      const spacedBefore = applyMarkdownFormat(
        'Veja ',
        { start: 5, end: 5 },
        'pageLink',
        42,
      );
      expect(spacedBefore).toEqual({
        text: 'Veja [Pág. 42](pdf://page/42)',
        selection: { start: 29, end: 29 },
      });

      // Entre palavras sem espaço ao redor
      const betweenWords = applyMarkdownFormat(
        'Vejaagora',
        { start: 4, end: 4 },
        'pageLink',
        42,
      );
      expect(betweenWords).toEqual({
        text: 'Veja [Pág. 42](pdf://page/42) agora',
        selection: { start: 29, end: 29 },
      });

      // Antes de pontuação final: não insere espaço antes do ponto
      const beforePunctuation = applyMarkdownFormat(
        'Veja.',
        { start: 4, end: 4 },
        'pageLink',
        42,
      );
      expect(beforePunctuation).toEqual({
        text: 'Veja [Pág. 42](pdf://page/42).',
        selection: { start: 29, end: 29 },
      });
    });

    it('separa automaticamente chips consecutivos e substitui seleção ativa', () => {
      const first = '[Pág. 10](pdf://page/10)';
      const second = applyMarkdownFormat(
        first,
        { start: first.length, end: first.length },
        'pageLink',
        42,
      );
      expect(second.text).toBe(
        '[Pág. 10](pdf://page/10) [Pág. 42](pdf://page/42)',
      );

      const replaced = applyMarkdownFormat(
        'Consultar X depois.',
        { start: 10, end: 11 },
        'pageLink',
        42,
      );
      expect(replaced.text).toBe('Consultar [Pág. 42](pdf://page/42) depois.');
    });

    it('rejeita número de página ausente ou menor que 1', () => {
      expect(() =>
        applyMarkdownFormat('Texto', { start: 0, end: 0 }, 'pageLink'),
      ).toThrow(RangeError);
      expect(() =>
        applyMarkdownFormat('Texto', { start: 0, end: 0 }, 'pageLink', 0),
      ).toThrow(RangeError);
      expect(() =>
        applyMarkdownFormat('Texto', { start: 0, end: 0 }, 'pageLink', -3),
      ).toThrow(RangeError);
    });
  });

  describe('toggleChecklistAtLine', () => {
    it('alterna - [ ] <-> - [x] apenas na linha especificada', () => {
      const md = [
        '# Plano de estudo',
        '- [ ] Ler seção de Raft',
        '- [x] Anotar quorum',
        '  * [X] Revisar diagrama',
      ].join('\n');

      const step1 = toggleChecklistAtLine(md, 1);
      expect(step1.split('\n')[1]).toBe('- [x] Ler seção de Raft');
      expect(step1.split('\n')[2]).toBe('- [x] Anotar quorum');

      const step2 = toggleChecklistAtLine(step1, 2);
      expect(step2.split('\n')[2]).toBe('- [ ] Anotar quorum');

      const step3 = toggleChecklistAtLine(step2, 3);
      expect(step3.split('\n')[3]).toBe('  * [ ] Revisar diagrama');
    });

    it('preserva quebras CRLF e ignora linhas inválidas ou fora do intervalo', () => {
      const md = '- [ ] Item 1\r\nParágrafo normal';
      expect(toggleChecklistAtLine(md, 0)).toBe('- [x] Item 1\r\nParágrafo normal');
      expect(toggleChecklistAtLine(md, 1)).toBe(md);
      expect(toggleChecklistAtLine(md, -1)).toBe(md);
      expect(toggleChecklistAtLine(md, 99)).toBe(md);
    });
  });

  describe('parseInlineSpans e parseMarkdownBlocks', () => {
    it('retorna lista vazia para conteúdo vazio ou apenas espaços', () => {
      expect(parseMarkdownBlocks('')).toEqual([]);
      expect(parseMarkdownBlocks('   \n\n  ')).toEqual([]);
    });

    it('converte blocos estruturados e spans inline preservando lineIndex de checklists', () => {
      const markdown = [
        '# Arquitetura de dados',
        '## Replicação e **Consenso** ##',
        '### C#',
        '',
        'Veja **detalhes** em *itálico*, `raft_state` e [Pág. 42](pdf://page/42).',
        '',
        '- Primeiro tópico',
        '- Segundo tópico na [Pág. 55](pdf://page/55)',
        '',
        '1. Passo inicial',
        '2. Passo final',
        '',
        '- [ ] Revisar líder',
        '- [x] Validar eleição na [Pág. 322](pdf://page/322)',
        '',
        '> Citação do autor na [Pág. 14](pdf://page/14)',
        '> Continuação da citação.',
        '',
        '```ts',
        '# Não é título',
        'const ref = "[Pág. 99](pdf://page/99)";',
        '```',
      ].join('\n');

      const blocks = parseMarkdownBlocks(markdown);

      expect(blocks).toHaveLength(10);

      expect(blocks[0]).toMatchObject({
        type: 'heading',
        level: 1,
        text: 'Arquitetura de dados',
      });
      expect(blocks[1]).toMatchObject({
        type: 'heading',
        level: 2,
        text: 'Replicação e **Consenso**',
      });
      expect(blocks[2]).toMatchObject({
        type: 'heading',
        level: 3,
        text: 'C#',
      });

      expect(blocks[3]).toEqual({
        type: 'paragraph',
        lineIndex: 4,
        text: 'Veja **detalhes** em *itálico*, `raft_state` e [Pág. 42](pdf://page/42).',
        spans: [
          { type: 'text', text: 'Veja ' },
          { type: 'bold', text: 'detalhes' },
          { type: 'text', text: ' em ' },
          { type: 'italic', text: 'itálico' },
          { type: 'text', text: ', ' },
          { type: 'code', text: 'raft_state' },
          { type: 'text', text: ' e ' },
          {
            type: 'pageLink',
            page: 42,
            label: 'Pág. 42',
            raw: '[Pág. 42](pdf://page/42)',
          },
          { type: 'text', text: '.' },
        ],
      });

      expect(blocks[4]).toMatchObject({
        type: 'bulletList',
        items: [
          { text: 'Primeiro tópico', lineIndex: 6 },
          {
            text: 'Segundo tópico na [Pág. 55](pdf://page/55)',
            lineIndex: 7,
          },
        ],
      });

      expect(blocks[5]).toMatchObject({
        type: 'numberedList',
        items: [
          { number: 1, text: 'Passo inicial', lineIndex: 9 },
          { number: 2, text: 'Passo final', lineIndex: 10 },
        ],
      });

      expect(blocks[6]).toMatchObject({
        type: 'checklistItem',
        lineIndex: 12,
        checked: false,
        text: 'Revisar líder',
      });

      expect(blocks[7]).toMatchObject({
        type: 'checklistItem',
        lineIndex: 13,
        checked: true,
        text: 'Validar eleição na [Pág. 322](pdf://page/322)',
      });

      // Testa integração direta entre lineIndex emitido e toggleChecklistAtLine
      const toggled = toggleChecklistAtLine(
        markdown,
        (blocks[6] as Extract<(typeof blocks)[number], { type: 'checklistItem' }>).lineIndex,
      );
      const reparsed = parseMarkdownBlocks(toggled);
      expect(reparsed[6]).toMatchObject({
        type: 'checklistItem',
        lineIndex: 12,
        checked: true,
      });

      expect(blocks[8]).toMatchObject({
        type: 'blockquote',
        lineIndex: 15,
        text: 'Citação do autor na [Pág. 14](pdf://page/14)\nContinuação da citação.',
      });

      expect(blocks[9]).toEqual({
        type: 'codeblock',
        language: 'ts',
        lineIndex: 18,
        code: '# Não é título\nconst ref = "[Pág. 99](pdf://page/99)";',
      });
    });

    it('processa citações multilinha, blocos de código abertos e casos de borda inline', () => {
      const md = [
        '> Linha 1 da citação',
        '> Linha 2 com [Pág. 8](pdf://page/8)',
        '',
        '```python',
        'def ok():',
        '    return 1',
      ].join('\n');

      const blocks = parseMarkdownBlocks(md);
      expect(blocks).toEqual([
        {
          type: 'blockquote',
          lineIndex: 0,
          text: 'Linha 1 da citação\nLinha 2 com [Pág. 8](pdf://page/8)',
          spans: [
            { type: 'text', text: 'Linha 1 da citação\nLinha 2 com ' },
            {
              type: 'pageLink',
              page: 8,
              label: 'Pág. 8',
              raw: '[Pág. 8](pdf://page/8)',
            },
          ],
        },
        {
          type: 'codeblock',
          language: 'python',
          lineIndex: 3,
          code: 'def ok():\n    return 1',
        },
      ]);

      expect(
        parseInlineSpans(
          'snake_case_ident _itálico_, `[Pág. 5](pdf://page/5)`, **[Pág. 9](pdf://page/9)**, [site](https://folio.app) e [Pág. 0](pdf://page/0)',
        ),
      ).toEqual([
        { type: 'text', text: 'snake_case_ident ' },
        { type: 'italic', text: 'itálico' },
        { type: 'text', text: ', ' },
        { type: 'code', text: '[Pág. 5](pdf://page/5)' },
        { type: 'text', text: ', ' },
        {
          type: 'pageLink',
          page: 9,
          label: 'Pág. 9',
          raw: '[Pág. 9](pdf://page/9)',
        },
        { type: 'text', text: ', site e [Pág. 0](pdf://page/0)' },
      ]);
    });

    it('interpreta chips pdf://page/<N> dentro de itálico com *...* e _..._', () => {
      expect(parseInlineSpans('*ver [Pág. 42](pdf://page/42)*')).toEqual([
        { type: 'italic', text: 'ver ' },
        {
          type: 'pageLink',
          page: 42,
          label: 'Pág. 42',
          raw: '[Pág. 42](pdf://page/42)',
        },
      ]);

      expect(parseInlineSpans('_ver [Pág. 7](pdf://page/7)_')).toEqual([
        { type: 'italic', text: 'ver ' },
        {
          type: 'pageLink',
          page: 7,
          label: 'Pág. 7',
          raw: '[Pág. 7](pdf://page/7)',
        },
      ]);

      expect(
        parseInlineSpans('*ver [Pág. 42](pdf://page/42) e revisar* depois'),
      ).toEqual([
        { type: 'italic', text: 'ver ' },
        {
          type: 'pageLink',
          page: 42,
          label: 'Pág. 42',
          raw: '[Pág. 42](pdf://page/42)',
        },
        { type: 'italic', text: ' e revisar' },
        { type: 'text', text: ' depois' },
      ]);
    });
  });
});
