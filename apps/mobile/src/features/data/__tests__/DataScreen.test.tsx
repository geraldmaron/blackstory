/**
 * DataScreen smoke tests: web `/data` copy, fixture metrics, degraded Census, nav CTAs.
 */
import * as Haptics from 'expo-haptics';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { space } from '@/ui';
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
    jest.clearAllMocks();
    mockPush.mockClear();
  });

  it('renders Data title and lede matching web intent', async () => {
    const { getByText } = await render(<DataScreen />);
    expect(getByText('Data behind the archive')).toBeTruthy();
    expect(getByText(/Two trajectories at once/)).toBeTruthy();
  });

  it('draws the census share figure with its highest, lowest and latest readings', async () => {
    const { getByText, getAllByText, getByLabelText, queryByText } = await render(<DataScreen />);
    expect(getByText('Black share of the U.S. population at each census')).toBeTruthy();
    expect(
      getByLabelText(
        'One bar for each census from 1790 to 2020. Highest, 1790: 19.3%. Lowest, 1930: 9.7%. Latest, 2020: 12.4%. Every census is in Numbers.',
      ),
    ).toBeTruthy();
    expect(getByText(/United States · 1790 to 2020/)).toBeTruthy();
    expect(getAllByText(/United States · 1900 to 2025/).length).toBeGreaterThan(0);
    expect(getByText(/United States \(federal\) · FY2014 to FY2025/)).toBeTruthy();
    expect(
      getByText(/Bundled core figures \(20 series · 2 v5 exhibits\) as of December 26, 2026/),
    ).toBeTruthy();
    expect(
      getByText(
        '2000: Census added multiracial reporting, creating a break in single-race series.',
      ),
    ).toBeTruthy();
    expect(queryByText('Census timeline not on this release yet')).toBeNull();
  });

  it('shows each figure directly with an optional data table toggle and sources as the receipt', async () => {
    const { getAllByTestId, queryAllByTestId, getAllByLabelText } = await render(<DataScreen />);
    const toggles = getAllByTestId('data-figure-table-toggle');
    expect(toggles.length).toBeGreaterThan(0);
    for (const toggle of toggles) {
      expect(toggle.props.accessibilityState).toEqual({ expanded: false });
    }
    expect(queryAllByTestId('data-figure-numbers')).toHaveLength(0);
    expect(getAllByTestId('exhibit-receipt').length).toBe(toggles.length);

    await fireEvent.press(toggles[0]!);
    expect(getAllByTestId('data-figure-numbers')).toHaveLength(1);
    // The table speaks each value with its label.
    // The first figure is the census share; its table lists every census.
    expect(getAllByLabelText('1790: 19.3% · 757,208')).toHaveLength(1);
    expect(getAllByLabelText('2020: 12.4% · 41,104,200')).toHaveLength(1);
  });

  it('collapses the reading guide by default and expands to show the comparison caution once', async () => {
    const { getAllByText, getByTestId, queryByTestId, queryByText } = await render(<DataScreen />);

    expect(getByTestId('data-orientation-disclosure')).toBeTruthy();
    expect(getByTestId('data-orientation-toggle').props.accessibilityState).toEqual({
      expanded: false,
    });
    expect(queryByTestId('data-orientation-body')).toBeNull();
    expect(queryByText(/don’t show that one caused the other/)).toBeNull();

    await fireEvent.press(getByTestId('data-orientation-toggle'));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    expect(getByTestId('data-orientation-toggle').props.accessibilityState).toEqual({
      expanded: true,
    });
    expect(getByTestId('data-orientation-body')).toBeTruthy();
    expect(getAllByText(/don’t show that one caused the other/)).toHaveLength(1);
    expect(queryByText(/single cause|prove a cause/)).toBeNull();
    expect(queryByText(/did not vanish/)).toBeNull();
    expect(queryByText(/Juxtaposition/)).toBeNull();
    expect(queryByText(/Phase 1/)).toBeNull();
    expect(queryByText('Metrics defined')).toBeNull();
    expect(queryByText(/fixture/i)).toBeNull();
    expect(queryByText('Deferred')).toBeNull();
    expect(queryByText('Feed status')).toBeNull();
  });

  it('frames every data figure on an editorial plate and groups next-step links', async () => {
    const { getAllByTestId, getByTestId } = await render(<DataScreen />);
    expect(getAllByTestId('data-figure-plate').length).toBeGreaterThan(0);
    expect(getByTestId('data-next-group')).toBeTruthy();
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
    expect(getByText(/Homeownership by householder race, United States/)).toBeTruthy();
    expect(getByText('Imprisonment rate, Black vs White adults')).toBeTruthy();
    expect(getByText('High school completion (ages 25+), 1940 to 2023')).toBeTruthy();
    expect(getByText('Maternal mortality rate, 2018 to 2023')).toBeTruthy();
    expect(getByText('Black Members of Congress by Congress, 1869 to 2025')).toBeTruthy();
  });

  it('renders the health, work and vote figure titles', async () => {
    const { getByText } = await render(<DataScreen />);
    for (const title of [
      'Life expectancy at birth, 1900 to 2024',
      'Infant mortality, 1915 to 2024',
      'Unemployment rate, 1972 to 2025',
      'Poverty rate, 1973 to 2025',
      'Median household income, 1972 to 2025',
      'Turnout in presidential elections, 1980 to 2024',
    ]) {
      expect(getByText(title)).toBeTruthy();
    }
  });

  it('draws the registration figure with a summary label and a Numbers row per state', async () => {
    const { getByText, getByLabelText, getAllByLabelText } = await render(<DataScreen />);
    const title = 'Registration before and after the Voting Rights Act, ten Southern states';
    expect(getByText(title)).toBeTruthy();
    expect(
      getByLabelText(/Lowest before the Act: Mississippi, 6\.7% before and 59\.8% after/),
    ).toBeTruthy();
    await fireEvent.press(getByLabelText(`View data table for ${title}`));
    expect(getAllByLabelText('Mississippi: 6.7% before · 59.8% after')).toHaveLength(1);
  });

  it('navigates to the Archive map from the census section', async () => {
    const { getByText } = await render(<DataScreen />);
    await fireEvent.press(getByText('Open the Archive map'));
    expect(mockPush).toHaveBeenCalledWith('/archive');
  });

  it('navigates Explore and Methodology from next-step actions', async () => {
    const { getByText } = await render(<DataScreen />);
    await fireEvent.press(getByText('Explore the map'));
    expect(mockPush).toHaveBeenCalledWith('/archive');
    await fireEvent.press(getByText('Read methodology'));
    expect(mockPush).toHaveBeenCalledWith('/methodology');
  });

  it('shows a horizontal jump rail for each figure section and fires selection haptic on tap', async () => {
    const { getByLabelText, getByTestId } = await render(<DataScreen />);
    const rail = getByTestId('data-jump-rail');
    expect(rail.props.horizontal).toBe(true);
    expect(StyleSheet.flatten(rail.props.contentContainerStyle).paddingRight).toBe(space['4']);
    for (const name of [
      'Population',
      'Wealth',
      'Housing',
      'Education',
      'Justice',
      'Health',
      'Work',
      'Voting',
    ]) {
      expect(getByLabelText(`${name} section`)).toBeTruthy();
    }
    // The scroll itself is checked on the simulator; jest has no layout to scroll to.
    await fireEvent.press(getByLabelText('Voting section'));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });
});
