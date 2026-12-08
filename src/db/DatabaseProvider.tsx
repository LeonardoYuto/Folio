import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, space, typography } from '../theme/tokens';
import { toFriendlyErrorMessage } from '../utils/errorMessages';
import { openFolioDatabase, type SqlExecutor } from './client';
import {
  NoteRepository,
  NotebookRepository,
  PreferencesRepository,
  WorkspaceRepository,
} from './repositories';

export interface FolioRepositories {
  db: SqlExecutor;
  workspaces: WorkspaceRepository;
  notebooks: NotebookRepository;
  notes: NoteRepository;
  preferences: PreferencesRepository;
}

const DatabaseContext = createContext<FolioRepositories | null>(null);

export interface FolioDatabaseProviderProps {
  children: ReactNode;
}

/**
 * Inicializa o banco SQLite local do Folio uma única vez no arranque do aplicativo,
 * aplica migrações pendentes e disponibiliza os repositórios via contexto React.
 */
export function FolioDatabaseProvider({ children }: FolioDatabaseProviderProps) {
  const [db, setDb] = useState<SqlExecutor | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const initialize = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const opened = await openFolioDatabase();
      setDb(opened);
    } catch (err) {
      setError(
        toFriendlyErrorMessage(
          err,
          'Não foi possível preparar seus livros e anotações salvos no aparelho.',
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const repositories = useMemo<FolioRepositories | null>(() => {
    if (!db) {
      return null;
    }
    return {
      db,
      workspaces: new WorkspaceRepository(db),
      notebooks: new NotebookRepository(db),
      notes: new NoteRepository(db),
      preferences: new PreferencesRepository(db),
    };
  }, [db]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.accentPrimary} />
      </View>
    );
  }

  if (error || !repositories) {
    return (
      <View style={styles.centered}>
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Não foi possível abrir sua biblioteca</Text>
          <Text style={styles.errorDescription}>
            {error ?? 'Ocorreu um problema inesperado ao acessar o armazenamento local.'}
          </Text>
          <Pressable
            onPress={() => void initialize()}
            accessibilityRole="button"
            accessibilityLabel="Tentar novamente"
            style={({ pressed }) => [styles.retryButton, pressed && styles.retryButtonPressed]}
          >
            <Text style={styles.retryButtonLabel}>Tentar novamente</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return <DatabaseContext.Provider value={repositories}>{children}</DatabaseContext.Provider>;
}

/**
 * Retorna os repositórios SQLite inicializados do Folio.
 * Deve ser chamado apenas por componentes dentro de `FolioDatabaseProvider`.
 */
export function useFolioRepositories(): FolioRepositories {
  const ctx = useContext(DatabaseContext);
  if (!ctx) {
    throw new Error('useFolioRepositories deve ser usado dentro de FolioDatabaseProvider.');
  }
  return ctx;
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  errorCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.bgSurface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: space.xl,
    gap: space.md,
    alignItems: 'center',
  },
  errorTitle: {
    ...typography.headingMd,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  errorDescription: {
    ...typography.bodyMd,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: space.xs,
    backgroundColor: colors.accentPrimary,
    borderRadius: radius.md,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
  },
  retryButtonPressed: {
    opacity: 0.88,
  },
  retryButtonLabel: {
    ...typography.labelMd,
    color: colors.accentOnPrimary,
  },
});
