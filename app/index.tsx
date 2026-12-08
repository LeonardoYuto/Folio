import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  AlertCircle,
  NotebookText,
  Plus,
  SearchX,
  X,
} from 'lucide-react-native';
import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ConfirmModal,
  EmptyState,
  SearchInput,
  WorkspaceItem,
} from '../src/components';
import { useFolioRepositories } from '../src/db/DatabaseProvider';
import type { WorkspaceSummary } from '../src/domain/types';
import { HeroContinueCard } from '../src/features/library/HeroContinueCard';
import { deleteBookWorkspace } from '../src/features/library/deleteBookService';
import { importBookFromDevice } from '../src/features/library/importBookService';
import { readerRoute, workspaceRoute } from '../src/navigation/routes';
import { colors, radius, space, typography } from '../src/theme/tokens';
import { calculateProgressPercent } from '../src/utils/formatters';

function formatWorkspaceMeta(workspace: WorkspaceSummary): string {
  const notebookLabel =
    workspace.notebookCount === 1
      ? '1 caderno'
      : `${workspace.notebookCount} cadernos`;

  if (workspace.totalPages > 0) {
    return `Pág. ${workspace.lastPage} de ${workspace.totalPages} · ${notebookLabel}`;
  }

  return notebookLabel;
}

function toFriendlyErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) {
    const msg = error.message.trim();
    const hasTechnicalJargon =
      /sqlite|sql|documentdirectory|enoent|eaccess|stack|exception|null pointer|uuid|file:\/\/|content:\/\/|\buri\b|cannot read|undefined is not|failed to|network request|error:/i.test(
        msg,
      );
    if (msg.length > 0 && msg.length <= 160 && !hasTechnicalJargon) {
      return msg;
    }
  }
  return fallback;
}

export default function LibraryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { workspaces } = useFolioRepositories();

  const [workspacesList, setWorkspacesList] = useState<WorkspaceSummary[]>([]);
  const [allCount, setAllCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [workspaceToDelete, setWorkspaceToDelete] =
    useState<WorkspaceSummary | null>(null);

  const hasLoadedOnceRef = useRef(false);
  const requestIdRef = useRef(0);

  const loadWorkspaces = useCallback(
    async (queryOverride?: string) => {
      const requestId = ++requestIdRef.current;
      const effectiveQuery = (queryOverride ?? searchQuery).trim();

      if (!hasLoadedOnceRef.current) {
        setLoading(true);
      }

      try {
        const [filtered, allWorkspaces] = await Promise.all([
          workspaces.listWorkspaces(
            effectiveQuery ? { search: effectiveQuery } : undefined,
          ),
          effectiveQuery
            ? workspaces.listWorkspaces()
            : Promise.resolve<WorkspaceSummary[] | null>(null),
        ]);

        if (requestId !== requestIdRef.current) {
          return;
        }

        const totalActive = allWorkspaces
          ? allWorkspaces.length
          : filtered.length;

        setWorkspacesList(filtered);
        setAllCount(totalActive);
        setErrorMessage(null);
        hasLoadedOnceRef.current = true;
      } catch (error) {
        if (requestId !== requestIdRef.current) {
          return;
        }
        setErrorMessage(
          toFriendlyErrorMessage(
            error,
            'Não foi possível carregar seus livros salvos no aparelho.',
          ),
        );
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [searchQuery, workspaces],
  );

  useFocusEffect(
    useCallback(() => {
      void loadWorkspaces();
      return () => {
        // Invalida requisições em voo caso a tela perca foco durante a leitura.
        requestIdRef.current += 1;
      };
    }, [loadWorkspaces]),
  );

  const handleImportPdf = async () => {
    if (importing) {
      return;
    }

    setImporting(true);
    setErrorMessage(null);

    try {
      const created = await importBookFromDevice({
        createWorkspace: (input) => workspaces.createWorkspace(input),
      });

      if (!created) {
        return;
      }

      setSearchQuery('');
      await loadWorkspaces('');
    } catch (error) {
      setErrorMessage(
        toFriendlyErrorMessage(
          error,
          'Não foi possível importar este PDF. Verifique se o arquivo ainda está disponível no aparelho e tente novamente.',
        ),
      );
    } finally {
      setImporting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!workspaceToDelete || deleting) {
      return;
    }

    setDeleting(true);
    setErrorMessage(null);

    try {
      await deleteBookWorkspace(workspaceToDelete, {
        softDeleteWorkspace: (id) => workspaces.softDeleteWorkspace(id),
      });
      setWorkspaceToDelete(null);

      const remaining = await workspaces.listWorkspaces();
      if (remaining.length === 0) {
        setSearchQuery('');
        await loadWorkspaces('');
      } else {
        await loadWorkspaces();
      }
    } catch (error) {
      setWorkspaceToDelete(null);
      setErrorMessage(
        toFriendlyErrorMessage(
          error,
          'Não foi possível excluir este workspace agora. Tente novamente.',
        ),
      );
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveSearch = searchQuery.trim().length > 0;
  const showEmptyLibrary = !loading && allCount === 0 && !hasActiveSearch;
  const heroWorkspace =
    !hasActiveSearch && workspacesList.length > 0 ? workspacesList[0] : null;
  const listedWorkspaces = hasActiveSearch
    ? workspacesList
    : workspacesList.slice(1);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text style={styles.brand}>Folio</Text>

        <Pressable
          onPress={() => void handleImportPdf()}
          disabled={importing}
          accessibilityRole="button"
          accessibilityLabel="Importar PDF"
          accessibilityState={{ busy: importing, disabled: importing }}
          style={({ pressed }) => [
            styles.importPill,
            pressed && !importing ? styles.importPillPressed : null,
            importing ? styles.importPillDisabled : null,
          ]}
        >
          {importing ? (
            <ActivityIndicator size="small" color={colors.accentOnPrimary} />
          ) : (
            <Plus size={15} color={colors.accentOnPrimary} strokeWidth={2.4} />
          )}
          <Text style={styles.importPillLabel}>
            {importing ? 'Importando...' : 'Importar PDF'}
          </Text>
        </Pressable>
      </View>

      {errorMessage ? (
        <View style={styles.errorBanner} accessibilityLiveRegion="polite">
          <AlertCircle
            size={18}
            color={colors.statusDanger}
            strokeWidth={2}
          />
          <Text style={styles.errorBannerText}>{errorMessage}</Text>
          <Pressable
            onPress={() => setErrorMessage(null)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Dispensar aviso"
            style={styles.errorCloseButton}
          >
            <X size={16} color={colors.statusDanger} strokeWidth={2.2} />
          </Pressable>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color={colors.accentPrimary} />
        </View>
      ) : showEmptyLibrary ? (
        <ScrollView
          contentContainerStyle={[
            styles.emptyScrollContent,
            { paddingBottom: space.xxl + insets.bottom },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <EmptyState
            title="Nenhum livro importado ainda"
            description="Ao escolher um PDF no aparelho, o Folio cria uma cópia offline segura e abre um workspace exclusivo para sua leitura e seus cadernos."
            actionLabel={
              importing ? 'Importando PDF...' : 'Selecionar PDF no aparelho'
            }
            onAction={() => void handleImportPdf()}
          />

          <View style={styles.emptyTipCard}>
            <View style={styles.emptyTipIcon}>
              <NotebookText
                size={18}
                color={colors.accentPrimary}
                strokeWidth={2}
              />
            </View>
            <Text style={styles.emptyTipText}>
              Cada livro importado ganha automaticamente o caderno{' '}
              <Text style={styles.emptyTipHighlight}>&ldquo;Geral&rdquo;</Text>{' '}
              para você começar a anotar desde a primeira página.
            </Text>
          </View>
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: space.xxl + space.md + insets.bottom },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <SearchInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Buscar livro na biblioteca..."
            accessibilityLabel="Buscar livro na biblioteca"
          />

          {hasActiveSearch && workspacesList.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="Nenhum livro encontrado"
              description={`Não encontramos nenhum livro com "${searchQuery.trim()}" na sua biblioteca.`}
              actionLabel="Limpar busca"
              onAction={() => setSearchQuery('')}
              style={styles.searchEmptyState}
            />
          ) : (
            <>
              {heroWorkspace ? (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Continuar lendo</Text>
                  <HeroContinueCard
                    workspace={heroWorkspace}
                    onResumeReading={() =>
                      router.push(readerRoute(heroWorkspace.id))
                    }
                    onOpenWorkspace={() =>
                      router.push(workspaceRoute(heroWorkspace.id))
                    }
                    onMenuPress={() => setWorkspaceToDelete(heroWorkspace)}
                  />
                </View>
              ) : null}

              {listedWorkspaces.length > 0 ? (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    Seus workspaces ({listedWorkspaces.length})
                  </Text>
                  <View style={styles.workspaceList}>
                    {listedWorkspaces.map((ws) => (
                      <WorkspaceItem
                        key={ws.id}
                        title={ws.title}
                        author={ws.author}
                        meta={formatWorkspaceMeta(ws)}
                        coverCode={ws.coverCode}
                        coverColor={ws.coverColor}
                        progressPercent={calculateProgressPercent(
                          ws.lastPage,
                          ws.totalPages,
                        )}
                        onPress={() => router.push(workspaceRoute(ws.id))}
                        onMenuPress={() => setWorkspaceToDelete(ws)}
                      />
                    ))}
                  </View>
                </View>
              ) : null}
            </>
          )}
        </ScrollView>
      )}

      <ConfirmModal
        visible={workspaceToDelete !== null}
        title="Excluir workspace?"
        description={
          workspaceToDelete
            ? `O livro "${workspaceToDelete.title}", os cadernos e todas as anotações associadas serão removidos deste aparelho.`
            : ''
        }
        confirmLabel="Excluir livro"
        cancelLabel="Cancelar"
        loading={deleting}
        onCancel={() => {
          if (!deleting) {
            setWorkspaceToDelete(null);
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    paddingBottom: space.md,
    gap: space.md,
  },
  brand: {
    ...typography.displayBrand,
    color: colors.textPrimary,
  },
  importPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs + 2,
    minHeight: 38,
    paddingHorizontal: space.md + 2,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.accentPrimary,
  },
  importPillPressed: {
    opacity: 0.88,
  },
  importPillDisabled: {
    opacity: 0.72,
  },
  importPillLabel: {
    ...typography.labelMd,
    color: colors.accentOnPrimary,
  },
  errorBanner: {
    marginHorizontal: space.xl,
    marginBottom: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
    borderRadius: radius.md,
    backgroundColor: colors.statusDangerTint,
    borderWidth: 1,
    borderColor: '#F5C2BE',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  errorBannerText: {
    ...typography.bodySm,
    color: colors.statusDanger,
    flex: 1,
  },
  errorCloseButton: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: space.xl,
    paddingBottom: space.xxl,
    gap: space.lg,
  },
  emptyTipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.bgSurface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: space.md + 2,
  },
  emptyTipIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTipText: {
    ...typography.bodySm,
    color: colors.textSecondary,
    flex: 1,
  },
  emptyTipHighlight: {
    ...typography.labelSm,
    color: colors.accentPrimary,
  },
  scrollContent: {
    paddingHorizontal: space.xl,
    paddingTop: space.xs,
    paddingBottom: space.xxl + space.md,
    gap: space.xl,
  },
  searchEmptyState: {
    paddingTop: space.xxl,
  },
  section: {
    gap: space.md,
  },
  sectionTitle: {
    ...typography.headingMd,
    color: colors.textPrimary,
  },
  workspaceList: {
    gap: space.md,
  },
});
