import type { Href } from 'expo-router';

export type NoteRouteSource = 'reader' | 'notebook';

export interface NoteRouteParams {
  source?: NoteRouteSource;
  page?: number;
  workspaceId?: string;
  notebookId?: string;
}

export type FolioRouteHref = Href;

function encodeSegment(value: string, fieldName: string): string {
  const normalized = value.trim();
  if (!normalized) {
    throw new Error(`Parâmetro de rota obrigatório ausente: ${fieldName}.`);
  }
  return encodeURIComponent(normalized);
}

function assertValidPage(page: number): number {
  if (!Number.isInteger(page) || page < 1) {
    throw new RangeError(
      `Número de página inválido (${String(page)}). Esperado inteiro maior ou igual a 1.`,
    );
  }
  return page;
}

function buildQueryString(entries: readonly [string, string][]): string {
  if (entries.length === 0) {
    return '';
  }
  const serialized = entries
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
  return `?${serialized}`;
}

/**
 * Rota da Biblioteca inicial (Lista de livros / workspaces).
 */
export function libraryRoute(): '/' {
  return '/';
}

/**
 * Rota do Workspace de um livro específico.
 */
export function workspaceRoute(id: string): `/workspace/${string}` {
  return `/workspace/${encodeSegment(id, 'id')}`;
}

/**
 * Rota de um Caderno (lista de notas) dentro de um workspace.
 */
export function notebookRoute(id: string): `/notebook/${string}` {
  return `/notebook/${encodeSegment(id, 'id')}`;
}

/**
 * Rota do Leitor de PDF, com query opcional `?page=N` para saltar direto à página desejada.
 */
export function readerRoute(workspaceId: string, page?: number): `/reader/${string}` {
  const encodedWorkspaceId = encodeSegment(workspaceId, 'workspaceId');
  if (page === undefined) {
    return `/reader/${encodedWorkspaceId}`;
  }
  const validPage = assertValidPage(page);
  return `/reader/${encodedWorkspaceId}?page=${validPage}`;
}

/**
 * Rota do Editor / Visualizador de Nota com contexto opcional de origem e página atual.
 */
export function noteRoute(id: string, params?: NoteRouteParams): `/note/${string}` {
  const encodedId = encodeSegment(id, 'id');
  if (!params) {
    return `/note/${encodedId}`;
  }

  const queryEntries: [string, string][] = [];

  if (params.source !== undefined) {
    if (params.source !== 'reader' && params.source !== 'notebook') {
      throw new Error(`Origem de nota inválida: ${String(params.source)}.`);
    }
    queryEntries.push(['source', params.source]);
  }

  if (params.page !== undefined) {
    queryEntries.push(['page', String(assertValidPage(params.page))]);
  }

  if (params.workspaceId !== undefined && params.workspaceId.trim().length > 0) {
    queryEntries.push(['workspaceId', params.workspaceId.trim()]);
  }

  if (params.notebookId !== undefined && params.notebookId.trim().length > 0) {
    queryEntries.push(['notebookId', params.notebookId.trim()]);
  }

  return `/note/${encodedId}${buildQueryString(queryEntries)}`;
}

/**
 * Normaliza um parâmetro retornado por `useLocalSearchParams` para string única não vazia.
 */
export function unwrapRouteParam(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== 'string') {
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Faz parsing seguro do parâmetro de página (`?page=N`) vindo da URL do Expo Router.
 */
export function parsePositivePageParam(value: string | string[] | undefined): number | undefined {
  const raw = unwrapRouteParam(value);
  if (!raw || !/^\d+$/.test(raw)) {
    return undefined;
  }
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return undefined;
  }
  return parsed;
}
