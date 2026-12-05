/// <reference types="jest" />

import type {
  CreateWorkspaceInput,
  CreateWorkspaceResult,
  Notebook,
  Workspace,
} from '@/domain/types';
import { deleteBookWorkspace } from '@/features/library/deleteBookService';
import { importBookFromDevice } from '@/features/library/importBookService';
import {
  deleteStoredPdf,
  importPdfToAppStorage,
  storedPdfExists,
  type PdfStorageAdapter,
  type StoredFileInfo,
} from '@/services/pdfStorage';
import { cleanPdfTitleFromFilename } from '@/utils/formatters';
import { generateCoverMeta } from '@/utils/markdownLinks';

function createFakeWorkspaceResult(input: CreateWorkspaceInput): CreateWorkspaceResult {
  const now = '2026-12-05T12:00:00.000Z';
  const id = input.id ?? 'ws-generated';
  const cover = generateCoverMeta(input.title);

  const workspace: Workspace = {
    id,
    title: input.title,
    author: input.author ?? null,
    fileUri: input.fileUri,
    fileSizeBytes: input.fileSizeBytes ?? 0,
    coverCode: input.coverCode ?? cover.coverCode,
    coverColor: input.coverColor ?? cover.coverColor,
    lastPage: input.lastPage ?? 1,
    totalPages: input.totalPages ?? 0,
    lastNotebookId: 'nb-default-1',
    lastOpenedAt: input.lastOpenedAt ?? null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  const defaultNotebook: Notebook = {
    id: 'nb-default-1',
    workspaceId: id,
    name: 'Geral',
    isDefault: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  return { workspace, defaultNotebook };
}

function createMemoryPdfAdapter(initialFiles: Record<string, number> = {}): {
  adapter: PdfStorageAdapter;
  files: Map<string, number>;
} {
  const files = new Map<string, number>(Object.entries(initialFiles));
  const booksDir = 'file:///app/documents/books';

  const adapter: PdfStorageAdapter = {
    async ensureBooksDirectory(): Promise<string> {
      return booksDir;
    },
    getBookFileUri(workspaceId: string): string {
      return `${booksDir}/${workspaceId}.pdf`;
    },
    async copyFile(sourceUri: string, destinationUri: string): Promise<void> {
      const size = files.get(sourceUri);
      if (size === undefined) {
        throw new Error(`Arquivo de origem ausente: ${sourceUri}`);
      }
      files.set(destinationUri, size);
    },
    async getFileInfo(fileUri: string): Promise<StoredFileInfo> {
      const size = files.get(fileUri);
      return size === undefined
        ? { exists: false, sizeBytes: 0 }
        : { exists: true, sizeBytes: size };
    },
    async deleteFile(fileUri: string): Promise<void> {
      files.delete(fileUri);
    },
  };

  return { adapter, files };
}

describe('importBookFromDevice', () => {
  it('importa PDF, copia para armazenamento interno, gera metadados de capa e cria workspace', async () => {
    const sourceUri = 'content://com.android.providers.downloads/document/ddia';
    const { adapter } = createMemoryPdfAdapter({ [sourceUri]: 2_457_600 });
    const createWorkspace = jest.fn(async (input: CreateWorkspaceInput) =>
      createFakeWorkspaceResult(input),
    );
    const deletePdf = jest.fn(async (fileUri: string) => deleteStoredPdf(fileUri, adapter));

    const result = await importBookFromDevice({
      uuid: () => 'ws-uuid-001',
      pickDocument: async () => ({
        canceled: false,
        assets: [
          {
            uri: sourceUri,
            name: 'Designing_Data-Intensive_Applications.pdf',
            size: 2_457_600,
          },
        ],
      }),
      importPdf: (src, id) => importPdfToAppStorage(src, id, adapter),
      deletePdf,
      createWorkspace,
    });

    const expectedTitle = cleanPdfTitleFromFilename('Designing_Data-Intensive_Applications.pdf');
    const expectedCover = generateCoverMeta(expectedTitle);
    const expectedDest = 'file:///app/documents/books/ws-uuid-001.pdf';

    expect(createWorkspace).toHaveBeenCalledTimes(1);
    expect(createWorkspace).toHaveBeenCalledWith({
      id: 'ws-uuid-001',
      title: expectedTitle,
      author: null,
      fileUri: expectedDest,
      fileSizeBytes: 2_457_600,
      coverCode: expectedCover.coverCode,
      coverColor: expectedCover.coverColor,
    });
    expect(deletePdf).not.toHaveBeenCalled();
    expect(result).not.toBeNull();
    expect(result?.workspace.id).toBe('ws-uuid-001');
    expect(result?.defaultNotebook.name).toBe('Geral');
    await expect(storedPdfExists(expectedDest, adapter)).resolves.toBe(true);
  });

  it('usa o tamanho informado pelo picker quando o storage retorna tamanho zero', async () => {
    const createWorkspace = jest.fn(async (input: CreateWorkspaceInput) =>
      createFakeWorkspaceResult(input),
    );

    const result = await importBookFromDevice({
      uuid: () => 'ws-size-fallback',
      pickDocument: async () => ({
        canceled: false,
        assets: [
          {
            uri: 'content://picker/book.pdf',
            name: 'Clean_Architecture.pdf',
            size: 912_345,
          },
        ],
      }),
      importPdf: async (_src, id) => ({
        fileUri: `file:///app/documents/books/${id}.pdf`,
        fileSizeBytes: 0,
      }),
      deletePdf: jest.fn(async () => undefined),
      createWorkspace,
    });

    expect(result?.workspace.fileSizeBytes).toBe(912_345);
    expect(result?.workspace.title).toBe('Clean Architecture');
  });

  it('retorna null quando o usuário cancela a seleção de documento', async () => {
    const importPdf = jest.fn();
    const deletePdf = jest.fn();
    const createWorkspace = jest.fn();

    const result = await importBookFromDevice({
      pickDocument: async () => ({
        canceled: true,
        assets: null,
      }),
      importPdf,
      deletePdf,
      createWorkspace,
      uuid: () => 'nao-deve-ser-usado',
    });

    expect(result).toBeNull();
    expect(importPdf).not.toHaveBeenCalled();
    expect(deletePdf).not.toHaveBeenCalled();
    expect(createWorkspace).not.toHaveBeenCalled();
  });

  it('rejeita seleção sem URI válida antes de copiar ou gravar no banco', async () => {
    const importPdf = jest.fn();
    const createWorkspace = jest.fn();

    await expect(
      importBookFromDevice({
        pickDocument: async () => ({
          canceled: false,
          assets: [{ uri: '   ', name: 'vazio.pdf' }],
        }),
        importPdf,
        createWorkspace,
      }),
    ).rejects.toThrow(/caminho acessível/i);

    expect(importPdf).not.toHaveBeenCalled();
    expect(createWorkspace).not.toHaveBeenCalled();
  });

  it('faz rollback físico apagando o PDF copiado quando createWorkspace falha', async () => {
    const sourceUri = 'content://picker/fail-sqlite';
    const { adapter } = createMemoryPdfAdapter({ [sourceUri]: 500_000 });
    const expectedDest = 'file:///app/documents/books/ws-rollback.pdf';

    const deletePdf = jest.fn(async (fileUri: string) => deleteStoredPdf(fileUri, adapter));
    const createWorkspace = jest.fn(async () => {
      throw new Error('Falha ao gravar workspace no banco');
    });

    await expect(
      importBookFromDevice({
        uuid: () => 'ws-rollback',
        pickDocument: async () => ({
          canceled: false,
          assets: [{ uri: sourceUri, name: 'Livro_Teste.pdf', size: 500_000 }],
        }),
        importPdf: (src, id) => importPdfToAppStorage(src, id, adapter),
        deletePdf,
        createWorkspace,
      }),
    ).rejects.toThrow('Falha ao gravar workspace no banco');

    expect(deletePdf).toHaveBeenCalledTimes(1);
    expect(deletePdf).toHaveBeenCalledWith(expectedDest);
    await expect(storedPdfExists(expectedDest, adapter)).resolves.toBe(false);
  });

  it('preserva o erro original de createWorkspace mesmo se a limpeza física falhar no rollback', async () => {
    const deletePdf = jest.fn(async () => {
      throw new Error('Erro secundário ao remover arquivo');
    });

    await expect(
      importBookFromDevice({
        uuid: () => 'ws-rollback-err',
        pickDocument: async () => ({
          canceled: false,
          assets: [{ uri: 'content://picker/1', name: 'Livro.pdf' }],
        }),
        importPdf: async (_src, id) => ({
          fileUri: `file:///app/documents/books/${id}.pdf`,
          fileSizeBytes: 1024,
        }),
        deletePdf,
        createWorkspace: async () => {
          throw new Error('Erro original do SQLite');
        },
      }),
    ).rejects.toThrow('Erro original do SQLite');

    expect(deletePdf).toHaveBeenCalledWith('file:///app/documents/books/ws-rollback-err.pdf');
  });
});

describe('deleteBookWorkspace', () => {
  it('aplica soft delete no workspace e remove o arquivo físico do PDF em seguida', async () => {
    const storedUri = 'file:///app/documents/books/ws-delete-01.pdf';
    const { adapter } = createMemoryPdfAdapter({ [storedUri]: 750_000 });
    const callOrder: string[] = [];

    const softDeleteWorkspace = jest.fn(async () => {
      callOrder.push('softDeleteWorkspace');
      return true;
    });
    const deletePdf = jest.fn(async (fileUri: string) => {
      callOrder.push('deletePdf');
      await deleteStoredPdf(fileUri, adapter);
    });

    const deleted = await deleteBookWorkspace(
      { id: 'ws-delete-01', fileUri: storedUri },
      { softDeleteWorkspace, deletePdf },
    );

    expect(deleted).toBe(true);
    expect(callOrder).toEqual(['softDeleteWorkspace', 'deletePdf']);
    expect(softDeleteWorkspace).toHaveBeenCalledWith('ws-delete-01');
    expect(deletePdf).toHaveBeenCalledWith(storedUri);
    await expect(storedPdfExists(storedUri, adapter)).resolves.toBe(false);
  });

  it('não remove arquivo físico quando softDeleteWorkspace retorna false', async () => {
    const storedUri = 'file:///app/documents/books/ws-missing.pdf';
    const { adapter } = createMemoryPdfAdapter({ [storedUri]: 1024 });
    const deletePdf = jest.fn(async (fileUri: string) => deleteStoredPdf(fileUri, adapter));

    const deleted = await deleteBookWorkspace(
      { id: 'ws-missing', fileUri: storedUri },
      {
        softDeleteWorkspace: async () => false,
        deletePdf,
      },
    );

    expect(deleted).toBe(false);
    expect(deletePdf).not.toHaveBeenCalled();
    await expect(storedPdfExists(storedUri, adapter)).resolves.toBe(true);
  });

  it('preserva o arquivo físico se softDeleteWorkspace lançar erro', async () => {
    const storedUri = 'file:///app/documents/books/ws-db-err.pdf';
    const { adapter } = createMemoryPdfAdapter({ [storedUri]: 2048 });
    const deletePdf = jest.fn(async (fileUri: string) => deleteStoredPdf(fileUri, adapter));

    await expect(
      deleteBookWorkspace(
        { id: 'ws-db-err', fileUri: storedUri },
        {
          softDeleteWorkspace: async () => {
            throw new Error('Falha ao excluir no banco');
          },
          deletePdf,
        },
      ),
    ).rejects.toThrow('Falha ao excluir no banco');

    expect(deletePdf).not.toHaveBeenCalled();
    await expect(storedPdfExists(storedUri, adapter)).resolves.toBe(true);
  });
});
