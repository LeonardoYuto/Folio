export const PDF_BOOKS_DIRECTORY_NAME = 'books';

export interface StoredFileInfo {
  exists: boolean;
  sizeBytes: number;
}

export interface StoredPdfResult {
  fileUri: string;
  fileSizeBytes: number;
}

/**
 * Contrato de sistema de arquivos para o armazenamento offline de PDFs.
 * Permite injetar um adapter em memória em testes unitários sem runtime nativo.
 */
export interface PdfStorageAdapter {
  ensureBooksDirectory(): Promise<string>;
  getBookFileUri(workspaceId: string): string;
  copyFile(sourceUri: string, destinationUri: string): Promise<void>;
  getFileInfo(fileUri: string): Promise<StoredFileInfo>;
  deleteFile(fileUri: string): Promise<void>;
}

type ExpoFileSystemModule = typeof import('expo-file-system');

function getExpoFileSystem(): ExpoFileSystemModule {
  // Carregamento sob demanda evita inicializar módulos nativos do Expo ao testar em Node com adapter fake.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-file-system') as ExpoFileSystemModule;
}

function validateWorkspaceId(workspaceId: string): string {
  const normalized = workspaceId.trim();
  if (!normalized) {
    throw new Error('O identificador do workspace é obrigatório para armazenar o PDF.');
  }
  if (/[/\\]/.test(normalized) || normalized.includes('..')) {
    throw new Error(`Identificador de workspace inválido para caminho de arquivo: "${workspaceId}".`);
  }
  return normalized;
}

function validateSourceUri(sourceUri: string): string {
  const normalized = sourceUri.trim();
  if (!normalized) {
    throw new Error('A URI de origem do PDF é obrigatória para importação.');
  }
  return normalized;
}

/**
 * Implementação padrão usando a API moderna de `expo-file-system` (`Paths.document`, `Directory`, `File`).
 */
export const expoPdfStorage: PdfStorageAdapter = {
  async ensureBooksDirectory(): Promise<string> {
    const { Directory, Paths } = getExpoFileSystem();
    const booksDir = new Directory(Paths.document, PDF_BOOKS_DIRECTORY_NAME);
    if (!booksDir.exists) {
      booksDir.create({ intermediates: true, idempotent: true });
    }
    return booksDir.uri;
  },

  getBookFileUri(workspaceId: string): string {
    const safeWorkspaceId = validateWorkspaceId(workspaceId);
    const { Directory, File, Paths } = getExpoFileSystem();
    const booksDir = new Directory(Paths.document, PDF_BOOKS_DIRECTORY_NAME);
    const destinationFile = new File(booksDir, `${safeWorkspaceId}.pdf`);
    return destinationFile.uri;
  },

  async copyFile(sourceUri: string, destinationUri: string): Promise<void> {
    const { File } = getExpoFileSystem();
    const sourceFile = new File(sourceUri);
    const destinationFile = new File(destinationUri);
    await sourceFile.copy(destinationFile, { overwrite: true });
  },

  async getFileInfo(fileUri: string): Promise<StoredFileInfo> {
    const { File } = getExpoFileSystem();
    const targetFile = new File(fileUri);
    const exists = Boolean(targetFile.exists);
    const sizeBytes =
      exists && typeof targetFile.size === 'number' && Number.isFinite(targetFile.size)
        ? targetFile.size
        : 0;
    return { exists, sizeBytes };
  },

  async deleteFile(fileUri: string): Promise<void> {
    const { File } = getExpoFileSystem();
    const targetFile = new File(fileUri);
    if (targetFile.exists) {
      targetFile.delete();
    }
  },
};

async function cleanupPartialPdf(fileUri: string, adapter: PdfStorageAdapter): Promise<void> {
  try {
    await deleteStoredPdf(fileUri, adapter);
  } catch {
    // Preserva o erro original da importação caso a limpeza secundária também falhe.
  }
}

/**
 * Copia o PDF selecionado (`content://` ou `file://`) para `books/<workspaceId>.pdf` dentro do
 * armazenamento privado do aplicativo (Invariante #1) e garante limpeza se qualquer etapa falhar.
 */
export async function importPdfToAppStorage(
  sourceUri: string,
  workspaceId: string,
  adapter: PdfStorageAdapter = expoPdfStorage,
): Promise<StoredPdfResult> {
  const normalizedSourceUri = validateSourceUri(sourceUri);
  const safeWorkspaceId = validateWorkspaceId(workspaceId);

  await adapter.ensureBooksDirectory();
  const destinationUri = adapter.getBookFileUri(safeWorkspaceId);

  // Evita que uma cópia sobre o próprio destino apague o arquivo original antes da leitura.
  if (normalizedSourceUri === destinationUri) {
    const existingInfo = await adapter.getFileInfo(destinationUri);
    if (!existingInfo.exists) {
      throw new Error(`Arquivo PDF não encontrado no caminho esperado: "${destinationUri}".`);
    }
    return {
      fileUri: destinationUri,
      fileSizeBytes: existingInfo.sizeBytes,
    };
  }

  try {
    await adapter.copyFile(normalizedSourceUri, destinationUri);

    const copiedInfo = await adapter.getFileInfo(destinationUri);
    if (!copiedInfo.exists) {
      throw new Error('O arquivo PDF copiado não foi encontrado após a importação.');
    }

    return {
      fileUri: destinationUri,
      fileSizeBytes: copiedInfo.sizeBytes,
    };
  } catch (error) {
    await cleanupPartialPdf(destinationUri, adapter);
    throw error;
  }
}

/**
 * Remove fisicamente a cópia local do PDF de forma idempotente (não falha se já não existir).
 */
export async function deleteStoredPdf(
  fileUri: string,
  adapter: PdfStorageAdapter = expoPdfStorage,
): Promise<void> {
  const normalizedUri = fileUri.trim();
  if (!normalizedUri) {
    return;
  }

  const info = await adapter.getFileInfo(normalizedUri);
  if (!info.exists) {
    return;
  }

  await adapter.deleteFile(normalizedUri);
}

/**
 * Verifica se a cópia local do PDF existe no armazenamento do aplicativo.
 */
export async function storedPdfExists(
  fileUri: string,
  adapter: PdfStorageAdapter = expoPdfStorage,
): Promise<boolean> {
  const normalizedUri = fileUri.trim();
  if (!normalizedUri) {
    return false;
  }

  const info = await adapter.getFileInfo(normalizedUri);
  return Boolean(info.exists);
}
