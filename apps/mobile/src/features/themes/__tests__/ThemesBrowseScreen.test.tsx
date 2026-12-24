/**
 * Smoke tests for Themes browse screen.
 */
import { fireEvent, render } from '@testing-library/react-native';

import { ThemesBrowseScreen } from '../ThemesBrowseScreen';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
  },
}));

jest.mock('expo-image', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    Image: () => React.createElement(View, { testID: 'expo-image' }),
  };
});

describe('ThemesBrowseScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('renders method notice, pulse, and published collection rows without internal jargon', async () => {
    const { getByText, getByLabelText, queryByLabelText, queryByText } = await render(
      <ThemesBrowseScreen />,
    );
    expect(getByText('Themes')).toBeTruthy();
    expect(queryByLabelText('BlackStory')).toBeNull();
    expect(getByText(/Policy-impact collections/)).toBeTruthy();
    expect(getByText('Published collections')).toBeTruthy();
    expect(getByText('Juxtaposition, not causation')).toBeTruthy();
    expect(getByText('Catalog pulse')).toBeTruthy();
    expect(getByText('July 2026')).toBeTruthy();
    expect(getByLabelText('Search themes')).toBeTruthy();
    expect(getByText(/Housing segregation/i)).toBeTruthy();

    expect(queryByText(/reading room/i)).toBeNull();
    expect(queryByText(/P0 live/i)).toBeNull();
    expect(queryByText(/Priority P/i)).toBeNull();
    expect(queryByText(/curated fixture/i)).toBeNull();
    expect(queryByText(/Live warehouse refresh/i)).toBeNull();
    expect(queryByText(/theme-impact-rel_/)).toBeNull();
  });

  it('pushes theme detail when a P0 row is pressed', async () => {
    const { getByText } = await render(<ThemesBrowseScreen />);
    fireEvent.press(getByText(/Housing segregation/i));
    expect(mockPush).toHaveBeenCalledWith('/themes/redlining');
  });
});
