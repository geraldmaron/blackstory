/**
 * Headerless stack wrapper for retired `/themes` redirect routes.
 */
import { Stack } from 'expo-router';

export default function ThemesStackLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
