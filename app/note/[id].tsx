import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, BookmarkPlus, FileText, Trash2 } from 'lucide-react-native';
import React, {
  type ComponentRef,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionModal, ConfirmModal, EmptyState } from '../../src/components';
import { useFolioRepositories } from '../../src/db/DatabaseProvider';
import type { Note, Notebook, Workspace } from '../../src/domain/types';
import { MarkdownToolbar } from '../../src/features/notes/MarkdownToolbar';
import { MarkdownViewer } from '../../src/features/notes/MarkdownViewer';
import {
  applyMarkdownFormat,
  toggleChecklistAtLine,
  type MarkdownAction,
  type TextSelection,
} from '../../src/features/notes/markdownFormat';
import {
  libraryRoute,
  notebookRoute,
  parsePositivePageParam,
  readerRoute,
  unwrapRouteParam,
  type NoteRouteSource,
} from '../../src/navigation/routes';
import {
  colors,
  fontFamilies,
  radius,
  shadowCard,
  space,
  typography,
} from '../../src/theme/tokens';
import { formatRelativeDatePtBr } from '../../src/utils/formatters';
import { extractNoteTitle } from '../../src/utils/markdownLinks';

type NoteRouteQueryParams = {
  id?: string | string[];
  source?: string | string[];
  page?: string | string[];
  workspaceId?: string | string[];
  notebookId?: string | string[];
};

type EditorMode = 'edit' | 'preview';
type SaveStatus = 'saved' | 'saving' | 'error';

const AUTOSAVE_DEBOUNCE_MS = 500;

/**
 * Telas 09 e 10 — Editor Markdown com toolbar acima do teclado (`+ Pág. X` fixo)
 * e Visualizador editorial com checklists interativas e chips clicáveis de página.
 */
export default function NoteScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<NoteRouteQueryParams>();

  const noteId = unwrapRouteParam(params.id);
  const rawSource = unwrapRouteParam(params.source);
  const source: NoteRouteSource | undefined =
    rawSource === 'reader' || rawSource === 'notebook' ? rawSource : undefined;
  const routePage = parsePositivePageParam(params.page);
  const paramWorkspaceId = unwrapRouteParam(params.workspaceId);
  const paramNotebookId = unwrapRouteParam(params.notebookId);

  const { workspaces, notebooks, notes } = useFolioRepositories();

  const [note, setNote] = useState<Note | null>(null);
  const [notebook, setNotebook] = useState<Notebook | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [content, setContent] = useState('');
  const [mode, setMode] = useState<EditorMode>('edit');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [customTargetPage, setCustomTargetPage] = useState<number | undefined>(
    undefined,
  );
  const [pageModalVisible, setPageModalVisible] = useState(false);
  const [pageModalError, setPageModalError] = useState<string | null>(null);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const editorInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const selectionRef = useRef<TextSelection>({ start: 0, end: 0 });
  const contentRef = useRef('');
  const lastSavedContentRef = useRef('');
  const noteIdRef = useRef<string | null>(null);
  const isDeletedRef = useRef(false);
  const isMountedRef = useRef(true);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightSaveRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const flushSave = useCallback(async () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    const activeId = noteIdRef.current;
    if (!activeId || isDeletedRef.current) {
      return;
    }

    if (contentRef.current === lastSavedContentRef.current) {
      if (isMountedRef.current) {
        setSaveStatus('saved');
      }
      return;
    }

    const executeSave = async () => {
      const currentNoteId = noteIdRef.current;
      const targetContent = contentRef.current;
      if (
        !currentNoteId ||
        isDeletedRef.current ||
        targetContent === lastSavedContentRef.current
      ) {
        return;
      }

      if (isMountedRef.current) {
        setSaveStatus('saving');
      }

      try {
        const updated = await notes.updateNote(currentNoteId, {
          contentMarkdown: targetContent,
          title: extractNoteTitle(targetContent, 'Sem título'),
        });

        lastSavedContentRef.current = targetContent;
        if (isMountedRef.current) {
          if (updated) {
            setNote(updated);
          }
          setSaveStatus(
            contentRef.current === targetContent ? 'saved' : 'saving',
          );
        }
      } catch {
        if (isMountedRef.current) {
          setSaveStatus('error');
        }
      }
    };

    const previous = inFlightSaveRef.current ?? Promise.resolve();
    const next = previous.then(executeSave, executeSave).finally(() => {
      if (inFlightSaveRef.current === next) {
        inFlightSaveRef.current = null;
      }
    });

    inFlightSaveRef.current = next;
    await next;
  }, [notes]);

  const scheduleAutosave = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      void flushSave();
    }, AUTOSAVE_DEBOUNCE_MS);
  }, [flushSave]);

  useEffect(() => {
    let active = true;

    async function loadNote() {
      if (!noteId) {
        setNote(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setLoadError(null);
      try {
        const foundNote = await notes.getNoteById(noteId);
        if (!active) {
          return;
        }

        if (!foundNote) {
          setNote(null);
          noteIdRef.current = null;
          return;
        }

        const foundNotebook = await notebooks.getNotebookById(
          foundNote.notebookId,
        );
        const resolvedWsId = paramWorkspaceId ?? foundNotebook?.workspaceId;
        const foundWorkspace = resolvedWsId
          ? await workspaces.getWorkspaceById(resolvedWsId)
          : null;

        if (!active) {
          return;
        }

        setNote(foundNote);
        setNotebook(foundNotebook);
        setWorkspace(foundWorkspace);
        setContent(foundNote.contentMarkdown);
        contentRef.current = foundNote.contentMarkdown;
        lastSavedContentRef.current = foundNote.contentMarkdown;
        noteIdRef.current = foundNote.id;
        isDeletedRef.current = false;
        selectionRef.current = {
          start: foundNote.contentMarkdown.length,
          end: foundNote.contentMarkdown.length,
        };
        setSaveStatus('saved');
      } catch {
        if (active) {
          setLoadError('Não foi possível carregar esta nota.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadNote();

    return () => {
      active = false;
      void flushSave();
    };
  }, [flushSave, noteId, notebooks, notes, paramWorkspaceId, workspaces]);

  // Garante persistência imediata ao enviar o app para segundo plano.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        void flushSave();
      }
    });
    return () => {
      subscription.remove();
    };
  }, [flushSave]);

  // Ao sair do foco da rota (inclusive pelo botão voltar nativo do Android), persiste pendências.
  useFocusEffect(
    useCallback(() => {
      return () => {
        void flushSave();
      };
    }, [flushSave]),
  );

  const resolvedWorkspaceId =
    paramWorkspaceId ?? workspace?.id ?? notebook?.workspaceId;
  const resolvedNotebookId =
    paramNotebookId ?? notebook?.id ?? note?.notebookId;

  const isFromReader = source === 'reader' && routePage !== undefined;
  const backButtonLabel = isFromReader ? `Pág. ${routePage}` : 'Caderno';

  const fallbackWorkspacePage =
    workspace && Number.isInteger(workspace.lastPage) && workspace.lastPage >= 1
      ? workspace.lastPage
      : undefined;
  const activePage = customTargetPage ?? routePage ?? fallbackWorkspacePage;

  const updateContentAndScheduleSave = useCallback(
    (nextText: string, immediate = false) => {
      contentRef.current = nextText;
      setContent(nextText);
      setSaveStatus('saving');
      if (immediate) {
        void flushSave();
      } else {
        scheduleAutosave();
      }
    },
    [flushSave, scheduleAutosave],
  );

  const applySelectionToInput = useCallback((nextSelection: TextSelection) => {
    selectionRef.current = nextSelection;
    requestAnimationFrame(() => {
      editorInputRef.current?.focus();
      editorInputRef.current?.setSelection(
        nextSelection.start,
        nextSelection.end,
      );
    });
  }, []);

  const handleBack = async () => {
    Keyboard.dismiss();
    await flushSave();

    if (isFromReader) {
      if (router.canGoBack()) {
        router.back();
        return;
      }
      if (resolvedWorkspaceId && routePage !== undefined) {
        router.replace(readerRoute(resolvedWorkspaceId, routePage));
        return;
      }
    }

    if (router.canGoBack()) {
      router.back();
      return;
    }

    if (resolvedNotebookId) {
      router.replace(notebookRoute(resolvedNotebookId));
      return;
    }

    router.replace(libraryRoute());
  };

  const handleSwitchMode = (nextMode: EditorMode) => {
    if (nextMode === mode) {
      return;
    }
    if (nextMode === 'preview') {
      Keyboard.dismiss();
      void flushSave();
    }
    setMode(nextMode);
  };

  const openPageNumberModal = () => {
    setPageModalError(null);
    setPageModalVisible(true);
  };

  const handleToolbarAction = (action: MarkdownAction) => {
    if (action === 'pageLink') {
      if (activePage === undefined) {
        openPageNumberModal();
        return;
      }
      const result = applyMarkdownFormat(
        contentRef.current,
        selectionRef.current,
        'pageLink',
        activePage,
      );
      updateContentAndScheduleSave(result.text);
      applySelectionToInput(result.selection);
      return;
    }

    const result = applyMarkdownFormat(
      contentRef.current,
      selectionRef.current,
      action,
    );
    updateContentAndScheduleSave(result.text);
    applySelectionToInput(result.selection);
  };

  const handleSubmitPageNumber = (rawValue: string) => {
    const trimmed = rawValue.trim();
    if (!/^\d+$/.test(trimmed)) {
      setPageModalError('Digite apenas um número inteiro a partir de 1.');
      return;
    }

    const parsed = Number.parseInt(trimmed, 10);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      setPageModalError('O número da página precisa ser maior ou igual a 1.');
      return;
    }

    if (workspace && workspace.totalPages > 0 && parsed > workspace.totalPages) {
      setPageModalError(
        `Este livro possui ${workspace.totalPages} páginas. Informe um número até ${workspace.totalPages}.`,
      );
      return;
    }

    setPageModalError(null);
    setPageModalVisible(false);
    setCustomTargetPage(parsed);

    const result = applyMarkdownFormat(
      contentRef.current,
      selectionRef.current,
      'pageLink',
      parsed,
    );
    updateContentAndScheduleSave(result.text);
    setTimeout(() => {
      applySelectionToInput(result.selection);
    }, 60);
  };

  const handleToggleChecklist = (lineIndex: number) => {
    const nextText = toggleChecklistAtLine(contentRef.current, lineIndex);
    if (nextText === contentRef.current) {
      return;
    }
    updateContentAndScheduleSave(nextText, true);
  };

  const handleJumpToPage = async (targetPage: number) => {
    if (!resolvedWorkspaceId) {
      Alert.alert(
        'Livro indisponível',
        'Não foi possível localizar o PDF associado a esta nota.',
      );
      return;
    }

    Keyboard.dismiss();
    await flushSave();
    const targetHref = {
      pathname: '/reader/[workspaceId]' as const,
      params: {
        workspaceId: resolvedWorkspaceId,
        page: String(targetPage),
        jump: String(Date.now()),
      },
    };
    if (isFromReader) {
      router.dismissTo(targetHref);
      return;
    }
    router.navigate(targetHref);
  };

  const handleConfirmDelete = async () => {
    if (!note || deleting) {
      return;
    }

    isDeletedRef.current = true;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    setDeleting(true);
    try {
      if (inFlightSaveRef.current) {
        await inFlightSaveRef.current.catch(() => {});
      }
      await notes.softDeleteNote(note.id);
      setDeleteModalVisible(false);

      if (router.canGoBack()) {
        router.back();
        return;
      }
      if (resolvedNotebookId) {
        router.replace(notebookRoute(resolvedNotebookId));
        return;
      }
      router.replace(libraryRoute());
    } catch {
      isDeletedRef.current = false;
      Alert.alert(
        'Não foi possível excluir a nota',
        'Tente novamente em instantes.',
      );
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.accentPrimary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!note) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <View style={styles.centered}>
          <EmptyState
            icon={FileText}
            title={loadError ? 'Erro ao abrir nota' : 'Nota não encontrada'}
            description={
              loadError ??
              'Esta nota pode ter sido excluída ou não está mais disponível no aparelho.'
            }
            actionLabel="Voltar"
            onAction={() => void handleBack()}
          />
        </View>
      </SafeAreaView>
    );
  }

  const contextBreadcrumb = [notebook?.name, workspace?.title]
    .filter(Boolean)
    .join(' · ');

  const pageModalDefaultDescription =
    workspace && workspace.totalPages > 0
      ? `Digite uma página entre 1 e ${workspace.totalPages} para criar um chip clicável.`
      : 'Digite o número da página do PDF para criar um chip clicável nesta nota.';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.topBar}>
        <Pressable
          onPress={() => void handleBack()}
          accessibilityRole="button"
          accessibilityLabel={
            isFromReader
              ? `Voltar para a página ${routePage}`
              : 'Voltar para o caderno'
          }
          style={({ pressed }) => [
            styles.backPill,
            pressed ? styles.backPillPressed : null,
          ]}
        >
          <ArrowLeft size={15} color={colors.textPrimary} strokeWidth={2} />
          <Text style={styles.backPillLabel} numberOfLines={1}>
            {backButtonLabel}
          </Text>
        </Pressable>

        <View style={styles.rightActions}>
          <View style={styles.modeSwitch} accessibilityRole="tablist">
            <Pressable
              onPress={() => handleSwitchMode('edit')}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === 'edit' }}
              accessibilityLabel="Modo editar"
              style={[
                styles.modeOption,
                mode === 'edit' ? styles.modeOptionActive : null,
              ]}
            >
              <Text
                style={[
                  styles.modeLabel,
                  mode === 'edit' ? styles.modeLabelActive : null,
                ]}
              >
                Editar
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleSwitchMode('preview')}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === 'preview' }}
              accessibilityLabel="Modo visualizar"
              style={[
                styles.modeOption,
                mode === 'preview' ? styles.modeOptionActive : null,
              ]}
            >
              <Text
                style={[
                  styles.modeLabel,
                  mode === 'preview' ? styles.modeLabelActive : null,
                ]}
              >
                Visualizar
              </Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() => setDeleteModalVisible(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Excluir nota"
            style={({ pressed }) => [
              styles.trashButton,
              pressed ? styles.trashButtonPressed : null,
            ]}
          >
            <Trash2 size={17} color={colors.textSecondary} strokeWidth={2} />
          </Pressable>
        </View>
      </View>

      <View style={styles.contextStrip}>
        {contextBreadcrumb ? (
          <Text
            style={styles.contextBreadcrumb}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {contextBreadcrumb}
          </Text>
        ) : null}

        <View style={styles.contextMetaRow}>
          <Pressable
            onPress={saveStatus === 'error' ? () => void flushSave() : undefined}
            disabled={saveStatus !== 'error'}
            hitSlop={saveStatus === 'error' ? 8 : undefined}
            accessibilityRole={saveStatus === 'error' ? 'button' : 'text'}
            accessibilityLabel={
              saveStatus === 'saving'
                ? 'Salvando alterações'
                : saveStatus === 'error'
                  ? 'Erro ao salvar, toque para tentar novamente'
                  : 'Alterações salvas'
            }
            style={({ pressed }) => [
              styles.saveStatusButton,
              saveStatus === 'error' ? styles.saveStatusErrorPill : null,
              pressed && saveStatus === 'error' ? styles.saveStatusPressed : null,
            ]}
          >
            <Text
              style={[
                styles.saveStatusText,
                saveStatus === 'saved' ? styles.saveStatusSaved : null,
                saveStatus === 'error' ? styles.saveStatusError : null,
              ]}
            >
              {saveStatus === 'saving'
                ? 'Salvando...'
                : saveStatus === 'error'
                  ? 'Erro ao salvar'
                  : 'Salvo'}
            </Text>
          </Pressable>

          {mode === 'edit' ? (
            <Pressable
              onPress={openPageNumberModal}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Alterar página do atalho rápido"
              style={({ pressed }) => [
                styles.pageTrigger,
                pressed ? styles.pageTriggerPressed : null,
              ]}
            >
              <BookmarkPlus
                size={13}
                color={colors.accentPrimary}
                strokeWidth={2}
              />
              <Text style={styles.pageTriggerText}>
                {activePage ? `Atalho Pág. ${activePage}` : 'Definir página'}
              </Text>
            </Pressable>
          ) : (
            <Text style={styles.updatedLabel}>
              {formatRelativeDatePtBr(note.updatedAt)}
            </Text>
          )}
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.editorContainer}
        behavior="padding"
        enabled={mode === 'edit'}
      >
        {mode === 'edit' ? (
          <>
            <View style={styles.editorSurface}>
              <TextInput
                ref={editorInputRef}
                multiline
                value={content}
                onChangeText={(nextText) =>
                  updateContentAndScheduleSave(nextText, false)
                }
                onSelectionChange={(event) => {
                  selectionRef.current = event.nativeEvent.selection;
                }}
                placeholder={
                  '# Título da nota\n\nEscreva seus resumos em Markdown e toque em + Pág. para inserir atalhos clicáveis de volta ao livro.'
                }
                placeholderTextColor={colors.textSecondary}
                textAlignVertical="top"
                autoCapitalize="sentences"
                scrollEnabled
                accessibilityLabel="Editor Markdown da nota"
                style={styles.markdownInput}
              />
            </View>

            <MarkdownToolbar
              pageNumber={activePage}
              onAction={handleToolbarAction}
              onPagePress={() => handleToolbarAction('pageLink')}
              onPageLongPress={openPageNumberModal}
            />
          </>
        ) : (
          <ScrollView
            style={styles.previewScroll}
            contentContainerStyle={styles.previewContent}
            showsVerticalScrollIndicator={false}
          >
            <MarkdownViewer
              markdown={content}
              onPagePress={(page) => void handleJumpToPage(page)}
              onToggleChecklist={handleToggleChecklist}
              showReferencedPagesSummary
            />

            <Text style={styles.previewFooterHint}>
              Toque em qualquer selo Pág. X para voltar direto à página no PDF
            </Text>
          </ScrollView>
        )}
      </KeyboardAvoidingView>

      <ActionModal
        visible={pageModalVisible}
        title="Inserir atalho de página"
        description={pageModalDefaultDescription}
        externalError={pageModalError}
        label="Número da página"
        placeholder="Ex.: 42"
        initialValue={activePage ? String(activePage) : ''}
        submitLabel="Inserir atalho"
        emptyErrorMessage="Informe o número da página para continuar."
        maxLength={6}
        onCancel={() => {
          setPageModalVisible(false);
          setPageModalError(null);
        }}
        onSubmit={handleSubmitPageNumber}
      />

      <ConfirmModal
        visible={deleteModalVisible}
        title="Excluir nota?"
        description="Esta anotação deixará de aparecer neste caderno."
        confirmLabel="Excluir nota"
        loading={deleting}
        onCancel={() => {
          if (!deleting) {
            setDeleteModalVisible(false);
          }
        }}
        onConfirm={() => void handleConfirmDelete()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.sm,
  },
  backPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: 34,
    maxWidth: 112,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  backPillPressed: {
    backgroundColor: colors.bgSubtle,
  },
  backPillLabel: {
    ...typography.labelMd,
    color: colors.textPrimary,
    includeFontPadding: false,
    flexShrink: 1,
  },
  saveStatusButton: {
    alignSelf: 'flex-start',
  },
  saveStatusErrorPill: {
    backgroundColor: colors.statusDangerTint,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  saveStatusPressed: {
    opacity: 0.78,
  },
  saveStatusText: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  saveStatusSaved: {
    color: colors.textSecondary,
  },
  saveStatusError: {
    color: colors.statusDanger,
    fontFamily: fontFamilies.jakartaSemiBold,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
  },
  modeSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSubtle,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  modeOption: {
    paddingHorizontal: space.sm + 2,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  modeOptionActive: {
    backgroundColor: colors.bgSurface,
    ...shadowCard,
  },
  modeLabel: {
    ...typography.labelSm,
    color: colors.textSecondary,
    includeFontPadding: false,
  },
  modeLabelActive: {
    color: colors.textPrimary,
  },
  trashButton: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trashButtonPressed: {
    backgroundColor: colors.bgSubtle,
  },
  contextStrip: {
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
    gap: space.xs + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  contextBreadcrumb: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  contextMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  pageTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  pageTriggerPressed: {
    opacity: 0.82,
  },
  pageTriggerText: {
    ...typography.labelSm,
    fontSize: 11,
    lineHeight: 14,
    color: colors.accentPrimary,
    includeFontPadding: false,
  },
  updatedLabel: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  editorContainer: {
    flex: 1,
  },
  editorSurface: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
  },
  markdownInput: {
    flex: 1,
    fontFamily: fontFamilies.monoRegular,
    fontSize: 13,
    lineHeight: 20,
    color: colors.textPrimary,
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    paddingBottom: space.xl,
  },
  previewScroll: {
    flex: 1,
  },
  previewContent: {
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    paddingBottom: space.xxl,
    gap: space.xl,
  },
  previewFooterHint: {
    ...typography.bodySm,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingTop: space.sm,
  },
});
