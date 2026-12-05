import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  libraryRoute,
  parsePositivePageParam,
  unwrapRouteParam,
  workspaceRoute,
} from '@/navigation/routes';

type ReaderRouteParams = {
  workspaceId?: string | string[];
  page?: string | string[];
};

export default function ReaderScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<ReaderRouteParams>();
  const workspaceId = unwrapRouteParam(params.workspaceId);
  const currentPage = parsePositivePageParam(params.page) ?? 1;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace(workspaceId ? workspaceRoute(workspaceId) : libraryRoute());
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar para o workspace do livro"
            onPress={handleBack}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>Voltar</Text>
          </Pressable>

          <View style={styles.pageBadge}>
            <Text style={styles.pageBadgeText}>Pág. {currentPage}</Text>
          </View>
        </View>

        <View style={styles.readerCanvas}>
          <Text style={styles.title}>Leitor de PDF</Text>
          <Text style={styles.description}>
            {workspaceId
              ? `Leitura preparada na página ${currentPage} com salvamento automático de progresso.`
              : 'Livro não identificado para leitura.'}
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
    paddingBottom: 20,
    gap: 16,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  pageBadge: {
    backgroundColor: '#E3EFEA',
    borderColor: '#B8D6CA',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  pageBadgeText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: '#1F4E43',
  },
  readerCanvas: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DDE2DA',
    padding: 24,
    justifyContent: 'center',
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
