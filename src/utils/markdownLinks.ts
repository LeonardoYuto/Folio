import type { CoverMeta, PageLinkRef } from '../domain/types';

/**
 * Paleta sóbria de encadernação com alto contraste para texto branco nas capas tipográficas.
 */
export const BOOK_COVER_PALETTE = [
  '#1F4E43', // Verde pinho (identidade Folio)
  '#2C3E50', // Azul ardósia
  '#5C3A2E', // Marrom couro
  '#3D405B', // Índigo profundo
  '#6B3038', // Vinho encadernação
  '#2F4858', // Petróleo escuro
  '#4A5240', // Oliva musgo
  '#473C52', // Ameixa sóbria
] as const;

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'as',
  'by',
  'com',
  'da',
  'das',
  'de',
  'do',
  'dos',
  'e',
  'em',
  'for',
  'in',
  'na',
  'nas',
  'no',
  'nos',
  'o',
  'of',
  'on',
  'or',
  'os',
  'para',
  'por',
  'the',
  'to',
  'um',
  'uma',
  'with',
]);

const PDF_PAGE_LINK_SOURCE = '\\[([^\\]\\r\\n]+)\\]\\(pdf:\\/\\/page\\/(\\d+)\\)';
const BYTES_PER_MB = 1024 * 1024;

/**
 * Formata uma referência inline de página no protocolo único do Folio: `[Pág. N](pdf://page/N)`.
 */
export function formatPageLink(page: number): string {
  if (!Number.isInteger(page) || page < 1) {
    throw new RangeError('O número da página deve ser um inteiro maior ou igual a 1.');
  }
  return `[Pág. ${page}](pdf://page/${page})`;
}

/**
 * Extrai todos os links `pdf://page/<N>` do Markdown na ordem em que aparecem.
 */
export function extractPdfPageLinks(markdown: string): PageLinkRef[] {
  if (!markdown) {
    return [];
  }

  const regex = new RegExp(PDF_PAGE_LINK_SOURCE, 'g');
  const refs: PageLinkRef[] = [];

  for (const match of markdown.matchAll(regex)) {
    const raw = match[0];
    const rawLabel = match[1];
    const page = Number.parseInt(match[2], 10);

    if (!Number.isSafeInteger(page) || page < 1) {
      continue;
    }

    const label = rawLabel.trim() || `Pág. ${page}`;
    refs.push({ page, label, raw });
  }

  return refs;
}

/**
 * Extrai números de página únicos preservando a ordem da primeira aparição (ideal para chips em cards).
 */
export function extractUniquePageNumbers(markdown: string): number[] {
  const seen = new Set<number>();
  const pages: number[] = [];

  for (const ref of extractPdfPageLinks(markdown)) {
    if (!seen.has(ref.page)) {
      seen.add(ref.page);
      pages.push(ref.page);
    }
  }

  return pages;
}

/**
 * Remove marcações inline de Markdown (links, imagens, código, negrito, itálico, tachado)
 * mantendo apenas o texto legível.
 */
function stripInlineMarkdown(text: string): string {
  return text
    .replace(/!\[([^\]\r\n]*)\]\([^)\r\n]*\)/g, '$1')
    .replace(/\[([^\]\r\n]+)\]\([^)\r\n]*\)/g, '$1')
    .replace(/<((?:https?:\/\/|pdf:\/\/)[^>\s]+)>/gi, '$1')
    .replace(/`([^`\r\n]+)`/g, '$1')
    .replace(/(\*\*\*|___)(.+?)\1/g, '$2')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/~~(.+?)~~/g, '$1')
    .replace(/\*([^*\r\n]+)\*/g, '$1')
    .replace(/(^|[\s(\[{])_([^_\r\n]+?)(?=_(?:\s|$|[.,;:!?)\]}]))_/g, '$1$2')
    .replace(/\\([\\`*_{}[\]()#+\-.!>])/g, '$1');
}

function stripBlockPrefix(line: string): string {
  let current = line.trim();
  // Remove marcadores de citação aninhados (ex.: "> > texto")
  while (/^>\s?/.test(current)) {
    current = current.replace(/^>\s?/, '').trimStart();
  }
  // Remove marcadores de heading, checklist ou lista
  current = current
    .replace(/^#{1,6}\s+/, '')
    .replace(/^[-*+]\s+\[[ xX]\]\s+/, '')
    .replace(/^[-*+]\s+/, '')
    .replace(/^\d+\.\s+/, '');
  return current.trim();
}

function isFenceToggleLine(trimmedLine: string): boolean {
  return /^(`{3,}|~{3,})/.test(trimmedLine);
}

function isHorizontalRule(trimmedLine: string): boolean {
  return /^([-*_])(?:\s*\1){2,}$/.test(trimmedLine);
}

/**
 * Extrai o título da nota a partir do primeiro heading `#` (fora de blocos de código)
 * ou da primeira linha de conteúdo não-vazia.
 */
export function extractNoteTitle(markdown: string, fallback = 'Sem título'): string {
  if (!markdown || !markdown.trim()) {
    return fallback;
  }

  const lines = markdown.split(/\r?\n/);
  let inCodeFence = false;
  let firstMeaningfulLine: string | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }

    if (isFenceToggleLine(trimmed)) {
      inCodeFence = !inCodeFence;
      continue;
    }

    if (inCodeFence || isHorizontalRule(trimmed)) {
      continue;
    }

    const headingMatch = trimmed.match(/^#{1,6}\s+(.+?)\s*#*$/);
    if (headingMatch) {
      const cleanedHeading = stripInlineMarkdown(headingMatch[1]).replace(/\s+/g, ' ').trim();
      if (cleanedHeading) {
        return cleanedHeading;
      }
      continue;
    }

    if (firstMeaningfulLine === null) {
      const cleanedLine = stripInlineMarkdown(stripBlockPrefix(trimmed))
        .replace(/\s+/g, ' ')
        .trim();
      if (cleanedLine) {
        firstMeaningfulLine = cleanedLine;
      }
    }
  }

  return firstMeaningfulLine ?? fallback;
}

/**
 * Remove sintaxe Markdown e links para gerar uma prévia limpa em texto corrido.
 */
export function extractNotePreview(markdown: string, maxLength = 140): string {
  if (!markdown || maxLength <= 0) {
    return '';
  }

  const lines = markdown.split(/\r?\n/);
  const parts: string[] = [];
  let inCodeFence = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }

    if (isFenceToggleLine(trimmed)) {
      inCodeFence = !inCodeFence;
      continue;
    }

    if (!inCodeFence && isHorizontalRule(trimmed)) {
      continue;
    }

    const rawText = inCodeFence
      ? trimmed
      : stripInlineMarkdown(stripBlockPrefix(trimmed).replace(/\s+#+$/, ''));
    const normalized = rawText.replace(/\s+/g, ' ').trim();
    if (normalized) {
      parts.push(normalized);
    }
  }

  const plain = parts.join(' ').replace(/\s+/g, ' ').trim();
  if (!plain || plain.length <= maxLength) {
    return plain;
  }

  if (maxLength === 1) {
    return '…';
  }

  const sliceLimit = maxLength - 1;
  const rawCut = plain.slice(0, sliceLimit);
  const lastSpace = rawCut.lastIndexOf(' ');
  const clipped =
    lastSpace >= Math.floor(sliceLimit * 0.5) ? rawCut.slice(0, lastSpace) : rawCut;

  return `${clipped.trimEnd()}…`;
}

function hashTitleToIndex(input: string, length: number): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % length;
}

/**
 * Gera sigla tipográfica (até 4 caracteres) e cor determinística de encadernação a partir do título.
 */
export function generateCoverMeta(title: string): CoverMeta {
  const cleanedTitle = title.trim();
  const normalized = cleanedTitle
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const letterWords = normalized.match(/[A-Za-z]+/g);
  const fallbackWords = normalized.match(/[A-Za-z0-9]+/g);
  const rawWords = letterWords && letterWords.length > 0 ? letterWords : (fallbackWords ?? []);

  let coverCode = 'PDF';
  if (rawWords.length > 0) {
    const significant = rawWords.filter((word) => !STOP_WORDS.has(word.toLowerCase()));
    const words = significant.length > 0 ? significant : rawWords;

    if (words.length === 1) {
      coverCode = words[0].slice(0, 4).toUpperCase();
    } else {
      coverCode = words
        .slice(0, 4)
        .map((word) => word[0])
        .join('')
        .toUpperCase();
    }
  }

  const hashSeed = (normalized.toLowerCase() || 'folio').trim();
  const coverColor = BOOK_COVER_PALETTE[hashTitleToIndex(hashSeed, BOOK_COVER_PALETTE.length)];

  return { coverCode, coverColor };
}

/**
 * Formata tamanho de arquivo em bytes para megabytes em pt-BR (ex.: `"14,8 MB"`).
 */
export function formatFileSizeMb(bytes: number): string {
  const safeBytes = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  const megabytes = safeBytes / BYTES_PER_MB;
  const formatted = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(megabytes);
  return `${formatted} MB`;
}
