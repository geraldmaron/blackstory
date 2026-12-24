/**
 * Stack route for `/memorial` — names-forward remembrance list (web `/memorial` parity).
 * Keeps the stack header title blank so "Memorial" is not repeated above the quiet wall (P-01).
 */
import { useLayoutEffect } from 'react';
import { useNavigation } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { MemorialScreen } from '@/features/memorial';
import { useEditionStackBack } from '@/shell/use-edition-stack-back';
import { themeColors } from '@/ui/tokens';

export default function MemorialRoute() {
  const navigation = useNavigation();
  useEditionStackBack({
    fallbackHref: '/more',
    accessibilityHint: 'Returns to More when there is no previous screen',
  });
  useLayoutEffect(() => {
    navigation.setOptions({
      title: '',
      headerStyle: { backgroundColor: themeColors.dark.canvas },
      headerTintColor: themeColors.dark.ink,
    });
  }, [navigation]);
  return (
    <>
      <StatusBar style="light" />
      <MemorialScreen />
    </>
  );
}
