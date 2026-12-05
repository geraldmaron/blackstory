import type { MapColorScheme } from '../../lib/map-experience/dignity-style';

export function readDocumentColorScheme(): MapColorScheme {
  // The plate follows the reader's theme (owner, 2026-12-04: both themes on every surface). The
  // theme is the stored choice on `<html data-theme>`, never the OS setting.
  if (typeof document === 'undefined') return 'dark';
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}
