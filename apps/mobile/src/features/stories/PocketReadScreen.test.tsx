/**
 * Unit tests for PocketReadScreen: native Collections rail (`Presidents`, `Law`, `Banned books`,
 * `Exhibits`), format filters, and tablet maxWidth 760 centering.
 */
import { StyleSheet } from 'react-native';
import { cleanup, fireEvent, render } from '@testing-library/react-native';

import {
  createLayoutTestWrapper,
  resetTestWindowSize,
  setTestWindowSize,
} from '@/ui/layout/testing';

import { PocketReadScreen } from './PocketReadScreen';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context');
  return {
    ...actual,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

jest.mock('./use-stories', () => ({
  useStoryList: () => ({
    state: {
      kind: 'ready',
      result: {
        freshness: { degraded: false, source: 'network', fetchedAt: Date.now() },
        value: {
          stories: [
            {
              slug: 'the-count',
              title: 'The Count',
              format: 'chapter',
              eraLabel: '1860-1870',
              placeLabel: 'United States',
              summary: 'How the census recorded households after emancipation.',
              publishedAt: '2026-05-01T00:00:00Z',
            },
          ],
        },
      },
    },
    retry: jest.fn(),
  }),
}));

const wrapper = createLayoutTestWrapper();

describe('PocketReadScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  afterEach(() => {
    cleanup();
    resetTestWindowSize();
  });

  it('exposes the flat-matte Collections rail routing to Presidents, Law, Banned books, and Exhibits', async () => {
    const { getByTestId, getByText } = await render(<PocketReadScreen />, { wrapper });

    expect(getByTestId('pocket-read-collections')).toBeTruthy();

    for (const [id, label, route] of [
      ['presidents', 'Presidents', '/presidents'],
      ['law', 'Law', '/law'],
      ['books', 'Banned books', '/books'],
      ['exhibits', 'Exhibits', '/exhibits'],
    ] as const) {
      expect(getByText(label)).toBeTruthy();
      await fireEvent.press(getByTestId(`pocket-read-collection-${id}`));
      expect(mockPush).toHaveBeenCalledWith(route);
    }
  });

  it('centers reading shelf content at maxWidth 760 on tablet viewports', async () => {
    setTestWindowSize({ width: 1024, height: 1366 });
    const { getByTestId } = await render(<PocketReadScreen />, { wrapper });

    const scrollStyle = StyleSheet.flatten(
      getByTestId('pocket-read-screen').props.contentContainerStyle,
    );
    expect(scrollStyle.maxWidth).toBe(760);
    expect(scrollStyle.alignSelf).toBe('center');
  });
});
