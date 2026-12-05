import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { libraryRoute, unwrapRouteParam } from '@/navigation/routes';

type NotebookRouteParams = {
  id?: string | string[];
};

export default function NotebookScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<NotebookRouteParams>();
  const notebookId = unwrapRouteParam(params.id);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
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
            accessibilityLabel="Voltar para o workspace"
            onPress={handleBack}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>Voltar</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Caderno de notas</Text>
          <Text style={styles.description}>
            {notebookId
              ? 'Suas notas de estudo e atalhos para páginas do livro ficarão reunidos neste caderno.'
              : 'Caderno não identificado.'}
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
