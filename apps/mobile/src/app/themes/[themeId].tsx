/**
 * Retired `/themes/[themeId]` route: redirects authored chapter aliases to `/stories/<slug>`
 * and falls back to `/stories`, matching web's permanent 308 redirect table 1:1.
 */
import { Redirect, useLocalSearchParams } from 'expo-router';
import { resolveRetiredThemeHref } from '@/features/themes';

export default function ThemesDetailRedirectRoute() {
  const params = useLocalSearchParams<{ themeId?: string | string[] }>();
  const href = resolveRetiredThemeHref(params.themeId);
  return <Redirect href={href as never} />;
}
