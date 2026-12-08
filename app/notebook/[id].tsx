import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, FileText, Plus, Search } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ConfirmModal,
  EmptyState,
  NoteCard,
  SearchInput,
} from '../../src/components';
import { useFolioRepositories } from '../../src/db/DatabaseProvider';
import type { Note, Notebook, Workspace } from '../../src/domain/types';
import {
  libraryRoute,
  noteRoute,
  readerRoute,
  unwrapRouteParam,
  workspaceRoute,
} from '../../src/navigation/routes';
import { colors, radius, space, typography } from '../../src/theme/tokens';
import { formatRelativeDatePtBr } from '../../src/utils/formatters';
import {
  extractNotePreview,
  extractNoteTitle,
  extractUniquePageNumbers,
} from '../../src/utils/markdownLinks';

type NotebookRouteParams = {
  id?: string | string[];
};

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatNoteCount(count: number): string {
  return count === 1 ? '1 nota' : `${count} notas`;
}

/**
 * Tela 04 — Caderno (Lista de Notas), com filtro em tempo real, chips clicáveis
 * extraídos do Markdown, criação imediata de nota e exclusão segura.
 */
export default function NotebookScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<NotebookRouteParams>();
  const notebookId = unwrapRouteParam(params.id);
  const { workspaces, notebooks, notes } = useFolioRepositories();

  const [notebook, setNotebook] = useState<Notebook | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [allNotes, setAllNotes] = useState<Note[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [creatingNote, setCreatingNote] = useState(false);
  const [notePendingDelete, setNotePendingDelete] = useState<Note | null>(null);
  const [deletingNote, setDeletingNote] = useState(false);

  const loadNotebookData = useCallback(async () => {
    if (!notebookId) {
      setNotebook(null);
      setWorkspace(null);
      setAllNotes([]);
      setLoading(false);
      return;
    }

    setLoadError(null);
    try {
      const foundNotebook = await notebooks.getNotebookById(notebookId);
      if (!foundNotebook) {
        setNotebook(null);
        setWorkspace(null);
        setAllNotes([]);
        return;
      }

      const [foundWorkspace, notebookNotes] = await Promise.all([
        workspaces.getWorkspaceById(foundNotebook.workspaceId),
        notes.listByNotebook(foundNotebook.id),
      ]);

      setNotebook(foundNotebook);
      setWorkspace(foundWorkspace);
      setAllNotes(notebookNotes);
    } catch {
      setLoadError('Não foi possível carregar as notas deste caderno.');
    } finally {
      setLoading(false);
    }
  }, [notebookId, notebooks, notes, workspaces]);

  useFocusEffect(
    useCallback(() => {
      void loadNotebookData();
    }, [loadNotebookData]),
  );

  const filteredNotes = useMemo(() => {
    const query = normalizeSearch(searchQuery);
    if (!query) {
      return allNotes;
    }

    return allNotes.filter((item) => {
      const resolvedTitle = extractNoteTitle(
        item.contentMarkdown,
        item.title || 'Sem título',
      );
      return (
        normalizeSearch(resolvedTitle).includes(query) ||
        normalizeSearch(item.contentMarkdown).includes(query)
      );
    });
  }, [allNotes, searchQuery]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    if (workspace) {
      router.replace(workspaceRoute(workspace.id));
      return;
    }
    router.replace(libraryRoute());
  };

  const resolvedContextPage =
    workspace && Number.isInteger(workspace.lastPage) && workspace.lastPage >= 1
      ? workspace.lastPage
      : undefined;

  const handleCreateNote = async () => {
    if (!notebook || creatingNote) {
      return;
    }

    setCreatingNote(true);
    try {
      const created = await notes.createNote({
        notebookId: notebook.id,
        contentMarkdown: '',
      });

      if (workspace) {
        await workspaces
          .updateWorkspace(workspace.id, { lastNotebookId: notebook.id })
          .catch(() => {});
      }

      router.push(
        noteRoute(created.id, {
          source: 'notebook',
          notebookId: notebook.id,
          workspaceId: workspace?.id,
          page: resolvedContextPage,
        }),
      );
    } catch {
      Alert.alert(
        'Não foi possível criar a nota',
        'Tente novamente em instantes.',
      );
    } finally {
      setCreatingNote(false);
    }
  };

  const handleOpenNote = (note: Note) => {
    if (!notebook) {
      return;
    }
    router.push(
      noteRoute(note.id, {
        source: 'notebook',
        notebookId: notebook.id,
        workspaceId: workspace?.id,
        page: resolvedContextPage,
      }),
    );
  };

  const handlePagePress = (page: number) => {
    if (!workspace) {
      return;
    }
    router.push(readerRoute(workspace.id, page));
  };

  const handleConfirmDeleteNote = async () => {
    if (!notePendingDelete || deletingNote) {
      return;
    }

    const targetId = notePendingDelete.id;
    setDeletingNote(true);
    try {
      await notes.softDeleteNote(targetId);
      setAllNotes((current) => current.filter((item) => item.id !== targetId));
      setNotePendingDelete(null);
    } catch {
      Alert.alert(
        'Não foi possível excluir a nota',
        'Tente novamente em instantes.',
      );
    } finally {
      setDeletingNote(false);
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

  if (!notebook) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <View style={styles.centered}>
          <EmptyState
            icon={FileText}
            title={loadError ? 'Erro ao abrir caderno' : 'Caderno não encontrado'}
            description={
              loadError ??
              'Este caderno pode ter sido excluído ou não está mais disponível no aparelho.'
            }
            actionLabel="Voltar para a biblioteca"
            onAction={() => router.replace(libraryRoute())}
          />
        </View>
      </SafeAreaView>
    );
  }

  const subtitleText = workspace
    ? `${workspace.title} (${formatNoteCount(allNotes.length)})`
    : formatNoteCount(allNotes.length);

  const pendingDeleteTitle = notePendingDelete
    ? extractNoteTitle(
        notePendingDelete.contentMarkdown,
        notePendingDelete.title || 'Sem título',
      )
    : '';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.container}>
        <View style={styles.topBar}>
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Voltar para o workspace"
            style={({ pressed }) => [
              styles.backPill,
              pressed ? styles.backPillPressed : null,
            ]}
          >
            <ArrowLeft size={16} color={colors.textPrimary} strokeWidth={2} />
            <Text style={styles.backPillLabel}>Workspace</Text>
          </Pressable>

          <Pressable
            onPress={() => void handleCreateNote()}
            disabled={creatingNote}
            accessibilityRole="button"
            accessibilityLabel="Criar nova nota neste caderno"
            accessibilityState={{ busy: creatingNote, disabled: creatingNote }}
            style={({ pressed }) => [
              styles.newNoteButton,
              pressed && !creatingNote ? styles.newNoteButtonPressed : null,
              creatingNote ? styles.newNoteButtonDisabled : null,
            ]}
          >
            {creatingNote ? (
              <ActivityIndicator size="small" color={colors.accentOnPrimary} />
            ) : (
              <>
                <Plus
                  size={16}
                  color={colors.accentOnPrimary}
                  strokeWidth={2.2}
                />
                <Text style={styles.newNoteLabel}>Nova nota</Text>
              </>
            )}
          </Pressable>
        </View>

        <View style={styles.header}>
          <Text style={styles.title} numberOfLines={2}>
            {notebook.name}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitleText}
          </Text>
        </View>

        <SearchInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Filtrar notas neste caderno..."
          accessibilityLabel="Filtrar notas neste caderno"
        />

        {loadError ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{loadError}</Text>
          </View>
        ) : null}

        {allNotes.length === 0 ? (
          <View style={styles.emptyWrapper}>
            <EmptyState
              icon={FileText}
              title="Nenhuma nota neste caderno"
              description="Crie sua primeira nota para registrar resumos, trechos importantes e atalhos para páginas do PDF."
              actionLabel="Criar primeira nota"
              onAction={() => void handleCreateNote()}
            />
          </View>
        ) : filteredNotes.length === 0 ? (
          <View style={styles.emptyWrapper}>
            <EmptyState
              icon={Search}
              title="Nenhuma nota encontrada"
              description="Nenhuma anotação deste caderno corresponde ao termo buscado."
              actionLabel="Limpar filtro"
              onAction={() => setSearchQuery('')}
            />
          </View>
        ) : (
          <FlatList
            data={filteredNotes}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => {
              const noteTitle = extractNoteTitle(
                item.contentMarkdown,
                item.title || 'Sem título',
              );
              const preview = extractNotePreview(item.contentMarkdown, 140);
              const pages = extractUniquePageNumbers(item.contentMarkdown);
              const date = formatRelativeDatePtBr(item.updatedAt);

              return (
                <NoteCard
                  title={noteTitle}
                  preview={preview}
                  pages={pages}
                  date={date}
                  onPress={() => handleOpenNote(item)}
                  onPagePress={workspace ? handlePagePress : undefined}
                  onMenuPress={() => setNotePendingDelete(item)}
                />
              );
            }}
          />
        )}
      </View>

      <ConfirmModal
        visible={notePendingDelete !== null}
        title="Excluir nota?"
        description={`A nota "${pendingDeleteTitle}" deixará de aparecer neste caderno.`}
        confirmLabel="Excluir nota"
        loading={deletingNote}
        onCancel={() => {
          if (!deletingNote) {
            setNotePendingDelete(null);
          }
        }}
        onConfirm={() => void handleConfirmDeleteNote()}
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
  container: {
    flex: 1,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    gap: space.lg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  backPill: {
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
  backPillPressed: {
    backgroundColor: colors.bgSubtle,
  },
  backPillLabel: {
    ...typography.labelMd,
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  newNoteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs + 2,
    minHeight: 38,
    minWidth: 112,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.accentPrimary,
  },
  newNoteButtonPressed: {
    opacity: 0.88,
  },
  newNoteButtonDisabled: {
    opacity: 0.65,
  },
  newNoteLabel: {
    ...typography.labelMd,
    color: colors.accentOnPrimary,
    includeFontPadding: false,
  },
  header: {
    gap: space.xs,
  },
  title: {
    ...typography.headingLg,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  errorBanner: {
    backgroundColor: colors.statusDangerTint,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  errorBannerText: {
    ...typography.bodySm,
    color: colors.statusDanger,
  },
  emptyWrapper: {
    flex: 1,
    justifyContent: 'center',
  },
  listContent: {
    gap: space.md,
    paddingBottom: space.xxl,
  },
});
