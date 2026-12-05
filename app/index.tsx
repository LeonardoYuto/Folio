import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function LibraryScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.brand}>Folio</Text>
          <Text style={styles.subtitle}>
            Biblioteca pessoal de livros e cadernos de estudo
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>Salvo no aparelho</Text>
          </View>
          <Text style={styles.cardTitle}>Nenhum livro importado ainda</Text>
          <Text style={styles.cardBody}>
            Quando você importar um PDF, o Folio cria uma cópia offline dedicada e prepara seu
            primeiro caderno de anotações.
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
    paddingTop: 16,
    gap: 24,
  },
  header: {
    gap: 4,
  },
  brand: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '600',
    color: '#161B18',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#55605A',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DDE2DA',
    padding: 20,
    gap: 12,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#E3EFEA',
    borderColor: '#B8D6CA',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: '#1F4E43',
  },
  cardTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    color: '#161B18',
  },
  cardBody: {
    fontSize: 14,
    lineHeight: 20,
    color: '#55605A',
  },
});
