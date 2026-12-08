import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  AlertCircle,
  ArrowLeft,
  BookX,
  MoreHorizontal,
  NotebookText,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ActionModal,
  ConfirmModal,
  EmptyState,
  NotebookCard,
} from '../../src/components';
import { useFolioRepositories } from '../../src/db/DatabaseProvider';
import type { NotebookSummary, Workspace } from '../../src/domain/types';
import { deleteBookWorkspace } from '../../src/features/library/deleteBookService';
import { BookSummaryCard } from '../../src/features/workspace/BookSummaryCard';
import {
  OptionsSheetModal,
  type SheetOption,
} from '../../src/features/workspace/OptionsSheetModal';
import {
  libraryRoute,
  notebookRoute,
  readerRoute,
  unwrapRouteParam,
} from '../../src/navigation/routes';
import { deleteStoredPdf } from '../../src/services/pdfStorage';
import { colors, radius, space, typography } from '../../src/theme/tokens';
import { toFriendlyErrorMessage } from '../../src/utils/errorMessages';
import { formatRelativeDatePtBr } from '../../src/utils/formatters';

type WorkspaceRouteParams = {
  id?: string | string[];
};

type SheetTarget =
  | { type: 'book' }
  | { type: 'notebook'; notebook: NotebookSummary };

type ActiveActionModal =
  | { type: 'createNotebook' }
  | { type: 'renameNotebook'; notebook: NotebookSummary }
  | { type: 'renameBook'; initialTitle: string };

type ActiveConfirmModal =
  | { type: 'deleteNotebook'; notebook: NotebookSummary }
  | { type: 'deleteWorkspace' };

function formatNoteCount(count: number): string {
  const safeCount = Number.isFinite(count) && count >= 0 ? Math.trunc(count) : 0;
  return safeCount === 1 ? '1 nota' : `${safeCount} notas`;
}

function formatUpdatedSuffix(isoDate: string): string {
  const relative = formatRelativeDatePtBr(isoDate);
  if (/^\d/.test(relative)) {
    return `atualizado em ${relative}`;
  }
  return `atualizado ${relative.toLowerCase()}`;
}

function formatNotebookMeta(notebook: NotebookSummary): string {
  const countLabel = formatNoteCount(notebook.noteCount);
  if (notebook.isDefault && notebook.updatedAt === notebook.createdAt) {
    return `${countLabel}, criado automaticamente`;
  }
  return `${countLabel}, ${formatUpdatedSuffix(notebook.updatedAt)}`;
}

function formatDeleteWorkspaceDescription(notebookCount: number): string {
  if (notebookCount <= 0) {
    return 'Isso removerá permanentemente a cópia local do PDF deste aparelho.';
  }
  if (notebookCount === 1) {
    return 'Isso removerá permanentemente a cópia local do PDF e 1 caderno de estudo deste aparelho.';
  }
  return `Isso removerá permanentemente a cópia local do PDF e os ${notebookCount} cadernos de estudo deste aparelho.`;
}

/**
 * Tela 03 (Workspace do Livro) e integração dos modais da Tela 11.
 */
export default function WorkspaceScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<WorkspaceRouteParams>();
  const workspaceId = unwrapRouteParam(params.id);
  const { workspaces, notebooks } = useFolioRepositories();

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [notebookList, setNotebookList] = useState<NotebookSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [sheetTarget, setSheetTarget] = useState<SheetTarget | null>(null);
  const [actionModal, setActionModal] = useState<ActiveActionModal | null>(null);
  const [confirmModal, setConfirmModal] = useState<ActiveConfirmModal | null>(null);
  const [modalSubmitting, setModalSubmitting] = useState(false);

  const hasLoadedRef = useRef(false);
  const loadedWorkspaceIdRef = useRef<string | undefined>(undefined);

  const fetchWorkspaceSnapshot = useCallback(async () => {
    if (!workspaceId) {
      return { workspace: null, notebooks: [] as NotebookSummary[] };
    }

    const [loadedWorkspace, loadedNotebooks] = await Promise.all([
      workspaces.getWorkspaceById(workspaceId),
      notebooks.listByWorkspace(workspaceId),
    ]);

    if (!loadedWorkspace) {
      return { workspace: null, notebooks: [] as NotebookSummary[] };
    }

    return { workspace: loadedWorkspace, notebooks: loadedNotebooks };
  }, [workspaceId, workspaces, notebooks]);

  const refreshWorkspace = useCallback(async () => {
    const snapshot = await fetchWorkspaceSnapshot();
    setWorkspace(snapshot.workspace);
    setNotebookList(snapshot.notebooks);
    return snapshot;
  }, [fetchWorkspaceSnapshot]);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      if (loadedWorkspaceIdRef.current !== workspaceId) {
        loadedWorkspaceIdRef.current = workspaceId;
        hasLoadedRef.current = false;
        setSheetTarget(null);
        setActionModal(null);
        setConfirmModal(null);
        setActionError(null);
      }

      const shouldShowSpinner = !hasLoadedRef.current;

      const syncOnFocus = async () => {
        if (!workspaceId) {
          if (isActive) {
            setWorkspace(null);
            setNotebookList([]);
            setLoadError(null);
            setLoading(false);
            hasLoadedRef.current = true;
          }
          return;
        }

        if (shouldShowSpinner && isActive) {
          setLoading(true);
        }

        try {
          const snapshot = await fetchWorkspaceSnapshot();
          if (!isActive) {
            return;
          }
          setLoadError(null);
          setWorkspace(snapshot.workspace);
          setNotebookList(snapshot.notebooks);
        } catch (err) {
          if (!isActive) {
            return;
          }
          setLoadError(
            toFriendlyErrorMessage(
              err,
              'Não foi possível carregar as informações deste livro.',
            ),
          );
        } finally {
          if (isActive) {
            hasLoadedRef.current = true;
            setLoading(false);
          }
        }
      };

      void syncOnFocus();

      return () => {
        isActive = false;
      };
    }, [workspaceId, fetchWorkspaceSnapshot]),
  );

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace(libraryRoute());
  }, [router]);

  const handleContinueReading = useCallback(() => {
    if (!workspace) {
      return;
    }
    const targetPage = Number.isFinite(workspace.lastPage)
      ? Math.max(1, Math.trunc(workspace.lastPage))
      : 1;
    router.push(readerRoute(workspace.id, targetPage));
  }, [router, workspace]);

  const handleOpenCreateNotebook = useCallback(() => {
    setActionError(null);
    setActionModal({ type: 'createNotebook' });
  }, []);

  const handleActionModalSubmit = useCallback(
    async (submittedValue: string) => {
      if (!workspace || !actionModal || modalSubmitting) {
        return;
      }

      setModalSubmitting(true);
      setActionError(null);

      try {
        if (actionModal.type === 'createNotebook') {
          await notebooks.createNotebook({
            workspaceId: workspace.id,
            name: submittedValue,
          });
        } else if (actionModal.type === 'renameNotebook') {
          await notebooks.renameNotebook(actionModal.notebook.id, submittedValue);
        } else if (actionModal.type === 'renameBook') {
          await workspaces.updateWorkspace(workspace.id, {
            title: submittedValue,
          });
        }

        await refreshWorkspace();
        setActionModal(null);
      } catch (err) {
        setActionError(
          toFriendlyErrorMessage(
            err,
            'Não foi possível salvar a alteração. Tente novamente.',
          ),
        );
        setActionModal(null);
      } finally {
        setModalSubmitting(false);
      }
    },
    [
      actionModal,
      modalSubmitting,
      notebooks,
      refreshWorkspace,
      workspace,
      workspaces,
    ],
  );

  const handleConfirmModalConfirm = useCallback(async () => {
    if (!workspace || !confirmModal || modalSubmitting) {
      return;
    }

    setModalSubmitting(true);
    setActionError(null);

    try {
      if (confirmModal.type === 'deleteNotebook') {
        await notebooks.softDeleteNotebook(confirmModal.notebook.id);
        await refreshWorkspace();
        setConfirmModal(null);
        return;
      }

      if (confirmModal.type === 'deleteWorkspace') {
        await deleteBookWorkspace(workspace, {
          softDeleteWorkspace: (id) => workspaces.softDeleteWorkspace(id),
          deletePdf: async (uri) => {
            try {
              await deleteStoredPdf(uri);
            } catch {
              // Não prende o usuário na tela de um workspace já excluído no SQLite se a remoção física falhar.
            }
          },
        });
        setConfirmModal(null);
        router.replace(libraryRoute());
      }
    } catch (err) {
      setActionError(
        toFriendlyErrorMessage(
          err,
          'Não foi possível concluir a exclusão. Tente novamente.',
        ),
      );
      setConfirmModal(null);
    } finally {
      setModalSubmitting(false);
    }
  }, [
    confirmModal,
    modalSubmitting,
    notebooks,
    refreshWorkspace,
    router,
    workspace,
    workspaces,
  ]);

  const sheetConfig = useMemo<{
    title: string;
    subtitle?: string;
    options: SheetOption[];
  }>(() => {
    if (!sheetTarget) {
      return { title: '', options: [] };
    }

    if (sheetTarget.type === 'book' && workspace) {
      return {
        title: workspace.title,
        subtitle: workspace.author?.trim() || 'Opções do livro',
        options: [
          {
            id: 'rename-book',
            label: 'Renomear livro',
            description: 'Altera o título exibido na biblioteca e no leitor',
            icon: Pencil,
            onPress: () => {
              setSheetTarget(null);
              setActionError(null);
              setActionModal({
                type: 'renameBook',
                initialTitle: workspace.title,
              });
            },
          },
          {
            id: 'delete-workspace',
            label: 'Excluir workspace',
            description: 'Remove a cópia local do PDF e todos os cadernos',
            icon: Trash2,
            destructive: true,
            onPress: () => {
              setSheetTarget(null);
              setActionError(null);
              setConfirmModal({ type: 'deleteWorkspace' });
            },
          },
        ],
      };
    }

    if (sheetTarget.type === 'notebook') {
      const targetNotebook = sheetTarget.notebook;
      return {
        title: targetNotebook.name,
        subtitle: formatNoteCount(targetNotebook.noteCount),
        options: [
          {
            id: 'rename-notebook',
            label: 'Renomear caderno',
            icon: Pencil,
            onPress: () => {
              setSheetTarget(null);
              setActionError(null);
              setActionModal({
                type: 'renameNotebook',
                notebook: targetNotebook,
              });
            },
          },
          {
            id: 'delete-notebook',
            label: 'Excluir caderno',
            icon: Trash2,
            destructive: true,
            onPress: () => {
              setSheetTarget(null);
              setActionError(null);
              setConfirmModal({
                type: 'deleteNotebook',
                notebook: targetNotebook,
              });
            },
          },
        ],
      };
    }

    return { title: '', options: [] };
  }, [sheetTarget, workspace]);

  const actionModalConfig = useMemo(() => {
    if (!actionModal) {
      return {
        title: 'Novo caderno',
        description: undefined as string | undefined,
        label: 'Nome do caderno',
        placeholder: 'Ex.: Cap. 6 — Particionamento',
        initialValue: '',
        submitLabel: 'Criar caderno',
        emptyErrorMessage: 'Digite um nome para o caderno.',
      };
    }

    if (actionModal.type === 'createNotebook') {
      return {
        title: 'Novo caderno',
        description:
          'Organize resumos e referências de páginas em um caderno dedicado.',
        label: 'Nome do caderno',
        placeholder: 'Ex.: Cap. 6 — Particionamento',
        initialValue: '',
        submitLabel: 'Criar caderno',
        emptyErrorMessage: 'Digite um nome para o caderno.',
      };
    }

    if (actionModal.type === 'renameNotebook') {
      return {
        title: 'Renomear caderno',
        description: undefined,
        label: 'Nome do caderno',
        placeholder: 'Ex.: Cap. 6 — Particionamento',
        initialValue: actionModal.notebook.name,
        submitLabel: 'Salvar',
        emptyErrorMessage: 'Digite um nome para o caderno.',
      };
    }

    return {
      title: 'Renomear livro',
      description: undefined,
      label: 'Título do livro',
      placeholder: 'Digite o título do livro',
      initialValue: actionModal.initialTitle,
      submitLabel: 'Salvar',
      emptyErrorMessage: 'Digite um título para o livro.',
    };
  }, [actionModal]);

  const confirmModalConfig = useMemo(() => {
    if (!confirmModal) {
      return {
        title: '',
        description: '',
        confirmLabel: 'Excluir',
      };
    }

    if (confirmModal.type === 'deleteNotebook') {
      return {
        title: 'Excluir caderno?',
        description:
          'As notas dentro deste caderno deixarão de aparecer neste workspace.',
        confirmLabel: 'Excluir caderno',
      };
    }

    return {
      title: 'Excluir workspace?',
      description: formatDeleteWorkspaceDescription(notebookList.length),
      confirmLabel: 'Excluir workspace',
    };
  }, [confirmModal, notebookList.length]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.topBar}>
        <Pressable
          onPress={handleBack}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Voltar para a biblioteca"
          style={({ pressed }) => [
            styles.backButton,
            pressed ? styles.topButtonPressed : null,
          ]}
        >
          <ArrowLeft size={16} color={colors.textPrimary} strokeWidth={2.1} />
          <Text style={styles.backButtonLabel}>Biblioteca</Text>
        </Pressable>

        {workspace ? (
          <Pressable
            onPress={() => {
              setActionError(null);
              setSheetTarget({ type: 'book' });
            }}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Opções do livro"
            style={({ pressed }) => [
              styles.menuButton,
              pressed ? styles.topButtonPressed : null,
            ]}
          >
            <MoreHorizontal
              size={20}
              color={colors.textPrimary}
              strokeWidth={2}
            />
          </Pressable>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={colors.accentPrimary} />
        </View>
      ) : loadError && !workspace ? (
        <View style={styles.centeredState}>
          <EmptyState
            icon={AlertCircle}
            title="Não foi possível abrir o livro"
            description={loadError}
            actionLabel="Voltar para a biblioteca"
            onAction={() => router.replace(libraryRoute())}
          />
        </View>
      ) : !workspace ? (
        <View style={styles.centeredState}>
          <EmptyState
            icon={BookX}
            title="Workspace não encontrado"
            description="Este livro pode ter sido excluído ou não está mais disponível neste aparelho."
            actionLabel="Voltar para a biblioteca"
            onAction={() => router.replace(libraryRoute())}
          />
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <BookSummaryCard
            title={workspace.title}
            author={workspace.author}
            coverCode={workspace.coverCode}
            coverColor={workspace.coverColor}
            fileSizeBytes={workspace.fileSizeBytes}
            lastPage={workspace.lastPage}
            totalPages={workspace.totalPages}
            onContinueReading={handleContinueReading}
          />

          {actionError ? (
            <View style={styles.errorBanner} accessibilityLiveRegion="polite">
              <AlertCircle
                size={16}
                color={colors.statusDanger}
                strokeWidth={2}
              />
              <Text style={styles.errorBannerText}>{actionError}</Text>
              <Pressable
                onPress={() => setActionError(null)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Dispensar aviso"
              >
                <X size={16} color={colors.statusDanger} strokeWidth={2} />
              </Pressable>
            </View>
          ) : null}

          <View style={styles.notebooksSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                Cadernos ({notebookList.length})
              </Text>

              <Pressable
                onPress={handleOpenCreateNotebook}
                accessibilityRole="button"
                accessibilityLabel="Novo caderno"
                style={({ pressed }) => [
                  styles.newNotebookButton,
                  pressed ? styles.newNotebookButtonPressed : null,
                ]}
              >
                <Plus
                  size={15}
                  color={colors.accentPrimary}
                  strokeWidth={2.4}
                />
                <Text style={styles.newNotebookLabel}>Novo caderno</Text>
              </Pressable>
            </View>

            {notebookList.length === 0 ? (
              <View style={styles.emptyNotebooksCard}>
                <EmptyState
                  icon={NotebookText}
                  title="Nenhum caderno neste livro"
                  description="Crie um caderno para organizar seus resumos e referências de páginas."
                  actionLabel="Criar primeiro caderno"
                  onAction={handleOpenCreateNotebook}
                />
              </View>
            ) : (
              <View style={styles.notebooksList}>
                {notebookList.map((notebook) => (
                  <NotebookCard
                    key={notebook.id}
                    name={notebook.name}
                    meta={formatNotebookMeta(notebook)}
                    isDefault={notebook.isDefault}
                    onPress={() => router.push(notebookRoute(notebook.id))}
                    onMenuPress={() => {
                      setActionError(null);
                      setSheetTarget({ type: 'notebook', notebook });
                    }}
                  />
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      )}

      <OptionsSheetModal
        visible={sheetTarget !== null}
        title={sheetConfig.title}
        subtitle={sheetConfig.subtitle}
        options={sheetConfig.options}
        onClose={() => setSheetTarget(null)}
      />

      <ActionModal
        visible={actionModal !== null}
        title={actionModalConfig.title}
        description={actionModalConfig.description}
        label={actionModalConfig.label}
        placeholder={actionModalConfig.placeholder}
        initialValue={actionModalConfig.initialValue}
        submitLabel={actionModalConfig.submitLabel}
        emptyErrorMessage={actionModalConfig.emptyErrorMessage}
        loading={modalSubmitting}
        onCancel={() => {
          if (!modalSubmitting) {
            setActionModal(null);
          }
        }}
        onSubmit={handleActionModalSubmit}
      />

      <ConfirmModal
        visible={confirmModal !== null}
        title={confirmModalConfig.title}
        description={confirmModalConfig.description}
        confirmLabel={confirmModalConfig.confirmLabel}
        loading={modalSubmitting}
        onCancel={() => {
          if (!modalSubmitting) {
            setConfirmModal(null);
          }
        }}
        onConfirm={handleConfirmModalConfirm}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    paddingBottom: space.md,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    minHeight: 38,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  backButtonLabel: {
    ...typography.labelMd,
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topButtonPressed: {
    opacity: 0.82,
    backgroundColor: colors.bgSubtle,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: space.xl,
    paddingTop: space.xs,
    paddingBottom: space.xxl + space.md,
    gap: space.xl,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.statusDangerTint,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
  },
  errorBannerText: {
    ...typography.bodySm,
    color: colors.statusDanger,
    flex: 1,
  },
  notebooksSection: {
    gap: space.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  sectionTitle: {
    ...typography.headingMd,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  newNotebookButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: 36,
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  newNotebookButtonPressed: {
    opacity: 0.85,
    backgroundColor: '#D4E7DF',
  },
  newNotebookLabel: {
    ...typography.labelSm,
    color: colors.accentPrimary,
    includeFontPadding: false,
  },
  emptyNotebooksCard: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  notebooksList: {
    gap: space.sm + 2,
  },
});
