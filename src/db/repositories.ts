import type {
  CreateNoteInput,
  CreateNotebookInput,
  CreateWorkspaceInput,
  CreateWorkspaceResult,
  ListNotesOptions,
  ListWorkspacesOptions,
  Note,
  Notebook,
  NotebookSummary,
  ReaderPreferences,
  ReaderTheme,
  ReadingNavigationMode,
  UpdateNoteInput,
  UpdateReaderPreferencesInput,
  UpdateWorkspaceInput,
  UpdateWorkspaceProgressInput,
  Workspace,
  WorkspaceSummary,
} from '../domain/types';
import { extractNoteTitle, generateCoverMeta } from '../utils/markdownLinks';
import type { SqlExecutor } from './client';

export interface RepositoryDeps {
  uuid?: () => string;
  now?: () => string;
}

export const GLOBAL_PREFERENCES_ID = 'global';
export const DEFAULT_NOTEBOOK_NAME = 'Geral';

const VALID_THEMES = new Set<ReaderTheme>(['light', 'sepia', 'dark']);
const VALID_NAVIGATION_MODES = new Set<ReadingNavigationMode>(['vertical', 'horizontal']);

interface WorkspaceRow {
  id: string;
  title: string;
  author: string | null;
  file_uri: string;
  file_size_bytes: number;
  cover_code: string;
  cover_color: string;
  last_page: number;
  total_pages: number;
  last_notebook_id: string | null;
  last_opened_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface WorkspaceSummaryRow extends WorkspaceRow {
  notebook_count: number;
}

interface NotebookRow {
  id: string;
  workspace_id: string;
  name: string;
  is_default: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface NotebookSummaryRow extends NotebookRow {
  note_count: number;
}

interface NoteRow {
  id: string;
  notebook_id: string;
  title: string;
  content_markdown: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface ReaderPreferencesRow {
  id: string;
  theme: string;
  navigation_mode: string;
  updated_at: string;
}

function generateDefaultUuid(): string {
  try {
    // Carrega expo-crypto sob demanda para manter testes Node puros desacoplados do módulo nativo.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const expoCrypto = require('expo-crypto') as typeof import('expo-crypto');
    if (typeof expoCrypto.randomUUID === 'function') {
      return expoCrypto.randomUUID();
    }
  } catch {
    // Fallback para crypto global (Web / Node 20+) quando expo-crypto não está disponível.
  }

  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }

  throw new Error('Nenhum gerador de UUID v4 disponível.');
}

function defaultNowIso(): string {
  return new Date().toISOString();
}

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function clampPage(page: number, totalPages: number): number {
  const safePage = Number.isFinite(page) ? Math.max(1, Math.trunc(page)) : 1;
  if (totalPages > 0) {
    return Math.min(totalPages, safePage);
  }
  return safePage;
}

function mapWorkspaceRow(row: WorkspaceRow): Workspace {
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    fileUri: row.file_uri,
    fileSizeBytes: row.file_size_bytes,
    coverCode: row.cover_code,
    coverColor: row.cover_color,
    lastPage: row.last_page,
    totalPages: row.total_pages,
    lastNotebookId: row.last_notebook_id,
    lastOpenedAt: row.last_opened_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function mapWorkspaceSummaryRow(row: WorkspaceSummaryRow): WorkspaceSummary {
  return {
    ...mapWorkspaceRow(row),
    notebookCount: Number(row.notebook_count ?? 0),
  };
}

function mapNotebookRow(row: NotebookRow): Notebook {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    isDefault: row.is_default === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function mapNotebookSummaryRow(row: NotebookSummaryRow): NotebookSummary {
  return {
    ...mapNotebookRow(row),
    noteCount: Number(row.note_count ?? 0),
  };
}

function mapNoteRow(row: NoteRow): Note {
  return {
    id: row.id,
    notebookId: row.notebook_id,
    title: row.title,
    contentMarkdown: row.content_markdown,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function normalizeTheme(value: string): ReaderTheme {
  return VALID_THEMES.has(value as ReaderTheme) ? (value as ReaderTheme) : 'light';
}

function normalizeNavigationMode(value: string): ReadingNavigationMode {
  return VALID_NAVIGATION_MODES.has(value as ReadingNavigationMode)
    ? (value as ReadingNavigationMode)
    : 'vertical';
}

function mapPreferencesRow(row: ReaderPreferencesRow): ReaderPreferences {
  return {
    id: row.id,
    theme: normalizeTheme(row.theme),
    navigationMode: normalizeNavigationMode(row.navigation_mode),
    updatedAt: row.updated_at,
  };
}

abstract class BaseRepository {
  protected readonly db: SqlExecutor;
  protected readonly nextId: () => string;
  protected readonly nowIso: () => string;

  constructor(db: SqlExecutor, deps?: RepositoryDeps) {
    this.db = db;
    this.nextId = deps?.uuid ?? generateDefaultUuid;
    this.nowIso = deps?.now ?? defaultNowIso;
  }

  protected async assertActiveWorkspace(executor: SqlExecutor, workspaceId: string): Promise<void> {
    const row = await executor.getFirstAsync<{ id: string }>(
      'SELECT id FROM workspaces WHERE id = ? AND deleted_at IS NULL;',
      [workspaceId]
    );
    if (!row) {
      throw new Error(`Workspace não encontrado: ${workspaceId}`);
    }
  }

  protected async assertActiveNotebook(executor: SqlExecutor, notebookId: string): Promise<void> {
    const row = await executor.getFirstAsync<{ id: string }>(
      'SELECT id FROM notebooks WHERE id = ? AND deleted_at IS NULL;',
      [notebookId]
    );
    if (!row) {
      throw new Error(`Caderno não encontrado: ${notebookId}`);
    }
  }
}

export class WorkspaceRepository extends BaseRepository {
  async createWorkspace(input: CreateWorkspaceInput): Promise<CreateWorkspaceResult> {
    const title = input.title.trim();
    if (!title) {
      throw new Error('O título do livro é obrigatório.');
    }

    const fileUri = input.fileUri.trim();
    if (!fileUri) {
      throw new Error('O caminho do arquivo PDF é obrigatório.');
    }

    const workspaceId = input.id?.trim() || this.nextId();
    const defaultNotebookId = this.nextId();
    const now = this.nowIso();

    const generatedCover = generateCoverMeta(title);
    const coverCode = input.coverCode?.trim() || generatedCover.coverCode;
    const coverColor = input.coverColor?.trim() || generatedCover.coverColor;

    const fileSizeBytes =
      input.fileSizeBytes !== undefined && Number.isFinite(input.fileSizeBytes)
        ? Math.max(0, Math.trunc(input.fileSizeBytes))
        : 0;
    const totalPages =
      input.totalPages !== undefined && Number.isFinite(input.totalPages)
        ? Math.max(0, Math.trunc(input.totalPages))
        : 0;
    const lastPage = clampPage(input.lastPage ?? 1, totalPages);
    const author = input.author?.trim() ? input.author.trim() : null;
    const lastOpenedAt = input.lastOpenedAt ?? null;

    await this.db.withExclusiveTransactionAsync(async (txn) => {
      // Insere o workspace antes do caderno "Geral" para satisfazer FK com last_notebook_id nulo inicialmente.
      await txn.runAsync(
        `INSERT INTO workspaces (
          id, title, author, file_uri, file_size_bytes, cover_code, cover_color,
          last_page, total_pages, last_notebook_id, last_opened_at,
          created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, NULL);`,
        [
          workspaceId,
          title,
          author,
          fileUri,
          fileSizeBytes,
          coverCode,
          coverColor,
          lastPage,
          totalPages,
          lastOpenedAt,
          now,
          now,
        ]
      );

      await txn.runAsync(
        `INSERT INTO notebooks (
          id, workspace_id, name, is_default, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, 1, ?, ?, NULL);`,
        [defaultNotebookId, workspaceId, DEFAULT_NOTEBOOK_NAME, now, now]
      );

      await txn.runAsync(
        'UPDATE workspaces SET last_notebook_id = ? WHERE id = ?;',
        [defaultNotebookId, workspaceId]
      );
    });

    const workspace: Workspace = {
      id: workspaceId,
      title,
      author,
      fileUri,
      fileSizeBytes,
      coverCode,
      coverColor,
      lastPage,
      totalPages,
      lastNotebookId: defaultNotebookId,
      lastOpenedAt,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    const defaultNotebook: Notebook = {
      id: defaultNotebookId,
      workspaceId,
      name: DEFAULT_NOTEBOOK_NAME,
      isDefault: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    return { workspace, defaultNotebook };
  }

  async getWorkspaceById(id: string): Promise<Workspace | null> {
    const row = await this.db.getFirstAsync<WorkspaceRow>(
      'SELECT * FROM workspaces WHERE id = ? AND deleted_at IS NULL;',
      [id]
    );
    return row ? mapWorkspaceRow(row) : null;
  }

  async listWorkspaces(options?: ListWorkspacesOptions): Promise<WorkspaceSummary[]> {
    const rows = await this.db.getAllAsync<WorkspaceSummaryRow>(
      `SELECT w.*, COUNT(n.id) AS notebook_count
       FROM workspaces w
       LEFT JOIN notebooks n
         ON n.workspace_id = w.id AND n.deleted_at IS NULL
       WHERE w.deleted_at IS NULL
       GROUP BY w.id
       ORDER BY w.last_opened_at DESC, w.created_at DESC;`
    );

    const summaries = rows.map(mapWorkspaceSummaryRow);
    const query = options?.search ? normalizeSearchText(options.search) : '';
    if (!query) {
      return summaries;
    }

    return summaries.filter((item) => normalizeSearchText(item.title).includes(query));
  }

  async updateWorkspace(id: string, input: UpdateWorkspaceInput): Promise<Workspace | null> {
    const existing = await this.getWorkspaceById(id);
    if (!existing) {
      return null;
    }

    let nextTitle = existing.title;
    if (input.title !== undefined) {
      const trimmedTitle = input.title.trim();
      if (!trimmedTitle) {
        throw new Error('O título do livro não pode ser vazio.');
      }
      nextTitle = trimmedTitle;
    }

    const nextAuthor =
      input.author !== undefined ? (input.author?.trim() ? input.author.trim() : null) : existing.author;
    const nextCoverCode = input.coverCode?.trim() || existing.coverCode;
    const nextCoverColor = input.coverColor?.trim() || existing.coverColor;
    const nextTotalPages =
      input.totalPages !== undefined && Number.isFinite(input.totalPages)
        ? Math.max(0, Math.trunc(input.totalPages))
        : existing.totalPages;
    const nextLastPage = clampPage(existing.lastPage, nextTotalPages);
    const nextLastNotebookId =
      input.lastNotebookId !== undefined ? input.lastNotebookId : existing.lastNotebookId;
    const now = this.nowIso();

    if (nextLastNotebookId) {
      await this.assertActiveNotebook(this.db, nextLastNotebookId);
    }

    await this.db.runAsync(
      `UPDATE workspaces
       SET title = ?,
           author = ?,
           cover_code = ?,
           cover_color = ?,
           last_page = ?,
           total_pages = ?,
           last_notebook_id = ?,
           updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [
        nextTitle,
        nextAuthor,
        nextCoverCode,
        nextCoverColor,
        nextLastPage,
        nextTotalPages,
        nextLastNotebookId,
        now,
        id,
      ]
    );

    return this.getWorkspaceById(id);
  }

  async updateReadingProgress(
    id: string,
    input: UpdateWorkspaceProgressInput
  ): Promise<Workspace | null> {
    const existing = await this.getWorkspaceById(id);
    if (!existing) {
      return null;
    }

    const nextTotalPages =
      input.totalPages !== undefined && Number.isFinite(input.totalPages)
        ? Math.max(0, Math.trunc(input.totalPages))
        : existing.totalPages;
    const nextLastPage = clampPage(input.lastPage, nextTotalPages);
    const now = this.nowIso();
    const nextLastOpenedAt = input.lastOpenedAt ?? now;
    const nextLastNotebookId =
      input.lastNotebookId !== undefined ? input.lastNotebookId : existing.lastNotebookId;

    if (nextLastNotebookId) {
      await this.assertActiveNotebook(this.db, nextLastNotebookId);
    }

    await this.db.runAsync(
      `UPDATE workspaces
       SET last_page = ?,
           total_pages = ?,
           last_opened_at = ?,
           last_notebook_id = ?,
           updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [nextLastPage, nextTotalPages, nextLastOpenedAt, nextLastNotebookId, now, id]
    );

    return this.getWorkspaceById(id);
  }

  async softDeleteWorkspace(id: string): Promise<boolean> {
    let deleted = false;

    await this.db.withExclusiveTransactionAsync(async (txn) => {
      const active = await txn.getFirstAsync<{ id: string }>(
        'SELECT id FROM workspaces WHERE id = ? AND deleted_at IS NULL;',
        [id]
      );
      if (!active) {
        return;
      }

      const now = this.nowIso();
      await txn.runAsync(
        `UPDATE notes
         SET deleted_at = ?, updated_at = ?
         WHERE deleted_at IS NULL
           AND notebook_id IN (SELECT id FROM notebooks WHERE workspace_id = ?);`,
        [now, now, id]
      );

      await txn.runAsync(
        `UPDATE notebooks
         SET deleted_at = ?, updated_at = ?
         WHERE workspace_id = ? AND deleted_at IS NULL;`,
        [now, now, id]
      );

      const result = await txn.runAsync(
        `UPDATE workspaces
         SET deleted_at = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL;`,
        [now, now, id]
      );

      deleted = result.changes > 0;
    });

    return deleted;
  }
}

export class NotebookRepository extends BaseRepository {
  async createNotebook(input: CreateNotebookInput): Promise<Notebook> {
    const name = input.name.trim();
    if (!name) {
      throw new Error('O nome do caderno é obrigatório.');
    }

    await this.assertActiveWorkspace(this.db, input.workspaceId);

    const id = input.id?.trim() || this.nextId();
    const isDefault = Boolean(input.isDefault);
    const now = this.nowIso();

    await this.db.runAsync(
      `INSERT INTO notebooks (
        id, workspace_id, name, is_default, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, NULL);`,
      [id, input.workspaceId, name, isDefault ? 1 : 0, now, now]
    );

    return {
      id,
      workspaceId: input.workspaceId,
      name,
      isDefault,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
  }

  async getNotebookById(id: string): Promise<Notebook | null> {
    const row = await this.db.getFirstAsync<NotebookRow>(
      'SELECT * FROM notebooks WHERE id = ? AND deleted_at IS NULL;',
      [id]
    );
    return row ? mapNotebookRow(row) : null;
  }

  async listByWorkspace(workspaceId: string): Promise<NotebookSummary[]> {
    const rows = await this.db.getAllAsync<NotebookSummaryRow>(
      `SELECT nb.*, COUNT(nt.id) AS note_count
       FROM notebooks nb
       LEFT JOIN notes nt
         ON nt.notebook_id = nb.id AND nt.deleted_at IS NULL
       WHERE nb.workspace_id = ? AND nb.deleted_at IS NULL
       GROUP BY nb.id
       ORDER BY nb.is_default DESC, nb.created_at ASC;`,
      [workspaceId]
    );
    return rows.map(mapNotebookSummaryRow);
  }

  async renameNotebook(id: string, name: string): Promise<Notebook | null> {
    const trimmedName = name.trim();
    if (!trimmedName) {
      throw new Error('O nome do caderno não pode ser vazio.');
    }

    const now = this.nowIso();
    const result = await this.db.runAsync(
      `UPDATE notebooks
       SET name = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [trimmedName, now, id]
    );

    if (result.changes === 0) {
      return null;
    }

    return this.getNotebookById(id);
  }

  async softDeleteNotebook(id: string): Promise<boolean> {
    let deleted = false;

    await this.db.withExclusiveTransactionAsync(async (txn) => {
      const target = await txn.getFirstAsync<{ id: string; workspace_id: string }>(
        'SELECT id, workspace_id FROM notebooks WHERE id = ? AND deleted_at IS NULL;',
        [id]
      );
      if (!target) {
        return;
      }

      const now = this.nowIso();
      await txn.runAsync(
        `UPDATE notes
         SET deleted_at = ?, updated_at = ?
         WHERE notebook_id = ? AND deleted_at IS NULL;`,
        [now, now, id]
      );

      const result = await txn.runAsync(
        `UPDATE notebooks
         SET deleted_at = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL;`,
        [now, now, id]
      );
      deleted = result.changes > 0;

      // Evita ponteiro órfão em last_notebook_id caso o caderno ativo tenha sido excluído.
      const fallback = await txn.getFirstAsync<{ id: string }>(
        `SELECT id FROM notebooks
         WHERE workspace_id = ? AND deleted_at IS NULL
         ORDER BY is_default DESC, created_at ASC
         LIMIT 1;`,
        [target.workspace_id]
      );

      await txn.runAsync(
        `UPDATE workspaces
         SET last_notebook_id = ?, updated_at = ?
         WHERE id = ? AND last_notebook_id = ? AND deleted_at IS NULL;`,
        [fallback?.id ?? null, now, target.workspace_id, id]
      );
    });

    return deleted;
  }
}

export class NoteRepository extends BaseRepository {
  async createNote(input: CreateNoteInput): Promise<Note> {
    await this.assertActiveNotebook(this.db, input.notebookId);

    const id = input.id?.trim() || this.nextId();
    const contentMarkdown = input.contentMarkdown ?? '';
    const title = input.title?.trim() || extractNoteTitle(contentMarkdown, 'Sem título');
    const now = this.nowIso();

    await this.db.runAsync(
      `INSERT INTO notes (
        id, notebook_id, title, content_markdown, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, NULL);`,
      [id, input.notebookId, title, contentMarkdown, now, now]
    );

    return {
      id,
      notebookId: input.notebookId,
      title,
      contentMarkdown,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
  }

  async getNoteById(id: string): Promise<Note | null> {
    const row = await this.db.getFirstAsync<NoteRow>(
      'SELECT * FROM notes WHERE id = ? AND deleted_at IS NULL;',
      [id]
    );
    return row ? mapNoteRow(row) : null;
  }

  async listByNotebook(notebookId: string, options?: ListNotesOptions): Promise<Note[]> {
    const rows = await this.db.getAllAsync<NoteRow>(
      `SELECT * FROM notes
       WHERE notebook_id = ? AND deleted_at IS NULL
       ORDER BY updated_at DESC, created_at DESC;`,
      [notebookId]
    );

    const notes = rows.map(mapNoteRow);
    const query = options?.search ? normalizeSearchText(options.search) : '';
    if (!query) {
      return notes;
    }

    return notes.filter(
      (note) =>
        normalizeSearchText(note.title).includes(query) ||
        normalizeSearchText(note.contentMarkdown).includes(query)
    );
  }

  async listRecentByWorkspace(workspaceId: string, limit = 10): Promise<Note[]> {
    const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.trunc(limit)) : 10;
    const rows = await this.db.getAllAsync<NoteRow>(
      `SELECT nt.*
       FROM notes nt
       INNER JOIN notebooks nb ON nb.id = nt.notebook_id
       WHERE nb.workspace_id = ?
         AND nb.deleted_at IS NULL
         AND nt.deleted_at IS NULL
       ORDER BY nt.updated_at DESC, nt.created_at DESC
       LIMIT ?;`,
      [workspaceId, safeLimit]
    );
    return rows.map(mapNoteRow);
  }

  async updateNote(id: string, input: UpdateNoteInput): Promise<Note | null> {
    const existing = await this.getNoteById(id);
    if (!existing) {
      return null;
    }

    const nextNotebookId = input.notebookId ?? existing.notebookId;
    if (nextNotebookId !== existing.notebookId) {
      await this.assertActiveNotebook(this.db, nextNotebookId);
    }

    const nextContent =
      input.contentMarkdown !== undefined ? input.contentMarkdown : existing.contentMarkdown;
    const nextTitle =
      input.title !== undefined
        ? input.title.trim() || extractNoteTitle(nextContent, 'Sem título')
        : existing.title;
    const now = this.nowIso();

    await this.db.runAsync(
      `UPDATE notes
       SET notebook_id = ?,
           title = ?,
           content_markdown = ?,
           updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [nextNotebookId, nextTitle, nextContent, now, id]
    );

    return this.getNoteById(id);
  }

  async softDeleteNote(id: string): Promise<boolean> {
    const now = this.nowIso();
    const result = await this.db.runAsync(
      `UPDATE notes
       SET deleted_at = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [now, now, id]
    );
    return result.changes > 0;
  }
}

export class PreferencesRepository extends BaseRepository {
  async getPreferences(): Promise<ReaderPreferences> {
    const existing = await this.db.getFirstAsync<ReaderPreferencesRow>(
      'SELECT * FROM reader_preferences WHERE id = ?;',
      [GLOBAL_PREFERENCES_ID]
    );
    if (existing) {
      return mapPreferencesRow(existing);
    }

    const now = this.nowIso();
    await this.db.runAsync(
      `INSERT OR IGNORE INTO reader_preferences (
        id, theme, navigation_mode, updated_at
      ) VALUES (?, 'light', 'vertical', ?);`,
      [GLOBAL_PREFERENCES_ID, now]
    );

    const created = await this.db.getFirstAsync<ReaderPreferencesRow>(
      'SELECT * FROM reader_preferences WHERE id = ?;',
      [GLOBAL_PREFERENCES_ID]
    );

    if (created) {
      return mapPreferencesRow(created);
    }

    return {
      id: GLOBAL_PREFERENCES_ID,
      theme: 'light',
      navigationMode: 'vertical',
      updatedAt: now,
    };
  }

  async updatePreferences(input: UpdateReaderPreferencesInput): Promise<ReaderPreferences> {
    if (input.theme !== undefined && !VALID_THEMES.has(input.theme)) {
      throw new Error(`Tema de leitura inválido: ${String(input.theme)}`);
    }
    if (input.navigationMode !== undefined && !VALID_NAVIGATION_MODES.has(input.navigationMode)) {
      throw new Error(`Modo de navegação inválido: ${String(input.navigationMode)}`);
    }

    const current = await this.getPreferences();
    const nextTheme = input.theme ?? current.theme;
    const nextMode = input.navigationMode ?? current.navigationMode;
    const now = this.nowIso();

    await this.db.runAsync(
      `UPDATE reader_preferences
       SET theme = ?, navigation_mode = ?, updated_at = ?
       WHERE id = ?;`,
      [nextTheme, nextMode, now, GLOBAL_PREFERENCES_ID]
    );

    return {
      id: GLOBAL_PREFERENCES_ID,
      theme: nextTheme,
      navigationMode: nextMode,
      updatedAt: now,
    };
  }
}
