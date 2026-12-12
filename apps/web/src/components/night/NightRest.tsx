'use client';

/**
 * A page where place is not the subject (a method page, a form, a list of terms) has no map. The
 * stage stays mounted so the next map page opens lit; while this page is up it sleeps.
 */
import { useEffect } from 'react';
import { useNightStage } from './NightStage';

export function NightRest() {
  const { engine } = useNightStage();
  useEffect(() => {
    if (!engine) return undefined;
    engine.asleep = true;
    return () => {
      engine.asleep = false;
    };
  }, [engine]);
  return null;
}
