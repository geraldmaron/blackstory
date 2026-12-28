/**
 * Unit tests for NightGlassSurface OS Reduce Transparency fallback (P-06 Amendment 2026-12-23).
 */
import { AccessibilityInfo, Platform, StyleSheet, Text } from 'react-native';
import { act, render, waitFor } from '@testing-library/react-native';

import { nightStage } from '../tokens';

let mockGlassAvailable = true;

jest.mock('expo-glass-effect', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    isLiquidGlassAvailable: () => mockGlassAvailable,
    GlassView: ({
      children,
      testID,
      style,
      ...rest
    }: {
      children?: unknown;
      testID?: string;
      style?: unknown;
    }) =>
      React.createElement(
        View,
        {
          testID: testID ?? 'native-glass-view',
          accessibilityHint: 'expo-glass-view',
          style,
          ...rest,
        },
        children as never,
      ),
  };
});

// eslint-disable-next-line import/first
import { NightGlassSurface } from '../NightGlassSurface';

describe('NightGlassSurface — P-06 Reduce Transparency contract', () => {
  const originalOS = Platform.OS;
  let isReduceTransparencySpy: jest.SpyInstance;
  let addEventListenerSpy: jest.SpyInstance;
  let changeListener: ((enabled: boolean) => void) | null = null;
  let mockRemove: jest.Mock;

  beforeEach(() => {
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
    mockGlassAvailable = true;
    changeListener = null;
    mockRemove = jest.fn();
    isReduceTransparencySpy = jest
      .spyOn(AccessibilityInfo, 'isReduceTransparencyEnabled')
      .mockResolvedValue(false);
    addEventListenerSpy = jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((
      eventName: string,
      handler: (enabled: boolean) => void,
    ) => {
      if (eventName === 'reduceTransparencyChanged') {
        changeListener = handler;
      }
      return { remove: mockRemove };
    }) as unknown as typeof AccessibilityInfo.addEventListener);
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
    isReduceTransparencySpy.mockRestore();
    addEventListenerSpy.mockRestore();
  });

  it('uses native GlassView when iOS Liquid Glass is available and Reduce Transparency is off', async () => {
    const { getByTestId } = await render(
      <NightGlassSurface testID="surface">
        <Text>Controls</Text>
      </NightGlassSurface>,
    );

    const surface = getByTestId('surface');
    expect(surface.props.accessibilityHint).toBe('expo-glass-view');
    expect(StyleSheet.flatten(surface.props.style).backgroundColor).toBe(nightStage.glassFill);
  });

  it('falls back to solid matte glassDeep when OS Reduce Transparency is initially enabled', async () => {
    isReduceTransparencySpy.mockResolvedValueOnce(true);

    const { getByTestId } = await render(
      <NightGlassSurface testID="surface">
        <Text>Controls</Text>
      </NightGlassSurface>,
    );

    await waitFor(() => {
      const surface = getByTestId('surface');
      expect(surface.props.accessibilityHint).toBeUndefined();
      expect(StyleSheet.flatten(surface.props.style).backgroundColor).toBe(nightStage.glassDeep);
    });
  });

  it('switches live to solid matte and cleans up when reduceTransparencyChanged fires', async () => {
    const { getByTestId, unmount } = await render(
      <NightGlassSurface testID="surface">
        <Text>Controls</Text>
      </NightGlassSurface>,
    );

    expect(getByTestId('surface').props.accessibilityHint).toBe('expo-glass-view');
    expect(changeListener).not.toBeNull();

    await act(async () => {
      changeListener?.(true);
    });

    const solidSurface = getByTestId('surface');
    expect(solidSurface.props.accessibilityHint).toBeUndefined();
    expect(StyleSheet.flatten(solidSurface.props.style).backgroundColor).toBe(nightStage.glassDeep);

    await act(async () => {
      changeListener?.(false);
    });

    expect(getByTestId('surface').props.accessibilityHint).toBe('expo-glass-view');

    await act(async () => {
      await unmount();
    });
    expect(mockRemove).toHaveBeenCalledTimes(1);
  });

  it('honors the explicit solid prop even when Reduce Transparency is off', async () => {
    const { getByTestId } = await render(
      <NightGlassSurface solid testID="surface">
        <Text>Controls</Text>
      </NightGlassSurface>,
    );

    const surface = getByTestId('surface');
    expect(surface.props.accessibilityHint).toBeUndefined();
    expect(StyleSheet.flatten(surface.props.style).backgroundColor).toBe(nightStage.glassDeep);
  });
});
