import { useEffect } from 'react';
import { Stack, SplashScreen } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FolioDatabaseProvider } from '../src/db/DatabaseProvider';
import { useFolioFonts } from '../src/theme/fonts';
import { colors } from '../src/theme/tokens';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFolioFonts();

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <FolioDatabaseProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bgCanvas },
          }}
        >
          <Stack.Screen
            name="reader/[workspaceId]"
            getId={({ params }) => {
              const wsId = params?.workspaceId;
              return Array.isArray(wsId) ? wsId[0] : wsId;
            }}
          />
        </Stack>
      </FolioDatabaseProvider>
    </SafeAreaProvider>
  );
}
