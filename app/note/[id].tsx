import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  libraryRoute,
  notebookRoute,
  parsePositivePageParam,
  readerRoute,
  unwrapRouteParam,
} from '@/navigation/routes';

type NoteRouteQueryParams = {
  id?: string | string[];
  source?: string | string[];
  page?: string | string[];
  workspaceId?: string | string[];
  notebookId?: string | string[];
};

export default function NoteScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<NoteRouteQueryParams>();

  const noteId = unwrapRouteParam(params.id);
  const source = unwrapRouteParam(params.source);
  const page = parsePositivePageParam(params.page);
  const workspaceId = unwrapRouteParam(params.workspaceId);
  const notebookId = unwrapRouteParam(params.notebookId);

  const isFromReader = source === 'reader' && page !== undefined;
  const backLabel = isFromReader
    ? `Voltar para Pág. ${page}`
    : source === 'notebook'
      ? 'Voltar para o caderno'
      : 'Voltar';

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    if (isFromReader && workspaceId) {
      router.replace(readerRoute(workspaceId, page));
      return;
    }
    if (notebookId) {
      router.replace(notebookRoute(notebookId));
      return;
    }
    router.replace(libraryRoute());
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={backLabel}
            onPress={handleBack}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>{backLabel}</Text>
          </Pressable>

          {page !== undefined ? (
            <View style={styles.pageChip}>
              <Text style={styles.pageChipText}>Pág. {page}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Nota de estudo</Text>
          <Text style={styles.description}>
            {noteId
              ? 'Área preparada para edição de anotações com salvamento automático e atalhos para páginas do livro.'
              : 'Nota não identificada.'}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F7F8F5',
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 20,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  backButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#EEF1EC',
  },
  backButtonText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    color: '#161B18',
  },
  pageChip: {
    backgroundColor: '#E3EFEA',
    borderColor: '#B8D6CA',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  pageChipText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: '#1F4E43',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DDE2DA',
    padding: 20,
    gap: 10,
  },
  title: {
    fontSize: 21,
    lineHeight: 27,
    fontWeight: '600',
    color: '#161B18',
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    color: '#55605A',
  },
});
