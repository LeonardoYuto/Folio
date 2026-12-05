export type ReaderTheme = 'light' | 'sepia' | 'dark';

export type ReadingNavigationMode = 'vertical' | 'horizontal';

export interface PageLinkRef {
  page: number;
  label: string;
  raw: string;
}

export interface CoverMeta {
  coverCode: string;
  coverColor: string;
}

export interface Workspace {
  id: string;
  title: string;
  author: string | null;
  fileUri: string;
  fileSizeBytes: number;
  coverCode: string;
  coverColor: string;
  lastPage: number;
  totalPages: number;
  lastNotebookId: string | null;
  lastOpenedAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface WorkspaceSummary extends Workspace {
  notebookCount: number;
}

export interface Notebook {
  id: string;
  workspaceId: string;
  name: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface NotebookSummary extends Notebook {
  noteCount: number;
}

export interface Note {
  id: string;
  notebookId: string;
  title: string;
  contentMarkdown: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface ReaderPreferences {
  id: string;
  theme: ReaderTheme;
  navigationMode: ReadingNavigationMode;
  updatedAt: string;
}

export interface CreateWorkspaceInput {
  id?: string;
  title: string;
  author?: string | null;
  fileUri: string;
  fileSizeBytes?: number;
  coverCode?: string;
  coverColor?: string;
  lastPage?: number;
  totalPages?: number;
  lastOpenedAt?: string | null;
}

export interface CreateWorkspaceResult {
  workspace: Workspace;
  defaultNotebook: Notebook;
}

export interface UpdateWorkspaceInput {
  title?: string;
  author?: string | null;
  coverCode?: string;
  coverColor?: string;
  lastNotebookId?: string | null;
  totalPages?: number;
}

export interface UpdateWorkspaceProgressInput {
  lastPage: number;
  totalPages?: number;
  lastOpenedAt?: string;
  lastNotebookId?: string | null;
}

export interface ListWorkspacesOptions {
  search?: string;
}

export interface CreateNotebookInput {
  id?: string;
  workspaceId: string;
  name: string;
  isDefault?: boolean;
}

export interface UpdateNotebookInput {
  name: string;
}

export interface CreateNoteInput {
  id?: string;
  notebookId: string;
  title?: string;
  contentMarkdown?: string;
}

export interface UpdateNoteInput {
  title?: string;
  contentMarkdown?: string;
  notebookId?: string;
}

export interface ListNotesOptions {
  search?: string;
}

export interface UpdateReaderPreferencesInput {
  theme?: ReaderTheme;
  navigationMode?: ReadingNavigationMode;
}
