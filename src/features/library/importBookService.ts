import type { DocumentPickerResult } from 'expo-document-picker';

import type { CreateWorkspaceInput, CreateWorkspaceResult } from '../../domain/types';
import {
  deleteStoredPdf,
  importPdfToAppStorage,
  type StoredPdfResult,
} from '../../services/pdfStorage';
import { cleanPdfTitleFromFilename } from '../../utils/formatters';
import { generateCoverMeta } from '../../utils/markdownLinks';

export interface PickedPdfAsset {
  uri: string;
  name?: string | null;
  size?: number | null;
}

export type PickPdfResult =
  | { canceled: true; assets: null | PickedPdfAsset[] }
  | { canceled: false; assets: PickedPdfAsset[] };

export interface ImportBookDeps {
  pickDocument?: () => Promise<DocumentPickerResult | PickPdfResult>;
  importPdf?: (sourceUri: string, workspaceId: string) => Promise<StoredPdfResult>;
  deletePdf?: (fileUri: string) => Promise<void>;
  createWorkspace: (input: CreateWorkspaceInput) => Promise<CreateWorkspaceResult>;
  uuid?: () => string;
}

function generateDefaultUuid(): string {
  try {
    // Carrega expo-crypto sob demanda para permitir testes em Node puro com UUID injetado.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const expoCrypto = require('expo-crypto') as typeof import('expo-crypto');
    if (typeof expoCrypto.randomUUID === 'function') {
      return expoCrypto.randomUUID();
    }
  } catch {
    // Fallback para Web / Node 20+ quando expo-crypto não está disponível.
  }

  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }

  throw new Error('Não foi possível gerar um identificador único para o livro.');
}

async function pickPdfWithExpo(): Promise<DocumentPickerResult> {
  // Carrega expo-document-picker sob demanda para manter o serviço testável sem runtime nativo.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const DocumentPicker = require('expo-document-picker') as typeof import('expo-document-picker');
  return DocumentPicker.getDocumentAsync({
    type: 'application/pdf',
    copyToCacheDirectory: true,
    multiple: false,
  });
}

/**
 * Seleciona um PDF do dispositivo, copia para o armazenamento privado do Folio
 * e registra o workspace com caderno "Geral" inicial (com rollback físico se o banco falhar).
 */
export async function importBookFromDevice(
  deps: ImportBookDeps,
): Promise<CreateWorkspaceResult | null> {
  const pickDocument = deps.pickDocument ?? pickPdfWithExpo;
  const importPdf =
    deps.importPdf ??
    ((sourceUri: string, workspaceId: string) => importPdfToAppStorage(sourceUri, workspaceId));
  const deletePdf = deps.deletePdf ?? ((fileUri: string) => deleteStoredPdf(fileUri));
  const nextUuid = deps.uuid ?? generateDefaultUuid;

  const pickerResult = await pickDocument();
  if (pickerResult.canceled || !pickerResult.assets || pickerResult.assets.length === 0) {
    return null;
  }

  const asset = pickerResult.assets[0];
  const sourceUri = asset?.uri?.trim();
  if (!sourceUri) {
    throw new Error('O arquivo PDF selecionado não possui um caminho acessível.');
  }

  const workspaceId = nextUuid();
  const stored = await importPdf(sourceUri, workspaceId);

  const title = cleanPdfTitleFromFilename(asset.name);
  const { coverCode, coverColor } = generateCoverMeta(title);
  const assetSize =
    typeof asset.size === 'number' && Number.isFinite(asset.size) && asset.size > 0
      ? Math.trunc(asset.size)
      : 0;
  const fileSizeBytes = stored.fileSizeBytes > 0 ? stored.fileSizeBytes : assetSize;

  let created: CreateWorkspaceResult;
  try {
    created = await deps.createWorkspace({
      id: workspaceId,
      title,
      author: null,
      fileUri: stored.fileUri,
      fileSizeBytes,
      coverCode,
      coverColor,
    });
  } catch (error) {
    // Remove o arquivo recém-copiado se a gravação no SQLite falhar, evitando PDF órfão no aparelho.
    try {
      await deletePdf(stored.fileUri);
    } catch {
      // Preserva o erro original da criação do workspace para diagnóstico e feedback ao usuário.
    }
    throw error;
  }

  // Limpa a cópia temporária em cache criada pelo expo-document-picker após o import concluir com sucesso.
  if (
    !deps.pickDocument &&
    sourceUri !== stored.fileUri &&
    /^file:\/\/.*\/cache\//i.test(sourceUri)
  ) {
    void deleteStoredPdf(sourceUri).catch(() => {});
  }

  return created;
}
