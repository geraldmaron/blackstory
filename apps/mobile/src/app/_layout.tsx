/**
 * Root Expo Router layout. Enumerated routes govern deep links; unmatched paths use the safe
 * not-found route and matched parameters are validated by their destinations. AppProviders owns
 * bootstrap, transport and observability so routes share one runtime.
 */
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppProviders } from '@/runtime';
import { useEditionStackScreenOptions } from '@/shell/edition-chrome';
import { useBrandFonts, useThemeName } from '@/ui';

SplashScreen.preventAutoHideAsync().catch(() => {
  // Already hidden or unsupported on this platform (e.g. web) — non-fatal.
});

function EditionStack() {
  const screenOptions = useEditionStackScreenOptions();
  const themeName = useThemeName();

  return (
    <>
      <StatusBar style={themeName === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={screenOptions}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="opening" options={{ headerShown: false, title: 'The opening' }} />
        <Stack.Screen name="books" options={{ headerShown: false, title: 'Banned books' }} />
        <Stack.Screen name="law" options={{ headerShown: false, title: 'Law' }} />
        <Stack.Screen name="presidents" options={{ headerShown: false, title: 'Presidents' }} />
        <Stack.Screen
          name="utility"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: [0.78, 0.94],
            sheetGrabberVisible: true,
            sheetCornerRadius: 20,
            title: 'Library & Settings',
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="memorial"
          options={{
            title: 'Memorial',
            headerBackTitle: 'Back',
            headerShown: true,
          }}
        />
        <Stack.Screen name="themes" options={{ headerShown: false, title: 'Themes' }} />
        <Stack.Screen
          name="submit"
          options={{
            title: 'Submit',
            headerBackTitle: 'Back',
            headerShown: true,
          }}
        />
        {/* The Stories stack owns its own header; the group renders none of its own. Leaving a
          route unregistered here is what made `/stories/{slug}` show the raw segment "stories"
          as a title with a second back chevron under the stack's own. */}
        <Stack.Screen name="stories" options={{ headerShown: false, title: 'Stories' }} />
        <Stack.Screen name="about" options={{ title: 'About', headerBackTitle: 'Back' }} />
        <Stack.Screen name="faq" options={{ title: 'Questions', headerBackTitle: 'Back' }} />
        <Stack.Screen
          name="methodology"
          options={{ title: 'Methodology', headerBackTitle: 'Back' }}
        />
        <Stack.Screen name="errata" options={{ title: 'Errata', headerBackTitle: 'Back' }} />
        <Stack.Screen name="privacy" options={{ title: 'Privacy', headerBackTitle: 'Back' }} />
        <Stack.Screen name="terms" options={{ title: 'Terms', headerBackTitle: 'Back' }} />
        <Stack.Screen name="support" options={{ title: 'Support', headerBackTitle: 'Back' }} />
        {/* Legacy `/learn/...` addresses redirect on mount and render nothing. */}
        <Stack.Screen name="learn" options={{ headerShown: false }} />
        <Stack.Screen
          name="entity/[id]"
          options={{
            title: 'Record',
            headerBackTitle: 'Back',
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="exhibits"
          options={{
            title: 'Inventions & Models',
            headerBackTitle: 'Back',
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="saved"
          options={{
            title: 'Saved & recent',
            headerBackTitle: 'Back',
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="filters-sheet"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: [0.6, 0.92],
            sheetGrabberVisible: true,
            sheetCornerRadius: 16,
            title: 'Filters',
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="color-key-sheet"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: [0.6, 0.92],
            sheetGrabberVisible: true,
            sheetCornerRadius: 16,
            title: 'Color key',
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="corrections/submit"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: [0.6, 0.92],
            sheetGrabberVisible: true,
            sheetCornerRadius: 16,
            title: 'Submit a correction',
            headerShown: true,
          }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useBrandFonts();

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <AppProviders>
        <EditionStack />
      </AppProviders>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
