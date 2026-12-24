import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import {
  triggerLightImpact,
  triggerMediumImpact,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from './haptics';

describe('haptics helpers', () => {
  const originalOs = Platform.OS;

  afterEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(Platform, 'OS', { value: originalOs, configurable: true });
  });

  it('invokes expo-haptics on iOS', () => {
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });

    triggerSelectionHaptic();
    triggerLightImpact();
    triggerMediumImpact();
    triggerSuccessHaptic();
    triggerWarningHaptic();

    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Medium);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(
      Haptics.NotificationFeedbackType.Success,
    );
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(
      Haptics.NotificationFeedbackType.Warning,
    );
  });

  it('no-ops cleanly on web', () => {
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });

    triggerSelectionHaptic();
    triggerLightImpact();
    triggerMediumImpact();
    triggerSuccessHaptic();
    triggerWarningHaptic();

    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });
});
