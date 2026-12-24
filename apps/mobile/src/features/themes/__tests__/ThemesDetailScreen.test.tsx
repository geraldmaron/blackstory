/**
 * Smoke tests for Themes detail screen.
 */
import { render } from '@testing-library/react-native';

import { ThemesDetailScreen } from '../ThemesDetailScreen';

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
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

describe('ThemesDetailScreen', () => {
  it('renders redlining packets with method stance and no redundant brand lockup or priority code', async () => {
    const { getByText, getAllByText, queryByLabelText, queryByText } = await render(
      <ThemesDetailScreen themeId="redlining" />,
    );
    expect(getByText(/Housing segregation/i)).toBeTruthy();
    expect(queryByLabelText('BlackStory')).toBeNull();
    expect(queryByText(/Priority P/i)).toBeNull();
    expect(getAllByText(/Juxtaposition, not causation/i).length).toBeGreaterThan(0);
    expect(getAllByText('Packet').length).toBeGreaterThan(0);
  });

  it('shows empty state for unknown theme ids', async () => {
    const { getByText } = await render(<ThemesDetailScreen themeId="not_a_theme" />);
    expect(getByText('Theme not found')).toBeTruthy();
  });
});
