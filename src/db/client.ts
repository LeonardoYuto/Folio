import { runMigrations } from './schema';

export type SqlBindValue = string | number | null | boolean | Uint8Array | ArrayBuffer;

export type SqlBindParams = Record<string, SqlBindValue> | SqlBindValue[];

export interface SqlRunResult {
  lastInsertRowId: number;
  changes: number;
}

/**
 * Abstração mínima compatível com `SQLiteDatabase` e `Transaction` do `expo-sqlite`,
 * permitindo execução real no Android e testes unitários fiéis em memória no Node.
 */
export interface SqlExecutor {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SqlBindParams): Promise<SqlRunResult>;
  runAsync(source: string, ...params: SqlBindValue[]): Promise<SqlRunResult>;
  getFirstAsync<T>(source: string, params: SqlBindParams): Promise<T | null>;
  getFirstAsync<T>(source: string, ...params: SqlBindValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, params: SqlBindParams): Promise<T[]>;
  getAllAsync<T>(source: string, ...params: SqlBindValue[]): Promise<T[]>;
  withExclusiveTransactionAsync(task: (txn: SqlExecutor) => Promise<void>): Promise<void>;
}

export const FOLIO_DB_NAME = 'folio.db';

/**
 * Abre o banco SQLite local do Folio, habilita WAL e chaves estrangeiras,
 * e aplica migrações pendentes de esquema.
 */
export async function openFolioDatabase(databaseName = FOLIO_DB_NAME): Promise<SqlExecutor> {
  // Importação dinâmica evita que suítes Node/Jest carreguem expo-sqlite sem runtime nativo.
  const SQLite = await import('expo-sqlite');
  const db = await SQLite.openDatabaseAsync(databaseName);
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await runMigrations(db);
  return db;
}
