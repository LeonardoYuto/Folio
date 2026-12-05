import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { libraryRoute, readerRoute, unwrapRouteParam } from '@/navigation/routes';

type WorkspaceRouteParams = {
  id?: string | string[];
};

export default function WorkspaceScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<WorkspaceRouteParams>();
  const workspaceId = unwrapRouteParam(params.id);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace(libraryRoute());
  };

  const handleOpenReader = () => {
    if (!workspaceId) {
      return;
    }
    router.push(readerRoute(workspaceId));
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar para a biblioteca"
            onPress={handleBack}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>Voltar</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Workspace do livro</Text>
          <Text style={styles.description}>
            Aqui ficam o resumo da leitura, o progresso salvo e os cadernos organizados para este
            livro.
          </Text>

          {workspaceId ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Abrir leitor de PDF"
              onPress={handleOpenReader}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>Abrir leitor</Text>
            </Pressable>
          ) : (
            <Text style={styles.emptyNotice}>Livro não identificado.</Text>
          )}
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
    gap: 12,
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
  primaryButton: {
    marginTop: 4,
    alignSelf: 'flex-start',
    backgroundColor: '#1F4E43',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  primaryButtonText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  emptyNotice: {
    fontSize: 13,
    lineHeight: 18,
    color: '#B42318',
  },
});
