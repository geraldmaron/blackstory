/**
 * Retired `/themes` route: redirects to `/stories`, matching web's permanent 308 redirect.
 */
import { Redirect } from 'expo-router';
import { RETIRED_THEMES_FALLBACK_HREF } from '@/features/themes';

export default function ThemesBrowseRedirectRoute() {
  return <Redirect href={RETIRED_THEMES_FALLBACK_HREF} />;
}
