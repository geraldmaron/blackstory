/**
 * `/saved` route for the on-device Saved & recent reader library.
 */
import { useLayoutEffect } from 'react';
import { useNavigation } from 'expo-router';

import { SavedScreen } from '@/features/saved';
import { useEditionStackBack } from '@/shell/use-edition-stack-back';

export default function SavedRoute() {
  const navigation = useNavigation();

  useEditionStackBack({
    fallbackHref: '/archive',
    accessibilityHint: 'Returns to Archive when there is no previous screen',
  });

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Saved & recent',
      headerTitle: 'Saved & recent',
      headerBackTitle: 'Back',
      headerLargeTitle: false,
      headerBackButtonDisplayMode: 'minimal',
    });
  }, [navigation]);

  return <SavedScreen />;
}
