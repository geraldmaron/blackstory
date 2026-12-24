/**
 * Native tactile feedback wrappers over `expo-haptics`.
 *
 * All helpers are fire-and-forget, no-op on web or unsupported hardware, and swallow native
 * rejections so haptics never interrupt navigation or map interactions.
 */
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

function supportsHaptics(): boolean {
  return Platform.OS === 'ios' || Platform.OS === 'android';
}

export function triggerSelectionHaptic(): void {
  if (!supportsHaptics()) return;
  void Haptics.selectionAsync().catch(() => undefined);
}

export function triggerLightImpact(): void {
  if (!supportsHaptics()) return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

export function triggerMediumImpact(): void {
  if (!supportsHaptics()) return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
}

export function triggerSuccessHaptic(): void {
  if (!supportsHaptics()) return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}

export function triggerWarningHaptic(): void {
  if (!supportsHaptics()) return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
}
