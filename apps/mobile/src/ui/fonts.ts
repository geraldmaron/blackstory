/**
 * Brand + Memorial handwriting font loading via `expo-font` + `@expo-google-fonts/*`.
 *
 * Brand stack: Outfit (display), Geist (UI/body), Newsreader (editorial), Geist Mono (data).
 * Memorial stack: Caveat, Patrick Hand, and Shadows Into Light — synchronized identically with
 * `apps/web/src/app/memorial/layout.tsx` and `memorial-names.ts` so every person renders in the
 * exact same calm human hand across web and iOS/Android.
 */
import { useFonts } from 'expo-font';
import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular';
import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium';
import { Geist_600SemiBold } from '@expo-google-fonts/geist/600SemiBold';
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit/600SemiBold';
import { Outfit_700Bold } from '@expo-google-fonts/outfit/700Bold';
import { Outfit_800ExtraBold } from '@expo-google-fonts/outfit/800ExtraBold';
import { Newsreader_400Regular } from '@expo-google-fonts/newsreader/400Regular';
import { Newsreader_400Regular_Italic } from '@expo-google-fonts/newsreader/400Regular_Italic';
import { GeistMono_500Medium } from '@expo-google-fonts/geist-mono/500Medium';
import { Caveat_400Regular } from '@expo-google-fonts/caveat/400Regular';
import { PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand/400Regular';
import { ShadowsIntoLight_400Regular } from '@expo-google-fonts/shadows-into-light/400Regular';

const REGISTERED_FONTS = {
  'Outfit-SemiBold': Outfit_600SemiBold,
  'Outfit-Bold': Outfit_700Bold,
  'Outfit-ExtraBold': Outfit_800ExtraBold,
  'Geist-Regular': Geist_400Regular,
  'Geist-Medium': Geist_500Medium,
  'Geist-SemiBold': Geist_600SemiBold,
  'Newsreader-Regular': Newsreader_400Regular,
  'Newsreader-Italic': Newsreader_400Regular_Italic,
  'GeistMono-Medium': GeistMono_500Medium,
  'Caveat-Regular': Caveat_400Regular,
  'PatrickHand-Regular': PatrickHand_400Regular,
  'ShadowsIntoLight-Regular': ShadowsIntoLight_400Regular,
} as const;

export const MEMORIAL_HANDWRITING_FONTS = [
  'Caveat-Regular',
  'PatrickHand-Regular',
  'ShadowsIntoLight-Regular',
] as const;

export type MemorialHandFont = (typeof MEMORIAL_HANDWRITING_FONTS)[number];

/** Deterministic human hand per remembered name (FNV-1a hash), synchronized with web. */
export function memorialHandFont(name: string): MemorialHandFont {
  let hash = 0x811c9dc5;
  for (let i = 0; i < name.length; i += 1) {
    hash ^= name.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return MEMORIAL_HANDWRITING_FONTS[(hash >>> 0) % MEMORIAL_HANDWRITING_FONTS.length]!;
}

export function useBrandFonts() {
  return useFonts(REGISTERED_FONTS);
}

export function resolveFontFamily(
  familyRole: 'display' | 'uiBody' | 'editorial' | 'dataMono',
  weight: string,
): keyof typeof REGISTERED_FONTS {
  const numericWeight = Number(weight);
  if (familyRole === 'display') {
    if (numericWeight >= 800) return 'Outfit-ExtraBold';
    if (numericWeight >= 700) return 'Outfit-Bold';
    return 'Outfit-SemiBold';
  }
  if (familyRole === 'editorial') return 'Newsreader-Regular';
  if (familyRole === 'dataMono') return 'GeistMono-Medium';
  if (numericWeight >= 600) return 'Geist-SemiBold';
  if (numericWeight >= 500) return 'Geist-Medium';
  return 'Geist-Regular';
}
