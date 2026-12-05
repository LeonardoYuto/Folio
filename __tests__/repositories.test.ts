/// <reference types="jest" />
import type { SqlBindParams, SqlBindValue, SqlExecutor, SqlRunResult } from '../src/db/client';
import {
  DEFAULT_NOTEBOOK_NAME,
  NoteRepository,
  NotebookRepository,
  PreferencesRepository,
  WorkspaceRepository,
} from '../src/db/repositories';
import { SCHEMA_VERSION, getSchemaVersion, runMigrations } from '../src/db/schema';

interface NodeSqliteStatement {
  run(...params: unknown[]): { lastInsertRowid: number | bigint; changes: number | bigint };
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Record<string, unknown>[];
}

interface NodeSqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): NodeSqliteStatement;
  close(): void;
}

function toSqliteBinding(value: SqlBindValue): unknown {
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }
  return value;
}

function normalizeBindArgs(paramsOrFirst?: SqlBindParams | SqlBindValue, rest: SqlBindValue[] = []): unknown[] {
  if (paramsOrFirst === undefined) {
    return [];
  }
  if (Array.isArray(paramsOrFirst)) {
    return paramsOrFirst.map(toSqliteBinding);
  }
  if (
    typeof paramsOrFirst === 'object' &&
    paramsOrFirst !== null &&
    !(paramsOrFirst instanceof Uint8Array) &&
    !(paramsOrFirst instanceof ArrayBuffer)
  ) {
    const named: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(paramsOrFirst)) {
      named[key] = toSqliteBinding(val);
    }
    return [named];
  }
  return [toSqliteBinding(paramsOrFirst), ...rest.map(toSqliteBinding)];
}

function normalizeRow<T>(row: Record<string, unknown> | undefined): T | null {
  if (!row) {
    return null;
  }
  return Object.assign({}, row) as T;
}

/**
 * Cria um `SqlExecutor` em memória fiel apoiado pelo motor SQLite real do Node (`node:sqlite`),
 * sem depender do módulo nativo Android de `expo-sqlite`.
 */
function createInMemorySqliteExecutor(): { executor: SqlExecutor; close: () => void } {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require('node:sqlite') as {
    DatabaseSync: new (path: string) => NodeSqliteDatabase;
  };
  const nativeDb = new DatabaseSync(':memory:');
  nativeDb.exec('PRAGMA foreign_keys = ON;');

  let txDepth = 0;

  const executor: SqlExecutor = {
    async execAsync(source: string): Promise<void> {
      nativeDb.exec(source);
    },

    async runAsync(
      source: string,
      paramsOrFirst?: SqlBindParams | SqlBindValue,
      ...rest: SqlBindValue[]
    ): Promise<SqlRunResult> {
      const args = normalizeBindArgs(paramsOrFirst, rest);
      const res = nativeDb.prepare(source).run(...args);
      return {
        lastInsertRowId: Number(res.lastInsertRowid),
        changes: Number(res.changes),
      };
    },

    async getFirstAsync<T>(
      source: string,
      paramsOrFirst?: SqlBindParams | SqlBindValue,
      ...rest: SqlBindValue[]
    ): Promise<T | null> {
      const args = normalizeBindArgs(paramsOrFirst, rest);
      const row = nativeDb.prepare(source).get(...args);
      return normalizeRow<T>(row);
    },

    async getAllAsync<T>(
      source: string,
      paramsOrFirst?: SqlBindParams | SqlBindValue,
      ...rest: SqlBindValue[]
    ): Promise<T[]> {
      const args = normalizeBindArgs(paramsOrFirst, rest);
      const rows = nativeDb.prepare(source).all(...args);
      return rows.map((row) => Object.assign({}, row) as T);
    },

    async withExclusiveTransactionAsync(task: (txn: SqlExecutor) => Promise<void>): Promise<void> {
      const isNested = txDepth > 0;
      const savepoint = `sp_${txDepth}`;
      txDepth += 1;
      nativeDb.exec(isNested ? `SAVEPOINT ${savepoint};` : 'BEGIN IMMEDIATE;');
      try {
        await task(executor);
        nativeDb.exec(isNested ? `RELEASE SAVEPOINT ${savepoint};` : 'COMMIT;');
      } catch (error) {
        nativeDb.exec(isNested ? `ROLLBACK TO SAVEPOINT ${savepoint};` : 'ROLLBACK;');
        throw error;
      } finally {
        txDepth -= 1;
      }
    },
  };

  return {
    executor,
    close: () => nativeDb.close(),
  };
}

function createFakeClock(startIso = '2026-12-05T10:00:00.000Z'): () => string {
  let currentMs = Date.parse(startIso);
  return () => {
    const iso = new Date(currentMs).toISOString();
    currentMs += 1000;
    return iso;
  };
}

function createSequenceUuid(): () => string {
  let counter = 1;
  return () => {
    const hex = counter.toString(16).padStart(12, '0');
    counter += 1;
    return `00000000-0000-4000-8000-${hex}`;
  };
}

describe('Camada SQLite e Repositórios do Folio', () => {
  let db: SqlExecutor;
  let closeDb: () => void;
  let workspaceRepo: WorkspaceRepository;
  let notebookRepo: NotebookRepository;
  let noteRepo: NoteRepository;
  let preferencesRepo: PreferencesRepository;

  beforeEach(async () => {
    const instance = createInMemorySqliteExecutor();
    db = instance.executor;
    closeDb = instance.close;
    await runMigrations(db);

    const uuid = createSequenceUuid();
    const now = createFakeClock();
    workspaceRepo = new WorkspaceRepository(db, { uuid, now });
    notebookRepo = new NotebookRepository(db, { uuid, now });
    noteRepo = new NoteRepository(db, { uuid, now });
    preferencesRepo = new PreferencesRepository(db, { uuid, now });
  });

  afterEach(() => {
    closeDb();
  });

  describe('Migrações e Esquema', () => {
    it('cria as 4 tabelas e define PRAGMA user_version de forma idempotente', async () => {
      expect(await getSchemaVersion(db)).toBe(SCHEMA_VERSION);

      const tables = await db.getAllAsync<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name;"
      );
      expect(tables.map((t) => t.name)).toEqual([
        'notebooks',
        'notes',
        'reader_preferences',
        'workspaces',
      ]);

      await runMigrations(db);
      expect(await getSchemaVersion(db)).toBe(SCHEMA_VERSION);
    });
  });

  describe('WorkspaceRepository', () => {
    it('cria workspace e automaticamente o caderno "Geral" em transação vinculando last_notebook_id', async () => {
      const result = await workspaceRepo.createWorkspace({
        title: 'Designing Data-Intensive Applications',
        author: 'Martin Kleppmann',
        fileUri: 'file:///data/books/ddia.pdf',
        fileSizeBytes: 15_518_925,
        totalPages: 616,
      });

      expect(result.workspace.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(result.workspace.coverCode).toBe('DDIA');
      expect(result.workspace.lastPage).toBe(1);
      expect(result.workspace.totalPages).toBe(616);
      expect(result.workspace.lastNotebookId).toBe(result.defaultNotebook.id);
      expect(result.workspace.deletedAt).toBeNull();

      expect(result.defaultNotebook.name).toBe(DEFAULT_NOTEBOOK_NAME);
      expect(result.defaultNotebook.isDefault).toBe(true);
      expect(result.defaultNotebook.workspaceId).toBe(result.workspace.id);

      const notebooks = await notebookRepo.listByWorkspace(result.workspace.id);
      expect(notebooks).toHaveLength(1);
      expect(notebooks[0].id).toBe(result.defaultNotebook.id);
    });

    it('faz rollback transacional se falhar ao inserir o caderno padrão', async () => {
      const failingDb: SqlExecutor = {
        ...db,
        async withExclusiveTransactionAsync(task) {
          await db.withExclusiveTransactionAsync(async (txn) => {
            let insertCount = 0;
            const intercepted: SqlExecutor = {
              ...txn,
              async runAsync(source, params) {
                insertCount += 1;
                if (insertCount === 2) {
                  throw new Error('Falha simulada ao criar caderno Geral');
                }
                return txn.runAsync(source, params as SqlBindParams);
              },
            };
            await task(intercepted);
          });
        },
      };

      const failingRepo = new WorkspaceRepository(failingDb, {
        uuid: createSequenceUuid(),
        now: createFakeClock(),
      });

      await expect(
        failingRepo.createWorkspace({
          title: 'Livro Que Falha',
          fileUri: 'file:///data/books/fail.pdf',
        })
      ).rejects.toThrow('Falha simulada');

      expect(await workspaceRepo.listWorkspaces()).toHaveLength(0);
    });

    it('ordena a biblioteca por last_opened_at DESC, created_at DESC e busca por título', async () => {
      const { workspace: bookA } = await workspaceRepo.createWorkspace({
        title: 'Clean Architecture',
        fileUri: 'file:///books/a.pdf',
        totalPages: 400,
      });
      const { workspace: bookB } = await workspaceRepo.createWorkspace({
        title: 'Código Limpo',
        fileUri: 'file:///books/b.pdf',
        totalPages: 425,
      });
      const { workspace: bookC } = await workspaceRepo.createWorkspace({
        title: 'Sistemas Distribuídos',
        fileUri: 'file:///books/c.pdf',
        totalPages: 300,
      });

      // Sem abertura prévia, ordena por created_at DESC: C, B, A
      const initialList = await workspaceRepo.listWorkspaces();
      expect(initialList.map((w) => w.id)).toEqual([bookC.id, bookB.id, bookA.id]);

      // Lê o livro A por último (mais recente) e o livro B antes dele
      await workspaceRepo.updateReadingProgress(bookB.id, {
        lastPage: 50,
        lastOpenedAt: '2026-12-05T11:00:00.000Z',
      });
      await workspaceRepo.updateReadingProgress(bookA.id, {
        lastPage: 120,
        lastOpenedAt: '2026-12-05T12:00:00.000Z',
      });

      const afterReading = await workspaceRepo.listWorkspaces();
      expect(afterReading.map((w) => w.id)).toEqual([bookA.id, bookB.id, bookC.id]);
      expect(afterReading[0].lastPage).toBe(120);

      // Busca case/acento-insensível por título
      const searchPt = await workspaceRepo.listWorkspaces({ search: 'codigo' });
      expect(searchPt.map((w) => w.id)).toEqual([bookB.id]);

      const searchEn = await workspaceRepo.listWorkspaces({ search: 'CLEAN' });
      expect(searchEn.map((w) => w.id)).toEqual([bookA.id]);
    });

    it('limita lastPage entre 1 e totalPages ao atualizar progresso e atualiza metadados', async () => {
      const { workspace } = await workspaceRepo.createWorkspace({
        title: 'Domain-Driven Design',
        fileUri: 'file:///books/ddd.pdf',
        totalPages: 250,
      });

      const clampedHigh = await workspaceRepo.updateReadingProgress(workspace.id, {
        lastPage: 999,
      });
      expect(clampedHigh?.lastPage).toBe(250);

      const clampedLow = await workspaceRepo.updateReadingProgress(workspace.id, {
        lastPage: -10,
      });
      expect(clampedLow?.lastPage).toBe(1);

      const updatedMeta = await workspaceRepo.updateWorkspace(workspace.id, {
        title: 'DDD — Eric Evans',
        author: 'Eric Evans',
      });
      expect(updatedMeta?.title).toBe('DDD — Eric Evans');
      expect(updatedMeta?.author).toBe('Eric Evans');
    });

    it('aplica soft delete em cascata no workspace, cadernos e notas em transação', async () => {
      const { workspace: ws1, defaultNotebook: nb1 } = await workspaceRepo.createWorkspace({
        title: 'Livro 1',
        fileUri: 'file:///books/1.pdf',
      });
      const nb1Extra = await notebookRepo.createNotebook({
        workspaceId: ws1.id,
        name: 'Resumo',
      });
      const note1 = await noteRepo.createNote({
        notebookId: nb1.id,
        contentMarkdown: '# Nota 1\nVeja [Pág. 10](pdf://page/10)',
      });
      const note2 = await noteRepo.createNote({
        notebookId: nb1Extra.id,
        contentMarkdown: '# Nota 2',
      });

      const { workspace: ws2, defaultNotebook: nb2 } = await workspaceRepo.createWorkspace({
        title: 'Livro 2',
        fileUri: 'file:///books/2.pdf',
      });
      const noteOther = await noteRepo.createNote({
        notebookId: nb2.id,
        contentMarkdown: '# Nota intacta',
      });

      expect(await workspaceRepo.softDeleteWorkspace(ws1.id)).toBe(true);
      expect(await workspaceRepo.softDeleteWorkspace(ws1.id)).toBe(false);

      expect(await workspaceRepo.getWorkspaceById(ws1.id)).toBeNull();
      expect(await notebookRepo.getNotebookById(nb1.id)).toBeNull();
      expect(await notebookRepo.getNotebookById(nb1Extra.id)).toBeNull();
      expect(await noteRepo.getNoteById(note1.id)).toBeNull();
      expect(await noteRepo.getNoteById(note2.id)).toBeNull();

      // Verifica persistência lógica (deleted_at preenchido no banco) para futuro sync
      const rawWs = await db.getFirstAsync<{ deleted_at: string | null }>(
        'SELECT deleted_at FROM workspaces WHERE id = ?;',
        [ws1.id]
      );
      const rawNote = await db.getFirstAsync<{ deleted_at: string | null }>(
        'SELECT deleted_at FROM notes WHERE id = ?;',
        [note1.id]
      );
      expect(rawWs?.deleted_at).not.toBeNull();
      expect(rawNote?.deleted_at).not.toBeNull();

      // Outro workspace permanece intacto
      expect((await workspaceRepo.listWorkspaces()).map((w) => w.id)).toEqual([ws2.id]);
      expect(await noteRepo.getNoteById(noteOther.id)).not.toBeNull();
    });
  });

  describe('NotebookRepository', () => {
    it('cria, renomeia, contabiliza notas e aplica soft delete em cascata ajustando last_notebook_id', async () => {
      const { workspace, defaultNotebook } = await workspaceRepo.createWorkspace({
        title: 'Engenharia de Software Moderna',
        fileUri: 'file:///books/esm.pdf',
      });

      const nb2 = await notebookRepo.createNotebook({
        workspaceId: workspace.id,
        name: 'Capítulos 1 a 5',
      });

      await noteRepo.createNote({
        notebookId: nb2.id,
        contentMarkdown: '# Arquitetura',
      });
      const noteInDefault = await noteRepo.createNote({
        notebookId: defaultNotebook.id,
        contentMarkdown: '# Geral 1',
      });

      await workspaceRepo.updateWorkspace(workspace.id, { lastNotebookId: nb2.id });

      const listed = await notebookRepo.listByWorkspace(workspace.id);
      expect(listed.map((nb) => [nb.name, nb.noteCount])).toEqual([
        ['Geral', 1],
        ['Capítulos 1 a 5', 1],
      ]);

      const renamed = await notebookRepo.renameNotebook(defaultNotebook.id, 'Anotações Gerais');
      expect(renamed?.name).toBe('Anotações Gerais');

      // Excluir nb2 deve apagar suas notas e apontar last_notebook_id de volta ao caderno ativo
      expect(await notebookRepo.softDeleteNotebook(nb2.id)).toBe(true);
      expect(await notebookRepo.softDeleteNotebook(nb2.id)).toBe(false);
      expect(await noteRepo.listByNotebook(nb2.id)).toHaveLength(0);

      const refreshedWs = await workspaceRepo.getWorkspaceById(workspace.id);
      expect(refreshedWs?.lastNotebookId).toBe(defaultNotebook.id);

      const remainingList = await notebookRepo.listByWorkspace(workspace.id);
      expect(remainingList).toHaveLength(1);
      expect(await noteRepo.getNoteById(noteInDefault.id)).not.toBeNull();
    });
  });

  describe('NoteRepository', () => {
    it('extrai título automático, busca por texto e executa soft delete individual', async () => {
      const { workspace, defaultNotebook } = await workspaceRepo.createWorkspace({
        title: 'SICP',
        fileUri: 'file:///books/sicp.pdf',
      });

      const n1 = await noteRepo.createNote({
        notebookId: defaultNotebook.id,
        contentMarkdown: '# Abstração de Dados\nVeja [Pág. 83](pdf://page/83)',
      });
      expect(n1.title).toBe('Abstração de Dados');

      const n2 = await noteRepo.createNote({
        notebookId: defaultNotebook.id,
        title: 'Recursão em cauda',
        contentMarkdown: 'Comparação com processo iterativo na [Pág. 35](pdf://page/35).',
      });

      // Atualiza n1 para garantir que passe a ser a mais recente
      const n1Updated = await noteRepo.updateNote(n1.id, {
        contentMarkdown: '# Abstração de Dados\nAtualizado com [Pág. 90](pdf://page/90)',
      });
      expect(n1Updated?.contentMarkdown).toContain('pdf://page/90');

      const allNotes = await noteRepo.listByNotebook(defaultNotebook.id);
      expect(allNotes.map((n) => n.id)).toEqual([n1.id, n2.id]);

      const filtered = await noteRepo.listByNotebook(defaultNotebook.id, { search: 'iterativo' });
      expect(filtered.map((n) => n.id)).toEqual([n2.id]);

      const recentWorkspaceNotes = await noteRepo.listRecentByWorkspace(workspace.id, 5);
      expect(recentWorkspaceNotes.map((n) => n.id)).toEqual([n1.id, n2.id]);

      expect(await noteRepo.softDeleteNote(n2.id)).toBe(true);
      expect(await noteRepo.getNoteById(n2.id)).toBeNull();
      expect(await noteRepo.listByNotebook(defaultNotebook.id)).toHaveLength(1);
    });
  });

  describe('PreferencesRepository', () => {
    it('inicializa linha global com padrões light e vertical e persiste alterações', async () => {
      const initial = await preferencesRepo.getPreferences();
      expect(initial.id).toBe('global');
      expect(initial.theme).toBe('light');
      expect(initial.navigationMode).toBe('vertical');

      const afterTheme = await preferencesRepo.updatePreferences({ theme: 'sepia' });
      expect(afterTheme.theme).toBe('sepia');
      expect(afterTheme.navigationMode).toBe('vertical');

      const afterMode = await preferencesRepo.updatePreferences({
        theme: 'dark',
        navigationMode: 'horizontal',
      });
      expect(afterMode.theme).toBe('dark');
      expect(afterMode.navigationMode).toBe('horizontal');

      const persisted = await preferencesRepo.getPreferences();
      expect(persisted.theme).toBe('dark');
      expect(persisted.navigationMode).toBe('horizontal');
    });
  });
});
