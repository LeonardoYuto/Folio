/// <reference types="jest" />

import {
  deleteStoredPdf,
  importPdfToAppStorage,
  storedPdfExists,
  type PdfStorageAdapter,
  type StoredFileInfo,
} from '@/services/pdfStorage';
import {
  libraryRoute,
  notebookRoute,
  noteRoute,
  parsePositivePageParam,
  readerRoute,
  unwrapRouteParam,
  workspaceRoute,
} from '@/navigation/routes';

interface InMemoryPdfStorageOptions {
  initialFiles?: Record<string, number>;
  booksDirUri?: string;
  failEnsureDir?: Error;
  failCopyWithPartialBytes?: number;
  failCopyError?: Error;
  skipWriteOnCopy?: boolean;
  failDeleteError?: Error;
}

class InMemoryPdfStorageAdapter implements PdfStorageAdapter {
  readonly files = new Map<string, number>();
  readonly booksDirUri: string;
  ensureBooksDirectoryCalls = 0;
  copyCalls: { sourceUri: string; destinationUri: string }[] = [];
  deleteCalls: string[] = [];

  private readonly failEnsureDir?: Error;
  private readonly failCopyWithPartialBytes?: number;
  private readonly failCopyError?: Error;
  private readonly skipWriteOnCopy: boolean;
  private readonly failDeleteError?: Error;

  constructor(options: InMemoryPdfStorageOptions = {}) {
    this.booksDirUri = options.booksDirUri ?? 'file:///data/user/0/com.leonardopydev.folio/files/books';
    this.failEnsureDir = options.failEnsureDir;
    this.failCopyWithPartialBytes = options.failCopyWithPartialBytes;
    this.failCopyError = options.failCopyError;
    this.skipWriteOnCopy = options.skipWriteOnCopy ?? false;
    this.failDeleteError = options.failDeleteError;

    for (const [uri, sizeBytes] of Object.entries(options.initialFiles ?? {})) {
      this.files.set(uri, sizeBytes);
    }
  }

  async ensureBooksDirectory(): Promise<string> {
    this.ensureBooksDirectoryCalls += 1;
    if (this.failEnsureDir) {
      throw this.failEnsureDir;
    }
    return this.booksDirUri;
  }

  getBookFileUri(workspaceId: string): string {
    return `${this.booksDirUri}/${workspaceId}.pdf`;
  }

  async copyFile(sourceUri: string, destinationUri: string): Promise<void> {
    this.copyCalls.push({ sourceUri, destinationUri });

    if (this.failCopyWithPartialBytes !== undefined) {
      this.files.set(destinationUri, this.failCopyWithPartialBytes);
      throw this.failCopyError ?? new Error('Erro de E/S durante a cópia do PDF.');
    }

    if (this.failCopyError) {
      throw this.failCopyError;
    }

    const sourceSize = this.files.get(sourceUri);
    if (sourceSize === undefined) {
      throw new Error(`Arquivo de origem ausente: ${sourceUri}`);
    }

    if (!this.skipWriteOnCopy) {
      this.files.set(destinationUri, sourceSize);
    }
  }

  async getFileInfo(fileUri: string): Promise<StoredFileInfo> {
    const size = this.files.get(fileUri);
    return size === undefined ? { exists: false, sizeBytes: 0 } : { exists: true, sizeBytes: size };
  }

  async deleteFile(fileUri: string): Promise<void> {
    this.deleteCalls.push(fileUri);
    if (this.failDeleteError) {
      throw this.failDeleteError;
    }
    this.files.delete(fileUri);
  }
}

describe('pdfStorage', () => {
  it('copia um PDF de content:// para books/<workspaceId>.pdf e retorna metadados', async () => {
    const sourceUri = 'content://com.android.providers.downloads.documents/document/42';
    const adapter = new InMemoryPdfStorageAdapter({
      initialFiles: { [sourceUri]: 1_548_288 },
    });

    const result = await importPdfToAppStorage(sourceUri, 'ws-ddia-01', adapter);

    expect(adapter.ensureBooksDirectoryCalls).toBe(1);
    expect(adapter.copyCalls).toEqual([
      {
        sourceUri,
        destinationUri: 'file:///data/user/0/com.leonardopydev.folio/files/books/ws-ddia-01.pdf',
      },
    ]);
    expect(result).toEqual({
      fileUri: 'file:///data/user/0/com.leonardopydev.folio/files/books/ws-ddia-01.pdf',
      fileSizeBytes: 1_548_288,
    });
    await expect(storedPdfExists(result.fileUri, adapter)).resolves.toBe(true);
  });

  it('preserva o arquivo quando sourceUri já aponta para o destino interno', async () => {
    const existingDest = 'file:///data/user/0/com.leonardopydev.folio/files/books/ws-same.pdf';
    const adapter = new InMemoryPdfStorageAdapter({
      initialFiles: { [existingDest]: 2048 },
    });

    const result = await importPdfToAppStorage(existingDest, 'ws-same', adapter);

    expect(adapter.copyCalls).toHaveLength(0);
    expect(result).toEqual({
      fileUri: existingDest,
      fileSizeBytes: 2048,
    });
  });

  it('limpa arquivo parcial quando a cópia falha após escrever bytes parciais', async () => {
    const sourceUri = 'content://media/external/file/99';
    const adapter = new InMemoryPdfStorageAdapter({
      initialFiles: { [sourceUri]: 500_000 },
      failCopyWithPartialBytes: 12_345,
      failCopyError: new Error('Espaço insuficiente em disco'),
    });

    await expect(importPdfToAppStorage(sourceUri, 'ws-partial', adapter)).rejects.toThrow(
      'Espaço insuficiente em disco',
    );

    const expectedDest = 'file:///data/user/0/com.leonardopydev.folio/files/books/ws-partial.pdf';
    expect(adapter.deleteCalls).toEqual([expectedDest]);
    await expect(storedPdfExists(expectedDest, adapter)).resolves.toBe(false);
  });

  it('falha e executa limpeza quando o arquivo copiado não existe após copyFile', async () => {
    const sourceUri = 'file:///cache/book.pdf';
    const adapter = new InMemoryPdfStorageAdapter({
      initialFiles: { [sourceUri]: 4096 },
      skipWriteOnCopy: true,
    });

    await expect(importPdfToAppStorage(sourceUri, 'ws-missing-after-copy', adapter)).rejects.toThrow(
      /não foi encontrado/i,
    );

    const expectedDest =
      'file:///data/user/0/com.leonardopydev.folio/files/books/ws-missing-after-copy.pdf';
    await expect(storedPdfExists(expectedDest, adapter)).resolves.toBe(false);
  });

  it('preserva o erro original da importação mesmo se a limpeza secundária falhar', async () => {
    const sourceUri = 'content://provider/doc/7';
    const adapter = new InMemoryPdfStorageAdapter({
      initialFiles: { [sourceUri]: 1024 },
      failCopyWithPartialBytes: 64,
      failCopyError: new Error('Permissão revogada durante leitura'),
      failDeleteError: new Error('Falha secundária ao limpar'),
    });

    await expect(importPdfToAppStorage(sourceUri, 'ws-cleanup-err', adapter)).rejects.toThrow(
      'Permissão revogada durante leitura',
    );
  });

  it('rejeita sourceUri vazio ou workspaceId inválido com path traversal', async () => {
    const adapter = new InMemoryPdfStorageAdapter();

    await expect(importPdfToAppStorage('   ', 'ws-1', adapter)).rejects.toThrow();
    await expect(importPdfToAppStorage('file:///a.pdf', '  ', adapter)).rejects.toThrow();
    await expect(importPdfToAppStorage('file:///a.pdf', '../evil', adapter)).rejects.toThrow();
    await expect(importPdfToAppStorage('file:///a.pdf', 'nested/id', adapter)).rejects.toThrow();
  });

  it('remove arquivo existente e mantém deleteStoredPdf idempotente para ausentes', async () => {
    const storedUri = 'file:///data/user/0/com.leonardopydev.folio/files/books/ws-delete.pdf';
    const adapter = new InMemoryPdfStorageAdapter({
      initialFiles: { [storedUri]: 8192 },
    });

    await expect(storedPdfExists(storedUri, adapter)).resolves.toBe(true);
    await deleteStoredPdf(storedUri, adapter);
    await expect(storedPdfExists(storedUri, adapter)).resolves.toBe(false);
    expect(adapter.deleteCalls).toEqual([storedUri]);

    // Segunda chamada e URI inexistente/vazia não devem lançar erro nem chamar deleteFile novamente.
    await expect(deleteStoredPdf(storedUri, adapter)).resolves.toBeUndefined();
    await expect(deleteStoredPdf('file:///books/nao-existe.pdf', adapter)).resolves.toBeUndefined();
    await expect(deleteStoredPdf('   ', adapter)).resolves.toBeUndefined();
    expect(adapter.deleteCalls).toEqual([storedUri]);
    await expect(storedPdfExists('', adapter)).resolves.toBe(false);
  });

  it('integra corretamente com a API moderna de expo-file-system (Paths, Directory, File)', async () => {
    const createdDirs: { uri: string; options: unknown }[] = [];
    const copiedFiles: { from: string; to: string; options: unknown }[] = [];
    const deletedFiles: string[] = [];
    const virtualFs = new Map<string, { isDir: boolean; size: number }>([
      ['file:///app/documents', { isDir: true, size: 0 }],
      ['content://picker/123', { isDir: false, size: 98_765 }],
    ]);

    jest.resetModules();
    jest.doMock('expo-file-system', () => {
      function joinMockUri(...uris: (string | { uri: string })[]): string {
        const parts = uris.map((item) => (typeof item === 'string' ? item : item.uri));
        if (parts.length === 1) {
          return parts[0];
        }
        const [base, ...rest] = parts;
        const normalizedBase = base.replace(/\/+$/, '');
        const normalizedRest = rest.map((segment) => segment.replace(/^\/+|\/+$/g, ''));
        return [normalizedBase, ...normalizedRest].filter(Boolean).join('/');
      }

      class MockDirectory {
        readonly uri: string;
        constructor(...uris: (string | { uri: string })[]) {
          this.uri = joinMockUri(...uris);
        }
        get exists(): boolean {
          return Boolean(virtualFs.get(this.uri)?.isDir);
        }
        create(options?: unknown): void {
          createdDirs.push({ uri: this.uri, options });
          virtualFs.set(this.uri, { isDir: true, size: 0 });
        }
      }

      class MockFile {
        readonly uri: string;
        constructor(...uris: (string | { uri: string })[]) {
          this.uri = joinMockUri(...uris);
        }
        get exists(): boolean {
          const entry = virtualFs.get(this.uri);
          return Boolean(entry && !entry.isDir);
        }
        get size(): number {
          return virtualFs.get(this.uri)?.size ?? 0;
        }
        async copy(destination: MockFile, options?: unknown): Promise<void> {
          copiedFiles.push({ from: this.uri, to: destination.uri, options });
          const src = virtualFs.get(this.uri);
          if (!src) {
            throw new Error('Source missing');
          }
          virtualFs.set(destination.uri, { isDir: false, size: src.size });
        }
        delete(): void {
          deletedFiles.push(this.uri);
          virtualFs.delete(this.uri);
        }
      }

      return {
        Paths: {
          document: new MockDirectory('file:///app/documents'),
        },
        Directory: MockDirectory,
        File: MockFile,
      };
    });

    try {
      const storage = await import('@/services/pdfStorage');
      const imported = await storage.importPdfToAppStorage('content://picker/123', 'ws-expo');

      expect(createdDirs).toEqual([
        {
          uri: 'file:///app/documents/books',
          options: { intermediates: true, idempotent: true },
        },
      ]);
      expect(copiedFiles).toEqual([
        {
          from: 'content://picker/123',
          to: 'file:///app/documents/books/ws-expo.pdf',
          options: { overwrite: true },
        },
      ]);
      expect(imported).toEqual({
        fileUri: 'file:///app/documents/books/ws-expo.pdf',
        fileSizeBytes: 98_765,
      });
      await expect(storage.storedPdfExists(imported.fileUri)).resolves.toBe(true);

      await storage.deleteStoredPdf(imported.fileUri);
      expect(deletedFiles).toEqual(['file:///app/documents/books/ws-expo.pdf']);
      await expect(storage.storedPdfExists(imported.fileUri)).resolves.toBe(false);
    } finally {
      jest.dontMock('expo-file-system');
      jest.resetModules();
    }
  });
});

describe('navigation routes', () => {
  it('constrói rotas principais com tipos corretos', () => {
    expect(libraryRoute()).toBe('/');
    expect(workspaceRoute('ws-123')).toBe('/workspace/ws-123');
    expect(notebookRoute('nb-456')).toBe('/notebook/nb-456');
  });

  it('constrói readerRoute com página opcional', () => {
    expect(readerRoute('ws-123')).toBe('/reader/ws-123');
    expect(readerRoute('ws-123', 42)).toBe('/reader/ws-123?page=42');
  });

  it('constrói noteRoute sem parâmetros e com contexto completo', () => {
    expect(noteRoute('note-1')).toBe('/note/note-1');
    expect(noteRoute('note-1', {})).toBe('/note/note-1');
    expect(noteRoute('note-1', { source: 'notebook', notebookId: 'nb-1' })).toBe(
      '/note/note-1?source=notebook&notebookId=nb-1',
    );
    expect(
      noteRoute('note-2', {
        source: 'reader',
        page: 142,
        workspaceId: 'ws-9',
        notebookId: 'nb-3',
      }),
    ).toBe('/note/note-2?source=reader&page=142&workspaceId=ws-9&notebookId=nb-3');
  });

  it('codifica caracteres especiais nos segmentos e valida entradas inválidas', () => {
    expect(workspaceRoute('livro teste/1')).toBe('/workspace/livro%20teste%2F1');

    expect(() => workspaceRoute('')).toThrow();
    expect(() => notebookRoute('   ')).toThrow();
    expect(() => readerRoute('ws-1', 0)).toThrow();
    expect(() => readerRoute('ws-1', -4)).toThrow();
    expect(() => readerRoute('ws-1', 2.5)).toThrow();
    expect(() => noteRoute('n-1', { page: 0 })).toThrow();
  });

  it('normaliza parâmetros recebidos de useLocalSearchParams', () => {
    expect(unwrapRouteParam('ws-1')).toBe('ws-1');
    expect(unwrapRouteParam(['ws-2', 'ws-3'])).toBe('ws-2');
    expect(unwrapRouteParam('   ')).toBeUndefined();
    expect(unwrapRouteParam(undefined)).toBeUndefined();

    expect(parsePositivePageParam('142')).toBe(142);
    expect(parsePositivePageParam(['7', '9'])).toBe(7);
    expect(parsePositivePageParam('0')).toBeUndefined();
    expect(parsePositivePageParam('-5')).toBeUndefined();
    expect(parsePositivePageParam('12abc')).toBeUndefined();
    expect(parsePositivePageParam('3.14')).toBeUndefined();
    expect(parsePositivePageParam(undefined)).toBeUndefined();
  });
});
