import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyState } from '../../src/components';
import { useFolioRepositories } from '../../src/db/DatabaseProvider';
import type {
  Notebook,
  NotebookSummary,
  ReaderTheme,
  ReadingNavigationMode,
  Workspace,
} from '../../src/domain/types';
import { AppearanceSheet } from '../../src/features/reader/AppearanceSheet';
import { PdfCanvas } from '../../src/features/reader/PdfCanvas';
import { QuickNotebookSheet } from '../../src/features/reader/QuickNotebookSheet';
import { ReaderOverlays } from '../../src/features/reader/ReaderOverlays';
import {
  clampReaderPage,
  getReaderThemePalette,
  resolveInitialPage,
} from '../../src/features/reader/readerThemeStyles';
import {
  libraryRoute,
  noteRoute,
  parsePositivePageParam,
  unwrapRouteParam,
  workspaceRoute,
} from '../../src/navigation/routes';
import { storedPdfExists } from '../../src/services/pdfStorage';
import { colors, space, typography } from '../../src/theme/tokens';

type ReaderRouteParams = {
  workspaceId?: string | string[];
  page?: string | string[];
  jump?: string | string[];
};

const PROGRESS_SAVE_DEBOUNCE_MS = 400;

export default function ReaderScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<ReaderRouteParams>();

  const workspaceId = unwrapRouteParam(params.workspaceId);
  const rawRoutePage = unwrapRouteParam(params.page);
  const rawJump = unwrapRouteParam(params.jump);
  const routePage = parsePositivePageParam(params.page);

  const {
    workspaces,
    notebooks: notebookRepo,
    preferences: preferencesRepo,
  } = useFolioRepositories();

  const [loading, setLoading] = useState(true);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [notebooks, setNotebooks] = useState<NotebookSummary[]>([]);
  const [activeNotebookId, setActiveNotebookId] = useState<string | null>(null);
  const [fileExists, setFileExists] = useState(true);

  const [theme, setTheme] = useState<ReaderTheme>('light');
  const [navigationMode, setNavigationMode] =
    useState<ReadingNavigationMode>('vertical');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);

  const [controlsVisible, setControlsVisible] = useState(false);
  const [appearanceVisible, setAppearanceVisible] = useState(false);
  const [quickNotebookVisible, setQuickNotebookVisible] = useState(false);

  const hasLoadedWorkspaceRef = useRef(false);
  const dirtyProgressRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightSaveRef = useRef<Promise<void> | null>(null);
  const isLeavingRef = useRef(false);
  const handledRoutePageRef = useRef<{
    workspaceId: string;
    rawPage: string | undefined;
    rawJump: string | undefined;
  } | null>(null);

  const latestWorkspaceIdRef = useRef<string | undefined>(workspaceId);
  latestWorkspaceIdRef.current = workspaceId;

  const latestPageRef = useRef(currentPage);
  latestPageRef.current = currentPage;

  const latestTotalPagesRef = useRef(totalPages);
  latestTotalPagesRef.current = totalPages;

  const latestNotebookIdRef = useRef(activeNotebookId);
  latestNotebookIdRef.current = activeNotebookId;

  const palette = useMemo(() => getReaderThemePalette(theme), [theme]);

  const flushProgressSave = useCallback(
    async (override?: {
      lastPage?: number;
      totalPages?: number;
      lastNotebookId?: string | null;
    }) => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }

      if (!override && !dirtyProgressRef.current && !inFlightSaveRef.current) {
        return;
      }

      const executeSave = async () => {
        const targetWorkspaceId = latestWorkspaceIdRef.current;
        if (!targetWorkspaceId || !hasLoadedWorkspaceRef.current) {
          return;
        }

        if (!override && !dirtyProgressRef.current) {
          return;
        }

        const lastPage = override?.lastPage ?? latestPageRef.current;
        const nextTotalPages =
          override?.totalPages ?? latestTotalPagesRef.current;
        const nextNotebookId =
          override?.lastNotebookId !== undefined
            ? override.lastNotebookId
            : latestNotebookIdRef.current;

        try {
          await workspaces.updateReadingProgress(targetWorkspaceId, {
            lastPage,
            totalPages: nextTotalPages,
            lastNotebookId: nextNotebookId,
          });

          if (
            latestWorkspaceIdRef.current === targetWorkspaceId &&
            latestPageRef.current === lastPage &&
            latestTotalPagesRef.current === nextTotalPages &&
            latestNotebookIdRef.current === nextNotebookId
          ) {
            dirtyProgressRef.current = false;
          }
        } catch {
          // Mantém dirtyProgressRef ativo para permitir nova tentativa se o SQLite falhar.
          dirtyProgressRef.current = true;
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
    },
    [workspaces],
  );

  const scheduleProgressSave = useCallback(() => {
    dirtyProgressRef.current = true;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      void flushProgressSave();
    }, PROGRESS_SAVE_DEBOUNCE_MS);
  }, [flushProgressSave]);

  // Carga inicial do workspace, preferências globais, cadernos e existência do PDF local.
  useEffect(() => {
    let cancelled = false;
    hasLoadedWorkspaceRef.current = false;
    dirtyProgressRef.current = false;

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    if (!workspaceId) {
      setWorkspace(null);
      setNotebooks([]);
      setActiveNotebookId(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    Promise.all([
      workspaces.getWorkspaceById(workspaceId),
      notebookRepo.listByWorkspace(workspaceId),
      preferencesRepo.getPreferences(),
    ])
      .then(async ([loadedWorkspace, loadedNotebooks, loadedPreferences]) => {
        if (cancelled) {
          return;
        }

        if (!loadedWorkspace) {
          setWorkspace(null);
          setNotebooks([]);
          setActiveNotebookId(null);
          setLoading(false);
          return;
        }

        const exists = await storedPdfExists(loadedWorkspace.fileUri).catch(
          () => false,
        );
        if (cancelled) {
          return;
        }

        const resolvedNotebook =
          loadedNotebooks.find((nb) => nb.id === loadedWorkspace.lastNotebookId) ??
          loadedNotebooks.find((nb) => nb.isDefault) ??
          loadedNotebooks[0] ??
          null;

        const resolvedNotebookId = resolvedNotebook?.id ?? null;
        const initialPage = resolveInitialPage(
          routePage,
          loadedWorkspace.lastPage,
          loadedWorkspace.totalPages,
        );

        handledRoutePageRef.current = {
          workspaceId,
          rawPage: rawRoutePage,
          rawJump,
        };

        latestPageRef.current = initialPage;
        latestTotalPagesRef.current = loadedWorkspace.totalPages;
        latestNotebookIdRef.current = resolvedNotebookId;
        hasLoadedWorkspaceRef.current = true;

        setWorkspace(loadedWorkspace);
        setNotebooks(loadedNotebooks);
        setActiveNotebookId(resolvedNotebookId);
        setFileExists(exists);
        setTheme(loadedPreferences.theme);
        setNavigationMode(loadedPreferences.navigationMode);
        setTotalPages(loadedWorkspace.totalPages);
        setCurrentPage(initialPage);
        setLoading(false);

        // Atualiza `last_opened_at` e `last_page` na abertura para refletir em "Continuar lendo".
        if (exists) {
          void flushProgressSave({
            lastPage: initialPage,
            totalPages: loadedWorkspace.totalPages,
            lastNotebookId: resolvedNotebookId,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWorkspace(null);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      void flushProgressSave();
    };
    // `routePage` e `rawRoutePage` são lidos intencionalmente apenas no boot de cada workspaceId;
    // saltos posteriores de `?page=N` são tratados no efeito abaixo sem recarregar o leitor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId, workspaces, notebookRepo, preferencesRepo, flushProgressSave]);

  // Atualiza a página exibida sempre que o parâmetro `?page=N` ou `?jump=...` mudar após a abertura.
  useEffect(() => {
    if (
      !hasLoadedWorkspaceRef.current ||
      !workspaceId ||
      !handledRoutePageRef.current ||
      handledRoutePageRef.current.workspaceId !== workspaceId
    ) {
      return;
    }

    if (
      handledRoutePageRef.current.rawPage === rawRoutePage &&
      handledRoutePageRef.current.rawJump === rawJump
    ) {
      return;
    }

    handledRoutePageRef.current = {
      workspaceId,
      rawPage: rawRoutePage,
      rawJump,
    };

    if (routePage !== undefined) {
      const targetPage = clampReaderPage(routePage, latestTotalPagesRef.current);
      latestPageRef.current = targetPage;
      setCurrentPage(targetPage);
      scheduleProgressSave();
    }
  }, [workspaceId, rawRoutePage, rawJump, routePage, scheduleProgressSave]);

  // Sincroniza cadernos/metadados ao voltar do Editor de Notas sem resetar `currentPage`,
  // e garante flush do progresso ao sair do foco da tela.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      isLeavingRef.current = false;

      if (workspaceId && hasLoadedWorkspaceRef.current) {
        Promise.all([
          workspaces.getWorkspaceById(workspaceId),
          notebookRepo.listByWorkspace(workspaceId),
        ])
          .then(([freshWorkspace, freshNotebooks]) => {
            if (!active) {
              return;
            }
            if (freshWorkspace) {
              setWorkspace(freshWorkspace);
            }
            setNotebooks(freshNotebooks);

            const currentNotebookStillExists = freshNotebooks.some(
              (nb) => nb.id === latestNotebookIdRef.current,
            );
            if (!currentNotebookStillExists) {
              const fallback =
                freshNotebooks.find((nb) => nb.isDefault) ??
                freshNotebooks[0] ??
                null;
              const nextId = fallback?.id ?? null;
              latestNotebookIdRef.current = nextId;
              setActiveNotebookId(nextId);
            }
          })
          .catch(() => {
            // Mantém estado em memória se consulta auxiliar falhar.
          });
      }

      return () => {
        active = false;
        void flushProgressSave();
      };
    }, [workspaceId, workspaces, notebookRepo, flushProgressSave]),
  );

  // Salva imediatamente caso o app vá para segundo plano durante a leitura.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        void flushProgressSave();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [flushProgressSave]);

  const activeNotebookName = useMemo(() => {
    const found =
      notebooks.find((nb) => nb.id === activeNotebookId) ??
      notebooks.find((nb) => nb.isDefault) ??
      notebooks[0];
    return found?.name ?? 'Geral';
  }, [notebooks, activeNotebookId]);

  const handleBack = useCallback(async () => {
    if (isLeavingRef.current) {
      return;
    }
    isLeavingRef.current = true;
    try {
      await flushProgressSave();
      if (router.canGoBack()) {
        router.back();
        return;
      }
      router.replace(workspaceId ? workspaceRoute(workspaceId) : libraryRoute());
    } catch {
      isLeavingRef.current = false;
    }
  }, [flushProgressSave, router, workspaceId]);

  const handleLoadComplete = useCallback(
    (loadedTotalPages: number) => {
      if (!Number.isFinite(loadedTotalPages) || loadedTotalPages <= 0) {
        return;
      }

      const normalizedTotal = Math.trunc(loadedTotalPages);
      const clampedPage = clampReaderPage(latestPageRef.current, normalizedTotal);

      latestTotalPagesRef.current = normalizedTotal;
      latestPageRef.current = clampedPage;
      setTotalPages(normalizedTotal);
      setCurrentPage(clampedPage);

      void flushProgressSave({
        lastPage: clampedPage,
        totalPages: normalizedTotal,
        lastNotebookId: latestNotebookIdRef.current,
      });
    },
    [flushProgressSave],
  );

  const handlePageChanged = useCallback(
    (nextPage: number, nextTotalPages: number) => {
      const effectiveTotal =
        nextTotalPages > 0 ? Math.trunc(nextTotalPages) : latestTotalPagesRef.current;
      const clampedPage = clampReaderPage(nextPage, effectiveTotal);

      if (effectiveTotal > 0 && effectiveTotal !== latestTotalPagesRef.current) {
        latestTotalPagesRef.current = effectiveTotal;
        setTotalPages(effectiveTotal);
      }

      if (clampedPage !== latestPageRef.current) {
        latestPageRef.current = clampedPage;
        setCurrentPage(clampedPage);
        scheduleProgressSave();
      }
    },
    [scheduleProgressSave],
  );

  const handleSelectPage = useCallback(
    (targetPage: number) => {
      const clamped = clampReaderPage(targetPage, latestTotalPagesRef.current);
      latestPageRef.current = clamped;
      setCurrentPage(clamped);
      scheduleProgressSave();
    },
    [scheduleProgressSave],
  );

  const handleToggleControls = useCallback(() => {
    setControlsVisible((prev) => !prev);
  }, []);

  const handleSelectTheme = useCallback(
    (nextTheme: ReaderTheme) => {
      setTheme(nextTheme);
      void preferencesRepo.updatePreferences({ theme: nextTheme }).catch(() => {});
    },
    [preferencesRepo],
  );

  const handleSelectNavigationMode = useCallback(
    (nextMode: ReadingNavigationMode) => {
      setNavigationMode(nextMode);
      void preferencesRepo
        .updatePreferences({ navigationMode: nextMode })
        .catch(() => {});
    },
    [preferencesRepo],
  );

  const handleSelectNotebook = useCallback(
    async (notebookId: string) => {
      latestNotebookIdRef.current = notebookId;
      setActiveNotebookId(notebookId);
      await flushProgressSave({
        lastPage: latestPageRef.current,
        totalPages: latestTotalPagesRef.current,
        lastNotebookId: notebookId,
      });
    },
    [flushProgressSave],
  );

  const handleNotebookCreated = useCallback((created: Notebook) => {
    setNotebooks((prev) => [...prev, { ...created, noteCount: 0 }]);
    latestNotebookIdRef.current = created.id;
    setActiveNotebookId(created.id);
  }, []);

  const handleSyncBeforeNavigate = useCallback(
    async (notebookId: string) => {
      latestNotebookIdRef.current = notebookId;
      setActiveNotebookId(notebookId);
      await flushProgressSave({
        lastPage: latestPageRef.current,
        totalPages: latestTotalPagesRef.current,
        lastNotebookId: notebookId,
      });
    },
    [flushProgressSave],
  );

  const handleNavigateToNote = useCallback(
    (href: ReturnType<typeof noteRoute>) => {
      router.push(href);
    },
    [router],
  );

  if (loading) {
    return (
      <SafeAreaView
        style={[styles.loadingScreen, { backgroundColor: palette.backgroundColor }]}
      >
        <StatusBar style={palette.statusBarStyle} />
        <ActivityIndicator
          size="large"
          color={theme === 'dark' ? '#7CCDB3' : colors.accentPrimary}
        />
        <Text style={[styles.loadingText, { color: palette.inkColor }]}>
          Preparando leitura...
        </Text>
      </SafeAreaView>
    );
  }

  if (!workspace || !workspaceId) {
    return (
      <SafeAreaView style={styles.missingScreen}>
        <StatusBar style="dark" />
        <EmptyState
          title="Livro não encontrado"
          description="Este workspace não está mais disponível na sua biblioteca."
          actionLabel="Voltar para a biblioteca"
          onAction={() => router.replace(libraryRoute())}
        />
      </SafeAreaView>
    );
  }

  return (
    <View
      style={[
        styles.readerRoot,
        {
          backgroundColor: palette.backgroundColor,
          paddingTop: insets.top,
        },
      ]}
    >
      <StatusBar style={palette.statusBarStyle} />

      <PdfCanvas
        fileUri={workspace.fileUri}
        page={currentPage}
        totalPages={totalPages}
        theme={theme}
        navigationMode={navigationMode}
        controlsVisible={controlsVisible}
        fileExists={fileExists}
        onLoadComplete={handleLoadComplete}
        onPageChanged={handlePageChanged}
        onPageSingleTap={handleToggleControls}
        onBack={handleBack}
      />

      <ReaderOverlays
        visible={controlsVisible}
        title={workspace.title}
        currentPage={currentPage}
        totalPages={totalPages}
        activeNotebookName={activeNotebookName}
        theme={theme}
        onBack={handleBack}
        onSelectPage={handleSelectPage}
        onOpenNotebook={() => {
          setControlsVisible(false);
          setQuickNotebookVisible(true);
        }}
        onOpenAppearance={() => {
          setControlsVisible(false);
          setAppearanceVisible(true);
        }}
      />

      <AppearanceSheet
        visible={appearanceVisible}
        theme={theme}
        navigationMode={navigationMode}
        onSelectTheme={handleSelectTheme}
        onSelectNavigationMode={handleSelectNavigationMode}
        onClose={() => setAppearanceVisible(false)}
      />

      <QuickNotebookSheet
        visible={quickNotebookVisible}
        workspaceId={workspaceId}
        currentPage={currentPage}
        notebooks={notebooks}
        activeNotebookId={activeNotebookId}
        onSelectNotebook={handleSelectNotebook}
        onNotebookCreated={handleNotebookCreated}
        onSyncBeforeNavigate={handleSyncBeforeNavigate}
        onNavigateToNote={handleNavigateToNote}
        onJumpToPage={handleSelectPage}
        onClose={() => setQuickNotebookVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
  },
  loadingText: {
    ...typography.bodyMd,
  },
  missingScreen: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
    justifyContent: 'center',
  },
  readerRoot: {
    flex: 1,
  },
});
