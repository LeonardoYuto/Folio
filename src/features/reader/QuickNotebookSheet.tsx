import { BookText, Check, ChevronDown, ChevronUp, X } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionModal, NoteCard, PageChip } from '../../components';
import { useFolioRepositories } from '../../db/DatabaseProvider';
import type { Note, Notebook, NotebookSummary } from '../../domain/types';
import { noteRoute } from '../../navigation/routes';
import {
  colors,
  radius,
  shadowSheet,
  space,
  typography,
} from '../../theme/tokens';
import { formatRelativeDatePtBr } from '../../utils/formatters';
import {
  extractNotePreview,
  extractNoteTitle,
  extractUniquePageNumbers,
} from '../../utils/markdownLinks';
import { buildLinkedNoteSeed } from './readerThemeStyles';

export interface QuickNotebookSheetProps {
  visible: boolean;
  workspaceId: string;
  currentPage: number;
  notebooks: NotebookSummary[];
  activeNotebookId: string | null;
  onSelectNotebook: (notebookId: string) => void | Promise<void>;
  onNotebookCreated: (notebook: Notebook) => void;
  onSyncBeforeNavigate: (notebookId: string) => Promise<void>;
  onNavigateToNote: (href: ReturnType<typeof noteRoute>) => void;
  onJumpToPage: (page: number) => void;
  onClose: () => void;
}

function formatNoteCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'nota' : 'notas'}`;
}

/**
 * Painel rápido "Caderno do livro" (Tela 08) exibido sobre o leitor sem desmontar
 * o PdfCanvas, conectando leitura em curso à criação/retomada de notas vinculadas.
 */
export function QuickNotebookSheet({
  visible,
  workspaceId,
  currentPage,
  notebooks,
  activeNotebookId,
  onSelectNotebook,
  onNotebookCreated,
  onSyncBeforeNavigate,
  onNavigateToNote,
  onJumpToPage,
  onClose,
}: QuickNotebookSheetProps) {
  const insets = useSafeAreaInsets();
  const { workspaces, notebooks: notebookRepo, notes: noteRepo } = useFolioRepositories();

  const [pickerOpen, setPickerOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creatingNotebook, setCreatingNotebook] = useState(false);
  const [creatingNote, setCreatingNote] = useState(false);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [recentNotes, setRecentNotes] = useState<Note[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeNotebook = useMemo(() => {
    if (notebooks.length === 0) {
      return null;
    }
    return (
      notebooks.find((item) => item.id === activeNotebookId) ??
      notebooks.find((item) => item.isDefault) ??
      notebooks[0]
    );
  }, [notebooks, activeNotebookId]);

  const resolvedNotebookId = activeNotebook?.id ?? null;

  useEffect(() => {
    if (!visible) {
      setPickerOpen(false);
      setErrorMessage(null);
      return;
    }

    if (!resolvedNotebookId) {
      setRecentNotes([]);
      return;
    }

    let cancelled = false;
    setLoadingNotes(true);
    setErrorMessage(null);

    noteRepo
      .listByNotebook(resolvedNotebookId)
      .then((items) => {
        if (!cancelled) {
          setRecentNotes(items.slice(0, 12));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMessage('Não foi possível carregar as notas deste caderno.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingNotes(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [visible, resolvedNotebookId, noteRepo]);

  const handleSelectNotebook = useCallback(
    async (notebookId: string) => {
      setPickerOpen(false);
      setErrorMessage(null);
      try {
        await onSelectNotebook(notebookId);
      } catch {
        setErrorMessage('Não foi possível selecionar este caderno agora.');
      }
    },
    [onSelectNotebook],
  );

  const handleCreateNotebook = useCallback(
    async (name: string) => {
      if (creatingNotebook) {
        return;
      }
      setCreatingNotebook(true);
      setErrorMessage(null);

      try {
        const created = await notebookRepo.createNotebook({
          workspaceId,
          name,
        });
        await workspaces.updateWorkspace(workspaceId, {
          lastNotebookId: created.id,
        });
        onNotebookCreated(created);
        setPickerOpen(false);
        setCreateModalOpen(false);
      } catch {
        setErrorMessage('Não foi possível criar o novo caderno.');
      } finally {
        setCreatingNotebook(false);
      }
    },
    [
      creatingNotebook,
      notebookRepo,
      workspaceId,
      workspaces,
      onNotebookCreated,
    ],
  );

  const handleCreateLinkedNote = useCallback(async () => {
    if (!activeNotebook || creatingNote) {
      return;
    }
    setCreatingNote(true);
    setErrorMessage(null);

    try {
      const seed = buildLinkedNoteSeed(currentPage);
      const createdNote = await noteRepo.createNote({
        notebookId: activeNotebook.id,
        contentMarkdown: seed,
      });

      await onSyncBeforeNavigate(activeNotebook.id);
      onClose();
      onNavigateToNote(
        noteRoute(createdNote.id, {
          source: 'reader',
          page: currentPage,
          workspaceId,
          notebookId: activeNotebook.id,
        }),
      );
    } catch {
      setErrorMessage('Não foi possível criar a nota vinculada a esta página.');
    } finally {
      setCreatingNote(false);
    }
  }, [
    activeNotebook,
    creatingNote,
    currentPage,
    noteRepo,
    onSyncBeforeNavigate,
    onClose,
    onNavigateToNote,
    workspaceId,
  ]);

  const handleOpenExistingNote = useCallback(
    async (noteId: string) => {
      if (!activeNotebook) {
        return;
      }
      setErrorMessage(null);

      try {
        await onSyncBeforeNavigate(activeNotebook.id);
        onClose();
        onNavigateToNote(
          noteRoute(noteId, {
            source: 'reader',
            page: currentPage,
            workspaceId,
            notebookId: activeNotebook.id,
          }),
        );
      } catch {
        setErrorMessage('Não foi possível abrir esta nota agora.');
      }
    },
    [
      activeNotebook,
      currentPage,
      onSyncBeforeNavigate,
      onClose,
      onNavigateToNote,
      workspaceId,
    ],
  );

  const displayedNoteCount = loadingNotes
    ? (activeNotebook?.noteCount ?? 0)
    : Math.max(recentNotes.length, activeNotebook?.noteCount ?? 0);

  return (
    <>
      <Modal
        visible={visible && !createModalOpen}
        transparent
        statusBarTranslucent
        animationType="slide"
        onRequestClose={onClose}
      >
        <View style={styles.backdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Fechar painel do caderno"
          />

          <View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, space.lg) + space.xs },
            ]}
            accessibilityViewIsModal
          >
            <View style={styles.handleBar} />

            <View style={styles.headerRow}>
              <View style={styles.headerTitleGroup}>
                <Text style={styles.title}>Caderno do livro</Text>
                <PageChip label={`Lendo Pág. ${currentPage}`} />
              </View>

              <Pressable
                onPress={onClose}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Fechar"
                style={({ pressed }) => [
                  styles.closeButton,
                  pressed ? styles.pressed : null,
                ]}
              >
                <X size={18} color={colors.textSecondary} strokeWidth={2.2} />
              </Pressable>
            </View>

            <View style={styles.notebookSelectorBox}>
              <View style={styles.notebookCurrentRow}>
                <View style={styles.notebookIconBox}>
                  <BookText
                    size={18}
                    color={colors.accentPrimary}
                    strokeWidth={2}
                  />
                </View>

                <View style={styles.notebookInfo}>
                  <Text style={styles.notebookName} numberOfLines={1}>
                    {activeNotebook?.name ?? 'Geral'}
                  </Text>
                  <Text style={styles.notebookCount}>
                    {formatNoteCountLabel(displayedNoteCount)}
                  </Text>
                </View>

                <Pressable
                  onPress={() => setPickerOpen((prev) => !prev)}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Trocar caderno ativo"
                  style={({ pressed }) => [
                    styles.switchButton,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text style={styles.switchButtonLabel}>Trocar</Text>
                  {pickerOpen ? (
                    <ChevronUp
                      size={15}
                      color={colors.accentPrimary}
                      strokeWidth={2.2}
                    />
                  ) : (
                    <ChevronDown
                      size={15}
                      color={colors.accentPrimary}
                      strokeWidth={2.2}
                    />
                  )}
                </Pressable>
              </View>

              {pickerOpen ? (
                <View style={styles.inlinePicker}>
                  {notebooks.map((nb) => {
                    const isSelected = nb.id === activeNotebook?.id;
                    return (
                      <Pressable
                        key={nb.id}
                        onPress={() => void handleSelectNotebook(nb.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Selecionar caderno ${nb.name}`}
                        accessibilityState={{ selected: isSelected }}
                        style={({ pressed }) => [
                          styles.pickerItem,
                          isSelected ? styles.pickerItemActive : null,
                          pressed ? styles.pressed : null,
                        ]}
                      >
                        <View style={styles.pickerItemText}>
                          <Text
                            style={[
                              styles.pickerItemName,
                              isSelected ? styles.pickerItemNameActive : null,
                            ]}
                            numberOfLines={1}
                          >
                            {nb.name}
                          </Text>
                          <Text style={styles.pickerItemMeta}>
                            {formatNoteCountLabel(nb.noteCount)}
                          </Text>
                        </View>

                        {isSelected ? (
                          <Check
                            size={16}
                            color={colors.accentPrimary}
                            strokeWidth={2.4}
                          />
                        ) : null}
                      </Pressable>
                    );
                  })}

                  <Pressable
                    onPress={() => setCreateModalOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Criar novo caderno"
                    style={({ pressed }) => [
                      styles.newNotebookOption,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <Text style={styles.newNotebookOptionLabel}>
                      + Novo caderno
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>

            <Pressable
              onPress={() => void handleCreateLinkedNote()}
              disabled={!activeNotebook || creatingNote}
              accessibilityRole="button"
              accessibilityLabel={`Criar nota vinculada à página ${currentPage}`}
              style={({ pressed }) => [
                styles.primaryCta,
                (!activeNotebook || creatingNote) ? styles.ctaDisabled : null,
                pressed && activeNotebook && !creatingNote ? styles.pressed : null,
              ]}
            >
              {creatingNote ? (
                <ActivityIndicator size="small" color={colors.accentOnPrimary} />
              ) : (
                <Text style={styles.primaryCtaLabel} numberOfLines={1}>
                  + Criar nota vinculada à Pág. {currentPage}
                </Text>
              )}
            </Pressable>

            {errorMessage ? (
              <Text style={styles.errorBanner} accessibilityLiveRegion="polite">
                {errorMessage}
              </Text>
            ) : null}

            <View style={styles.notesSection}>
              <Text style={styles.sectionTitle}>
                Continuar anotando neste caderno
              </Text>

              <ScrollView
                style={styles.notesScroll}
                contentContainerStyle={styles.notesListContent}
                showsVerticalScrollIndicator={false}
              >
                {loadingNotes ? (
                  <View style={styles.loadingNotesBox}>
                    <ActivityIndicator
                      size="small"
                      color={colors.accentPrimary}
                    />
                    <Text style={styles.loadingNotesText}>
                      Carregando notas do caderno...
                    </Text>
                  </View>
                ) : recentNotes.length === 0 ? (
                  <View style={styles.emptyNotesBox}>
                    <Text style={styles.emptyNotesText}>
                      Nenhuma nota neste caderno ainda. Toque no botão acima para
                      começar sua primeira anotação na página {currentPage}.
                    </Text>
                  </View>
                ) : (
                  recentNotes.map((note) => (
                    <NoteCard
                      key={note.id}
                      title={
                        note.title.trim() ||
                        extractNoteTitle(note.contentMarkdown, 'Sem título')
                      }
                      preview={extractNotePreview(note.contentMarkdown, 110)}
                      pages={extractUniquePageNumbers(note.contentMarkdown)}
                      date={formatRelativeDatePtBr(note.updatedAt)}
                      onPress={() => void handleOpenExistingNote(note.id)}
                      onPagePress={(targetPage) => {
                        onJumpToPage(targetPage);
                        onClose();
                      }}
                    />
                  ))
                )}
              </ScrollView>
            </View>

            <Text style={styles.footerHint}>
              O leitor permanece exatamente na página {currentPage} ao fechar
            </Text>
          </View>
        </View>
      </Modal>

      <ActionModal
        visible={createModalOpen}
        title="Novo caderno"
        description="Organize anotações deste livro por capítulo, tema ou projeto."
        label="Nome do caderno"
        placeholder="Ex.: Cap. 6 — Particionamento"
        submitLabel="Criar caderno"
        emptyErrorMessage="Digite o nome do caderno para continuar."
        loading={creatingNotebook}
        onCancel={() => setCreateModalOpen(false)}
        onSubmit={handleCreateNotebook}
      />
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(22, 27, 24, 0.45)',
  },
  sheet: {
    maxHeight: '85%',
    backgroundColor: colors.bgSurface,
    borderTopLeftRadius: radius.sheetTop,
    borderTopRightRadius: radius.sheetTop,
    paddingHorizontal: space.xl,
    paddingTop: space.sm + 2,
    gap: space.md,
    ...shadowSheet,
  },
  handleBar: {
    width: 36,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.borderSubtle,
    alignSelf: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: space.sm + 2,
    flex: 1,
  },
  title: {
    ...typography.headingMd,
    color: colors.textPrimary,
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notebookSelectorBox: {
    backgroundColor: colors.bgCanvas,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: space.md,
    gap: space.sm,
  },
  notebookCurrentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  notebookIconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notebookInfo: {
    flex: 1,
    gap: 2,
  },
  notebookName: {
    ...typography.headingSm,
    color: colors.textPrimary,
  },
  notebookCount: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  switchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  switchButtonLabel: {
    ...typography.labelSm,
    color: colors.accentPrimary,
  },
  inlinePicker: {
    marginTop: space.xs,
    paddingTop: space.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    gap: space.xs + 2,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  pickerItemActive: {
    backgroundColor: colors.accentTint,
    borderColor: colors.accentBorder,
  },
  pickerItemText: {
    flex: 1,
    gap: 1,
  },
  pickerItemName: {
    ...typography.labelMd,
    color: colors.textPrimary,
  },
  pickerItemNameActive: {
    color: colors.accentPrimary,
  },
  pickerItemMeta: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  newNotebookOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs + 2,
    minHeight: 40,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accentBorder,
    backgroundColor: colors.bgSurface,
    marginTop: 2,
  },
  newNotebookOptionLabel: {
    ...typography.labelMd,
    color: colors.accentPrimary,
  },
  primaryCta: {
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.accentPrimary,
    paddingHorizontal: space.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryCtaLabel: {
    ...typography.labelMd,
    color: colors.accentOnPrimary,
  },
  ctaDisabled: {
    opacity: 0.6,
  },
  errorBanner: {
    ...typography.bodySm,
    color: colors.statusDanger,
  },
  notesSection: {
    gap: space.sm,
    flexShrink: 1,
  },
  sectionTitle: {
    ...typography.labelMd,
    color: colors.textSecondary,
  },
  notesScroll: {
    maxHeight: 260,
  },
  notesListContent: {
    gap: space.sm + 2,
    paddingBottom: space.xs,
  },
  loadingNotesBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingVertical: space.xl,
  },
  loadingNotesText: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  emptyNotesBox: {
    backgroundColor: colors.bgSubtle,
    borderRadius: radius.md,
    padding: space.lg,
  },
  emptyNotesText: {
    ...typography.bodySm,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  footerHint: {
    ...typography.bodySm,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 2,
  },
  pressed: {
    opacity: 0.84,
  },
});
