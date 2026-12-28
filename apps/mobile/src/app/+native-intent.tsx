/**
 * Expo Router native intent normalizer.
 *
 * Rewrites incoming Universal Links (`https://blackstory.app/...`) and custom-scheme deep links
 * (`blackstory://data`, `blackstory://law/voting-rights-act-1965`, `/history/*`, `/records`,
 * `/more`) through `normalizeMobileDeepLink` before Expo Router matches a route, preserving query
 * strings while rejecting unsafe paths.
 */
import { normalizeMobileDeepLink } from '@/shell/mobile-nav';

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    const parsed = new URL(path, 'https://blackstory.app');
    const isHttp = parsed.protocol === 'http:' || parsed.protocol === 'https:';
    const rawPathname = isHttp
      ? parsed.pathname || '/'
      : `/${[parsed.hostname, parsed.pathname.replace(/^\/+/, '')].filter(Boolean).join('/')}`;

    // Normalize `/history/*` Universal Links cleanly to Explore (`/`) instead of `+not-found`.
    if (rawPathname === '/history' || rawPathname.startsWith('/history/')) {
      return `/${parsed.search}`;
    }
    const normalized = normalizeMobileDeepLink(rawPathname);
    return `${normalized}${parsed.search}`;
  } catch {
    return '/';
  }
}
