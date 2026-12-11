/**
 * DataScreen smoke tests: web `/data` copy, fixture metrics, degraded Census, nav CTAs.
 */
import { fireEvent, render } from '@testing-library/react-native';
import { DataScreen } from '../DataScreen';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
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

describe('DataScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('renders Data title and lede matching web intent', async () => {
    const { getByText } = await render(<DataScreen />);
    expect(getByText('Data behind the archive')).toBeTruthy();
    expect(getByText(/The national census picture, plus published figures/)).toBeTruthy();
  });

  it('says the Census timeline is missing in words, with no stand-in chart', async () => {
    const { getByText, queryByText } = await render(<DataScreen />);
    expect(getByText('Census timeline not on this release yet')).toBeTruthy();
    expect(queryByText('Decade axis')).toBeNull();
  });

  it('opens every figure in Plain, with Numbers one tap away and its sources as the receipt', async () => {
    const { getAllByTestId, queryAllByTestId, getAllByLabelText } = await render(<DataScreen />);
    const plain = getAllByLabelText(/^Plain, View of /);
    expect(plain.length).toBeGreaterThan(0);
    for (const segment of plain) {
      expect(segment.props.accessibilityState).toEqual({ selected: true });
    }
    expect(queryAllByTestId('data-figure-numbers')).toHaveLength(0);
    expect(getAllByTestId('exhibit-receipt').length).toBe(plain.length);

    await fireEvent.press(getAllByLabelText(/^Numbers, View of /)[0]!);
    expect(getAllByTestId('data-figure-numbers')).toHaveLength(1);
    // The table speaks each value with its label.
    expect(getAllByLabelText(/Black families: \$36,420/).length).toBeGreaterThan(0);
  });

  it('renders the juxtaposition callout and no status of its own data feed', async () => {
    const { getByText, queryByText } = await render(<DataScreen />);
    expect(getByText('Juxtaposition')).toBeTruthy();
    expect(queryByText(/fixture/i)).toBeNull();
    expect(queryByText('Deferred')).toBeNull();
    expect(queryByText('Feed status')).toBeNull();
  });

  it('renders fixture wealth values in proportion bars', async () => {
    const { getByText } = await render(<DataScreen />);
    expect(getByText('$36,420')).toBeTruthy();
    expect(getByText('$332,120')).toBeTruthy();
  });

  it('renders fixture wealth and housing metric titles', async () => {
    const { getByText, queryByText } = await render(<DataScreen />);
    // Every figure on this screen is national.
    expect(queryByText(/Cook County/)).toBeNull();
    expect(getByText('Median family net worth, Black vs White')).toBeTruthy();
    expect(getByText('Homeownership by householder race, United States')).toBeTruthy();
    expect(getByText('Imprisonment rate, Black vs White adults')).toBeTruthy();
  });

  it('navigates Explore from the Census empty action', async () => {
    const { getByText } = await render(<DataScreen />);
    fireEvent.press(getByText('Open the Archive map'));
    expect(mockPush).toHaveBeenCalledWith('/archive');
  });

  it('navigates Explore and Methodology from next-step actions', async () => {
    const { getByText } = await render(<DataScreen />);
    fireEvent.press(getByText('Explore the map'));
    expect(mockPush).toHaveBeenCalledWith('/archive');
    fireEvent.press(getByText('Read methodology'));
    expect(mockPush).toHaveBeenCalledWith('/methodology');
  });
});
