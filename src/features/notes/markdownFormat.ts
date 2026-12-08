import { formatPageLink } from '../../utils/markdownLinks';

export type MarkdownAction =
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bold'
  | 'italic'
  | 'bullet'
  | 'numbered'
  | 'checklist'
  | 'quote'
  | 'code'
  | 'pageLink';

export interface TextSelection {
  start: number;
  end: number;
}

export interface MarkdownFormatResult {
  text: string;
  selection: TextSelection;
}

export type MarkdownInlineSpan =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'italic'; text: string }
  | { type: 'code'; text: string }
  | { type: 'pageLink'; page: number; label: string; raw: string };

export interface MarkdownHeadingBlock {
  type: 'heading';
  level: 1 | 2 | 3;
  text: string;
  spans: MarkdownInlineSpan[];
  lineIndex: number;
}

export interface MarkdownParagraphBlock {
  type: 'paragraph';
  text: string;
  spans: MarkdownInlineSpan[];
  lineIndex: number;
}

export interface MarkdownBulletListBlock {
  type: 'bulletList';
  items: Array<{
    text: string;
    spans: MarkdownInlineSpan[];
    lineIndex: number;
  }>;
}

export interface MarkdownNumberedListBlock {
  type: 'numberedList';
  items: Array<{
    number: number;
    text: string;
    spans: MarkdownInlineSpan[];
    lineIndex: number;
  }>;
}

export interface MarkdownChecklistItemBlock {
  type: 'checklistItem';
  lineIndex: number;
  checked: boolean;
  text: string;
  spans: MarkdownInlineSpan[];
}

export interface MarkdownBlockquoteBlock {
  type: 'blockquote';
  text: string;
  spans: MarkdownInlineSpan[];
  lineIndex: number;
}

export interface MarkdownCodeblockBlock {
  type: 'codeblock';
  language?: string;
  code: string;
  lineIndex: number;
}

export type MarkdownBlock =
  | MarkdownHeadingBlock
  | MarkdownParagraphBlock
  | MarkdownBulletListBlock
  | MarkdownNumberedListBlock
  | MarkdownChecklistItemBlock
  | MarkdownBlockquoteBlock
  | MarkdownCodeblockBlock;

type LineAction = 'h1' | 'h2' | 'h3' | 'bullet' | 'numbered' | 'checklist' | 'quote';
type InlineAction = 'bold' | 'italic' | 'code';

const LINE_ACTION_PREFIXES: Record<LineAction, string> = {
  h1: '# ',
  h2: '## ',
  h3: '### ',
  bullet: '- ',
  numbered: '1. ',
  checklist: '- [ ] ',
  quote: '> ',
};

const INLINE_WRAPPERS: Record<InlineAction, { open: string; close: string }> = {
  bold: { open: '**', close: '**' },
  italic: { open: '*', close: '*' },
  code: { open: '`', close: '`' },
};

function clampSelection(selection: TextSelection, textLength: number): TextSelection {
  const rawStart = Number.isFinite(selection.start) ? Math.trunc(selection.start) : 0;
  const rawEnd = Number.isFinite(selection.end) ? Math.trunc(selection.end) : rawStart;
  const clampedStart = Math.max(0, Math.min(textLength, rawStart));
  const clampedEnd = Math.max(0, Math.min(textLength, rawEnd));

  if (clampedStart <= clampedEnd) {
    return { start: clampedStart, end: clampedEnd };
  }
  return { start: clampedEnd, end: clampedStart };
}

function isAlphaNumericChar(char: string): boolean {
  return /[A-Za-z0-9\u00C0-\u024F]/.test(char);
}

function applyPageLinkFormat(
  text: string,
  selection: TextSelection,
  pageNumber?: number,
): MarkdownFormatResult {
  if (pageNumber === undefined) {
    throw new RangeError('O número da página deve ser um inteiro maior ou igual a 1.');
  }

  const linkToken = formatPageLink(pageNumber);
  const before = text.slice(0, selection.start);
  const after = text.slice(selection.end);

  const prevChar = before.length > 0 ? before[before.length - 1] : '';
  const nextChar = after.length > 0 ? after[0] : '';

  const needsLeadingSpace =
    prevChar.length > 0 &&
    (isAlphaNumericChar(prevChar) || prevChar === ')' || prevChar === ']');
  const needsTrailingSpace =
    nextChar.length > 0 &&
    (isAlphaNumericChar(nextChar) || nextChar === '(' || nextChar === '[');

  const leading = needsLeadingSpace ? ' ' : '';
  const trailing = needsTrailingSpace ? ' ' : '';
  const nextText = `${before}${leading}${linkToken}${trailing}${after}`;
  const cursorAfterLink = before.length + leading.length + linkToken.length;

  return {
    text: nextText,
    selection: { start: cursorAfterLink, end: cursorAfterLink },
  };
}

function countTrailingChars(value: string, char: string): number {
  let count = 0;
  for (let i = value.length - 1; i >= 0 && value[i] === char; i -= 1) {
    count += 1;
  }
  return count;
}

function countLeadingChars(value: string, char: string): number {
  let count = 0;
  for (let i = 0; i < value.length && value[i] === char; i += 1) {
    count += 1;
  }
  return count;
}

function canUnwrapDelimiter(
  action: InlineAction,
  before: string,
  after: string,
  open: string,
  close: string,
): boolean {
  if (!before.endsWith(open) || !after.startsWith(close)) {
    return false;
  }
  // Distingue `*` (1), `**` (2) e `***` (3+) para não remover parte de `**negrito**` ao alternar itálico.
  if (action === 'italic') {
    const trailing = countTrailingChars(before, '*');
    const leading = countLeadingChars(after, '*');
    return trailing % 2 === 1 && leading % 2 === 1;
  }
  if (action === 'bold') {
    const trailing = countTrailingChars(before, '*');
    const leading = countLeadingChars(after, '*');
    return trailing >= 2 && leading >= 2;
  }
  return true;
}

function applyInlineFormat(
  text: string,
  selection: TextSelection,
  action: InlineAction,
): MarkdownFormatResult {
  const before = text.slice(0, selection.start);
  const selected = text.slice(selection.start, selection.end);
  const after = text.slice(selection.end);

  if (action === 'code' && selected.includes('\n')) {
    const openFence = '```\n';
    const closeFence = '\n```';
    if (selected.startsWith(openFence) && selected.endsWith(closeFence)) {
      const inner = selected.slice(openFence.length, selected.length - closeFence.length);
      return {
        text: `${before}${inner}${after}`,
        selection: {
          start: selection.start,
          end: selection.start + inner.length,
        },
      };
    }

    const nextText = `${before}${openFence}${selected}${closeFence}${after}`;
    return {
      text: nextText,
      selection: {
        start: selection.start + openFence.length,
        end: selection.start + openFence.length + selected.length,
      },
    };
  }

  const { open, close } = INLINE_WRAPPERS[action];

  if (selection.start === selection.end) {
    // Se o cursor já está exatamente entre os marcadores vazios (ex.: `**|**`), desfaz.
    if (canUnwrapDelimiter(action, before, after, open, close)) {
      const nextBefore = before.slice(0, -open.length);
      const nextAfter = after.slice(close.length);
      return {
        text: `${nextBefore}${nextAfter}`,
        selection: { start: nextBefore.length, end: nextBefore.length },
      };
    }

    const nextText = `${before}${open}${close}${after}`;
    const cursor = selection.start + open.length;
    return {
      text: nextText,
      selection: { start: cursor, end: cursor },
    };
  }

  if (
    selected.length >= open.length + close.length &&
    selected.startsWith(open) &&
    selected.endsWith(close) &&
    !(action === 'italic' && selected.startsWith('**') && selected.endsWith('**'))
  ) {
    const unwrapped = selected.slice(open.length, selected.length - close.length);
    return {
      text: `${before}${unwrapped}${after}`,
      selection: {
        start: selection.start,
        end: selection.start + unwrapped.length,
      },
    };
  }

  if (canUnwrapDelimiter(action, before, after, open, close)) {
    const nextBefore = before.slice(0, -open.length);
    const nextAfter = after.slice(close.length);
    return {
      text: `${nextBefore}${selected}${nextAfter}`,
      selection: {
        start: nextBefore.length,
        end: nextBefore.length + selected.length,
      },
    };
  }

  const nextText = `${before}${open}${selected}${close}${after}`;
  return {
    text: nextText,
    selection: {
      start: selection.start + open.length,
      end: selection.end + open.length,
    },
  };
}

function detectExistingBlockPrefix(line: string): { kind: LineAction; rawPrefix: string } | null {
  const checklistMatch = line.match(/^[-*+]\s+\[[ xX]\]\s+/);
  if (checklistMatch) {
    return { kind: 'checklist', rawPrefix: checklistMatch[0] };
  }

  const h3Match = line.match(/^###\s+/);
  if (h3Match) {
    return { kind: 'h3', rawPrefix: h3Match[0] };
  }

  const h2Match = line.match(/^##\s+/);
  if (h2Match) {
    return { kind: 'h2', rawPrefix: h2Match[0] };
  }

  const h1Match = line.match(/^#\s+/);
  if (h1Match) {
    return { kind: 'h1', rawPrefix: h1Match[0] };
  }

  const bulletMatch = line.match(/^[-*+]\s+/);
  if (bulletMatch) {
    return { kind: 'bullet', rawPrefix: bulletMatch[0] };
  }

  const numberedMatch = line.match(/^\d+\.\s+/);
  if (numberedMatch) {
    return { kind: 'numbered', rawPrefix: numberedMatch[0] };
  }

  const quoteMatch = line.match(/^>\s?/);
  if (quoteMatch) {
    return { kind: 'quote', rawPrefix: quoteMatch[0] };
  }

  return null;
}

function transformLineWithPrefix(
  line: string,
  action: LineAction,
  ordinalNumber: number,
): { line: string; delta: number } {
  const existing = detectExistingBlockPrefix(line);
  const targetPrefix =
    action === 'numbered' ? `${ordinalNumber}. ` : LINE_ACTION_PREFIXES[action];

  if (existing && existing.kind === action) {
    const nextLine = line.slice(existing.rawPrefix.length);
    return { line: nextLine, delta: -existing.rawPrefix.length };
  }

  if (existing) {
    const nextLine = `${targetPrefix}${line.slice(existing.rawPrefix.length)}`;
    return {
      line: nextLine,
      delta: targetPrefix.length - existing.rawPrefix.length,
    };
  }

  return {
    line: `${targetPrefix}${line}`,
    delta: targetPrefix.length,
  };
}

function applyLineActionFormat(
  text: string,
  selection: TextSelection,
  action: LineAction,
): MarkdownFormatResult {
  const blockStart = text.lastIndexOf('\n', Math.max(0, selection.start - 1)) + 1;
  const endLookupAnchor =
    selection.end > selection.start && text[selection.end - 1] === '\n'
      ? selection.end - 1
      : selection.end;
  const nextNewline = text.indexOf('\n', endLookupAnchor);
  const blockEnd = nextNewline === -1 ? text.length : nextNewline;

  const blockSlice = text.slice(blockStart, blockEnd);
  const lines = blockSlice.split('\n');

  const transformedLines: string[] = [];
  let firstLineDelta = 0;
  let totalDelta = 0;

  lines.forEach((rawLine, index) => {
    const hasCarriageReturn = rawLine.endsWith('\r');
    const cleanLine = hasCarriageReturn ? rawLine.slice(0, -1) : rawLine;
    const { line: nextCleanLine, delta } = transformLineWithPrefix(
      cleanLine,
      action,
      index + 1,
    );
    transformedLines.push(hasCarriageReturn ? `${nextCleanLine}\r` : nextCleanLine);

    if (index === 0) {
      firstLineDelta = delta;
    }
    totalDelta += delta;
  });

  const nextBlock = transformedLines.join('\n');
  const nextText = `${text.slice(0, blockStart)}${nextBlock}${text.slice(blockEnd)}`;

  if (selection.start === selection.end) {
    const nextCursor = Math.max(blockStart, selection.start + firstLineDelta);
    return {
      text: nextText,
      selection: { start: nextCursor, end: nextCursor },
    };
  }

  const nextStart = Math.max(blockStart, selection.start + firstLineDelta);
  const nextEnd = Math.max(nextStart, selection.end + totalDelta);
  return {
    text: nextText,
    selection: { start: nextStart, end: nextEnd },
  };
}

/**
 * Aplica uma ação da barra Markdown na posição do cursor ou sobre o texto selecionado,
 * retornando o próximo texto e a seleção reposicionada.
 */
export function applyMarkdownFormat(
  text: string,
  selection: TextSelection,
  action: MarkdownAction,
  pageNumber?: number,
): MarkdownFormatResult {
  const normalizedSelection = clampSelection(selection, text.length);

  if (action === 'pageLink') {
    return applyPageLinkFormat(text, normalizedSelection, pageNumber);
  }

  if (action === 'bold' || action === 'italic' || action === 'code') {
    return applyInlineFormat(text, normalizedSelection, action);
  }

  return applyLineActionFormat(text, normalizedSelection, action);
}

/**
 * Alterna o estado de checklist (`- [ ]` <-> `- [x]`) na linha 0-based informada.
 */
export function toggleChecklistAtLine(markdown: string, lineIndex: number): string {
  if (!markdown || !Number.isInteger(lineIndex) || lineIndex < 0) {
    return markdown;
  }

  const lines = markdown.split('\n');
  if (lineIndex >= lines.length) {
    return markdown;
  }

  const rawLine = lines[lineIndex];
  const hasCarriageReturn = rawLine.endsWith('\r');
  const cleanLine = hasCarriageReturn ? rawLine.slice(0, -1) : rawLine;

  const match = cleanLine.match(/^(\s*[-*+]\s+\[)([ xX])(\](?:\s.*|$))/);
  if (!match) {
    return markdown;
  }

  const nextMark = match[2] === ' ' ? 'x' : ' ';
  const updatedLine = `${match[1]}${nextMark}${match[3]}`;
  lines[lineIndex] = hasCarriageReturn ? `${updatedLine}\r` : updatedLine;
  return lines.join('\n');
}

function pushTextSpan(spans: MarkdownInlineSpan[], text: string): void {
  if (!text) {
    return;
  }
  const previous = spans[spans.length - 1];
  if (previous && previous.type === 'text') {
    previous.text += text;
    return;
  }
  spans.push({ type: 'text', text });
}

const INLINE_PAGE_LINK_PATTERN = /\[[^\]\r\n]+\]\(pdf:\/\/page\/\d+\)/;

function pushStyledInlineSpans(
  spans: MarkdownInlineSpan[],
  content: string,
  styleType: 'bold' | 'italic',
): void {
  if (INLINE_PAGE_LINK_PATTERN.test(content)) {
    const innerSpans = parseInlineSpans(content);
    for (const inner of innerSpans) {
      if (inner.type === 'text') {
        spans.push({ type: styleType, text: inner.text });
      } else {
        spans.push(inner);
      }
    }
    return;
  }

  spans.push({ type: styleType, text: content });
}

function hasValidItalicUnderscoreBoundary(input: string, start: number, end: number): boolean {
  const prev = start > 0 ? input[start - 1] : '';
  const next = end < input.length ? input[end] : '';
  const prevValid = prev === '' || /[\s(\[{]/.test(prev);
  const nextValid = next === '' || /[\s.,;:!?)\]}]/.test(next);
  return prevValid && nextValid;
}

/**
 * Converte uma string de linha/parágrafo em spans inline (`text`, `bold`, `italic`, `code`, `pageLink`).
 */
export function parseInlineSpans(input: string): MarkdownInlineSpan[] {
  if (!input) {
    return [];
  }

  const spans: MarkdownInlineSpan[] = [];
  const tokenRegex =
    /`([^`\r\n]+)`|\[([^\]\r\n]+)\]\(pdf:\/\/page\/(\d+)\)|\[([^\]\r\n]+)\]\((?:https?:\/\/[^)\r\n\s]+)\)|\*\*([^*\r\n]+?)\*\*|__([^_\r\n]+?)__|\*([^*\r\n]+?)\*|_([^_\r\n]+?)_/g;

  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(input)) !== null) {
    const matchIndex = match.index;
    const fullMatch = match[0];

    // Preserva identificadores como `snake_case_ident` sem transformar `_case_` em itálico.
    if (match[8] !== undefined) {
      const endIndex = matchIndex + fullMatch.length;
      if (!hasValidItalicUnderscoreBoundary(input, matchIndex, endIndex)) {
        tokenRegex.lastIndex = matchIndex + 1;
        continue;
      }
    }

    if (matchIndex > cursor) {
      pushTextSpan(spans, input.slice(cursor, matchIndex));
    }

    if (match[1] !== undefined) {
      spans.push({ type: 'code', text: match[1] });
    } else if (match[2] !== undefined && match[3] !== undefined) {
      const page = Number.parseInt(match[3], 10);
      if (Number.isSafeInteger(page) && page >= 1) {
        const label = match[2].trim() || `Pág. ${page}`;
        spans.push({ type: 'pageLink', page, label, raw: fullMatch });
      } else {
        pushTextSpan(spans, fullMatch);
      }
    } else if (match[4] !== undefined) {
      pushTextSpan(spans, match[4]);
    } else if (match[5] !== undefined || match[6] !== undefined) {
      pushStyledInlineSpans(spans, match[5] ?? match[6] ?? '', 'bold');
    } else if (match[7] !== undefined || match[8] !== undefined) {
      pushStyledInlineSpans(spans, match[7] ?? match[8] ?? '', 'italic');
    }

    cursor = matchIndex + fullMatch.length;
  }

  if (cursor < input.length) {
    pushTextSpan(spans, input.slice(cursor));
  }

  return spans;
}

function isHorizontalRuleLine(trimmed: string): boolean {
  return /^([-*_])(?:\s*\1){2,}$/.test(trimmed);
}

function isSpecialBlockStart(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) {
    return true;
  }
  return (
    /^(`{3,}|~{3,})/.test(trimmed) ||
    /^#{1,6}\s+/.test(trimmed) ||
    /^\s*[-*+]\s+\[[ xX]\](?:\s+.*|$)/.test(line) ||
    /^\s*[-*+]\s+/.test(line) ||
    /^\s*\d+\.\s+/.test(line) ||
    /^>\s?/.test(trimmed) ||
    isHorizontalRuleLine(trimmed)
  );
}

/**
 * Faz o parsing estruturado de Markdown enxuto para blocos editoriais do visualizador do Folio.
 */
export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  if (!markdown || !markdown.trim()) {
    return [];
  }

  const lines = markdown.split(/\r?\n/);
  const blocks: MarkdownBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    const rawLine = lines[index];
    const trimmed = rawLine.trim();

    if (!trimmed || isHorizontalRuleLine(trimmed)) {
      index += 1;
      continue;
    }

    // Bloco de código cercado (``` ou ~~~)
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})\s*([^\s`~]*)/);
    if (fenceMatch) {
      const fenceChar = fenceMatch[1][0];
      const fenceLength = fenceMatch[1].length;
      const language = fenceMatch[2]?.trim() || undefined;
      const startLine = index;
      const codeLines: string[] = [];
      index += 1;

      const closingRegex = new RegExp(`^${fenceChar}{${fenceLength},}\\s*$`);
      while (index < lines.length && !closingRegex.test(lines[index].trim())) {
        codeLines.push(lines[index]);
        index += 1;
      }

      if (index < lines.length && closingRegex.test(lines[index].trim())) {
        index += 1;
      }

      blocks.push({
        type: 'codeblock',
        ...(language ? { language } : {}),
        code: codeLines.join('\n'),
        lineIndex: startLine,
      });
      continue;
    }

    // Títulos H1..H3 (níveis 4..6 são normalizados para H3)
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+?)(?:\s+#+)?$/);
    if (headingMatch) {
      const rawLevel = headingMatch[1].length;
      const level = (rawLevel >= 3 ? 3 : rawLevel) as 1 | 2 | 3;
      const text = headingMatch[2].trim();
      blocks.push({
        type: 'heading',
        level,
        text,
        spans: parseInlineSpans(text),
        lineIndex: index,
      });
      index += 1;
      continue;
    }

    // Checklist interativo (testado antes de bulletList para não colidir com `- `)
    const checklistMatch = rawLine.match(/^\s*[-*+]\s+\[([ xX])\](?:\s+(.*))?$/);
    if (checklistMatch) {
      const checked = checklistMatch[1].toLowerCase() === 'x';
      const text = (checklistMatch[2] ?? '').trim();
      blocks.push({
        type: 'checklistItem',
        lineIndex: index,
        checked,
        text,
        spans: parseInlineSpans(text),
      });
      index += 1;
      continue;
    }

    // Lista com marcadores
    if (/^\s*[-*+]\s+/.test(rawLine)) {
      const items: MarkdownBulletListBlock['items'] = [];
      while (index < lines.length) {
        const current = lines[index];
        if (/^\s*[-*+]\s+\[[ xX]\](?:\s+.*|$)/.test(current)) {
          break;
        }
        const itemMatch = current.match(/^\s*[-*+]\s+(.*)$/);
        if (!itemMatch) {
          break;
        }
        const text = itemMatch[1].trim();
        items.push({
          text,
          spans: parseInlineSpans(text),
          lineIndex: index,
        });
        index += 1;
      }
      blocks.push({ type: 'bulletList', items });
      continue;
    }

    // Lista numerada
    if (/^\s*\d+\.\s+/.test(rawLine)) {
      const items: MarkdownNumberedListBlock['items'] = [];
      while (index < lines.length) {
        const itemMatch = lines[index].match(/^\s*(\d+)\.\s+(.*)$/);
        if (!itemMatch) {
          break;
        }
        const number = Number.parseInt(itemMatch[1], 10);
        const text = itemMatch[2].trim();
        items.push({
          number: Number.isSafeInteger(number) ? number : items.length + 1,
          text,
          spans: parseInlineSpans(text),
          lineIndex: index,
        });
        index += 1;
      }
      blocks.push({ type: 'numberedList', items });
      continue;
    }

    // Citação (agrupa linhas consecutivas começando com `>`)
    if (/^>\s?/.test(trimmed)) {
      const startLine = index;
      const quoteLines: string[] = [];
      while (index < lines.length) {
        const quoteTrimmed = lines[index].trim();
        const quoteMatch = quoteTrimmed.match(/^>\s?(.*)$/);
        if (!quoteMatch) {
          break;
        }
        quoteLines.push(quoteMatch[1]);
        index += 1;
      }
      const text = quoteLines.join('\n').trim();
      blocks.push({
        type: 'blockquote',
        text,
        spans: parseInlineSpans(text),
        lineIndex: startLine,
      });
      continue;
    }

    // Parágrafo (agrupa linhas simples consecutivas)
    const startLine = index;
    const paragraphLines: string[] = [];
    while (index < lines.length && !isSpecialBlockStart(lines[index])) {
      paragraphLines.push(lines[index].trim());
      index += 1;
    }

    const text = paragraphLines.join(' ').replace(/\s+/g, ' ').trim();
    if (text) {
      blocks.push({
        type: 'paragraph',
        text,
        spans: parseInlineSpans(text),
        lineIndex: startLine,
      });
    }
  }

  return blocks;
}
