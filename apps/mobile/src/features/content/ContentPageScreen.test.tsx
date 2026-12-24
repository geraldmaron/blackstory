/**
 * Tests for ContentPageScreen navigation options: preserves `Stories` back title for narrative
 * stories while leaving `headerBackTitle` untouched on supporting reference pages so `_layout.tsx`
 * keeps `More`.
 */
import { render, waitFor } from '@testing-library/react-native';

import { ContentPageScreen } from './ContentPageScreen';

const mockSetOptions = jest.fn();

jest.mock('expo-router', () => ({
  useNavigation: () => ({ setOptions: mockSetOptions }),
}));

jest.mock('react-native-safe-area-context', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, style }: { children?: unknown; style?: unknown }) =>
      React.createElement(View, { style }, children as never),
    SafeAreaProvider: ({ children }: { children?: unknown }) => children,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

jest.mock('expo-image', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    Image: () => React.createElement(View, { testID: 'expo-image' }),
  };
});

describe('ContentPageScreen navigation options', () => {
  beforeEach(() => {
    mockSetOptions.mockClear();
  });

  it('sets headerBackTitle to Stories for narrative story pages', async () => {
    await render(<ContentPageScreen section="stories" slug="basement-to-m-street" />);
    await waitFor(() => {
      expect(mockSetOptions).toHaveBeenCalledWith(
        expect.objectContaining({ headerBackTitle: 'Stories' }),
      );
    });
  });

  it('does not override headerBackTitle on supporting reference pages', async () => {
    for (const section of ['about', 'faq', 'privacy', 'terms', 'errata'] as const) {
      mockSetOptions.mockClear();
      await render(<ContentPageScreen section={section} slug={section} />);
      await waitFor(() => {
        expect(mockSetOptions).toHaveBeenCalled();
      });
      const lastCall = mockSetOptions.mock.calls.at(-1)?.[0] as Record<string, unknown>;
      expect(lastCall).not.toHaveProperty('headerBackTitle');
    }
  });
});
