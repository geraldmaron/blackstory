/**
 * In-app web browser helper for opening canonical https:// BlackStory pages without bouncing
 * readers out to Safari or Chrome. Falls back to Linking.openURL if the native browser sheet
 * fails, and rejects non-https or malformed URLs up front.
 */
import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

export type InAppWebResult = 'opened' | 'failed' | 'rejected';

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * Validates and normalizes an https:// URL. Rejects http:, javascript:, data:, custom schemes,
 * control characters, and malformed URLs.
 */
export function parseSafeHttpsUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || hasControlChar(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export type OpenInAppWebOptions = {
  readonly toolbarColor?: string;
  readonly controlsColor?: string;
};

/**
 * Opens an https:// URL in an in-app browser sheet (`PAGE_SHEET` on iOS, Custom Tabs on Android),
 * falling back to the system browser via `Linking.openURL` if the sheet throws.
 */
export async function openInAppWeb(
  rawUrl: string,
  appearance?: OpenInAppWebOptions,
): Promise<InAppWebResult> {
  const url = parseSafeHttpsUrl(rawUrl);
  if (!url) return 'rejected';

  try {
    const options = WebBrowser.WebBrowserPresentationStyle
      ? {
          presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
          ...(appearance?.toolbarColor ? { toolbarColor: appearance.toolbarColor } : {}),
          ...(appearance?.controlsColor ? { controlsColor: appearance.controlsColor } : {}),
        }
      : undefined;
    await WebBrowser.openBrowserAsync(url, options);
    return 'opened';
  } catch {
    try {
      await Linking.openURL(url);
      return 'opened';
    } catch {
      return 'failed';
    }
  }
}
