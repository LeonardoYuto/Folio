import type { SqlExecutor } from './client';

export const SCHEMA_VERSION = 1;

export const CREATE_WORKSPACES_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  author TEXT NULL,
  file_uri TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  cover_code TEXT NOT NULL,
  cover_color TEXT NOT NULL,
  last_page INTEGER NOT NULL DEFAULT 1,
  total_pages INTEGER NOT NULL DEFAULT 0,
  last_notebook_id TEXT NULL,
  last_opened_at TEXT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL
);`;

export const CREATE_NOTEBOOKS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS notebooks (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);`;

export const CREATE_NOTES_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY NOT NULL,
  notebook_id TEXT NOT NULL,
  title TEXT NOT NULL,
  content_markdown TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL,
  FOREIGN KEY (notebook_id) REFERENCES notebooks(id)
);`;

export const CREATE_READER_PREFERENCES_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS reader_preferences (
  id TEXT PRIMARY KEY NOT NULL,
  theme TEXT NOT NULL DEFAULT 'light',
  navigation_mode TEXT NOT NULL DEFAULT 'vertical',
  updated_at TEXT NOT NULL
);`;

export const CREATE_INDEXES_SQL = [
  `CREATE INDEX IF NOT EXISTS idx_workspaces_active_recent
   ON workspaces (deleted_at, last_opened_at DESC, created_at DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_notebooks_workspace_active
   ON notebooks (workspace_id, deleted_at, is_default DESC, created_at ASC);`,
  `CREATE INDEX IF NOT EXISTS idx_notes_notebook_active
   ON notes (notebook_id, deleted_at, updated_at DESC, created_at DESC);`,
] as const;

export interface SchemaMigration {
  version: number;
  name: string;
  statements: readonly string[];
}

export const MIGRATIONS: readonly SchemaMigration[] = [
  {
    version: 1,
    name: 'initial_schema',
    statements: [
      CREATE_WORKSPACES_TABLE_SQL,
      CREATE_NOTEBOOKS_TABLE_SQL,
      CREATE_NOTES_TABLE_SQL,
      CREATE_READER_PREFERENCES_TABLE_SQL,
      ...CREATE_INDEXES_SQL,
    ],
  },
];

interface UserVersionRow {
  user_version: number;
}

/**
 * Lê a versão atual do esquema registrada em `PRAGMA user_version`.
 */
export async function getSchemaVersion(db: SqlExecutor): Promise<number> {
  const row = await db.getFirstAsync<UserVersionRow>('PRAGMA user_version;');
  return row?.user_version ?? 0;
}

/**
 * Executa de forma idempotente todas as migrações pendentes em ordem de versão.
 */
export async function runMigrations(db: SqlExecutor): Promise<void> {
  const currentVersion = await getSchemaVersion(db);
  const pending = MIGRATIONS.filter((migration) => migration.version > currentVersion).sort(
    (a, b) => a.version - b.version
  );

  if (pending.length === 0) {
    return;
  }

  for (const migration of pending) {
    await db.withExclusiveTransactionAsync(async (txn) => {
      for (const statement of migration.statements) {
        await txn.execAsync(statement);
      }
      await txn.execAsync(`PRAGMA user_version = ${migration.version};`);
    });
  }
}
