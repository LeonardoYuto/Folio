import type { Workspace } from '../../domain/types';
import { deleteStoredPdf } from '../../services/pdfStorage';

export interface DeleteBookDeps {
  softDeleteWorkspace: (id: string) => Promise<boolean>;
  deletePdf?: (fileUri: string) => Promise<void>;
}

/**
 * Executa a exclusão segura de um workspace (Invariante #6):
 * aplica soft delete no SQLite (workspace, cadernos e notas) e remove a cópia física do PDF.
 */
export async function deleteBookWorkspace(
  workspace: Pick<Workspace, 'id' | 'fileUri'>,
  deps: DeleteBookDeps,
): Promise<boolean> {
  const deleted = await deps.softDeleteWorkspace(workspace.id);
  if (!deleted) {
    return false;
  }

  const deletePdf = deps.deletePdf ?? ((fileUri: string) => deleteStoredPdf(fileUri));
  await deletePdf(workspace.fileUri);
  return true;
}
