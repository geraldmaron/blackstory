/**
 * The app's root Home tab (`/`): a first launch opens the documentary Opening once; every
 * returning launch renders the native BlackStory Home experience directly. If the seen marker
 * cannot be read, Home opens immediately so the opening never gates the app.
 */
import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';

import { HomeScreen } from '@/features/home';
import { hasSeenOpening } from '@/features/opening';

export default function HomeTabRoute() {
  const [seen, setSeen] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    let live = true;
    hasSeenOpening().then(
      (result) => {
        if (live) setSeen(result);
      },
      () => {
        if (live) setSeen(true);
      },
    );
    return () => {
      live = false;
    };
  }, []);

  if (seen === undefined) return null;
  if (!seen) return <Redirect href="/opening" />;
  return <HomeScreen />;
}
