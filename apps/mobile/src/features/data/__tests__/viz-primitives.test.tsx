/**
 * Unit tests for Data visualization helpers (proportion math and labels).
 */
import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { GroupedSeriesMetric } from '../GroupedSeriesMetric';
import { ProportionBar } from '../ProportionBar';
import { RacePairMetric } from '../RacePairMetric';
import { SparklineStrip } from '../SparklineStrip';
import { DATA_INDICATOR_FIXTURE_BUNDLE } from '../indicator-snapshot';

jest.mock('react-native-safe-area-context', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, style }: { children?: unknown; style?: unknown }) =>
      React.createElement(View, { style }, children as never),
    SafeAreaProvider: ({ children }: { children?: unknown }) => children,
  };
});

describe('ProportionBar', () => {
  it('renders labels and formatted values for a race pair', async () => {
    const { getByText } = await render(
      <ProportionBar
        rows={[
          { label: 'Black families', value: 44_900, unit: 'usd', accent: true },
          { label: 'White non-Hispanic families', value: 285_000, unit: 'usd' },
        ]}
      />,
    );
    expect(getByText('Black families')).toBeTruthy();
    expect(getByText('$44,900')).toBeTruthy();
    expect(getByText('$285,000')).toBeTruthy();
  });

  it('returns null when max value is zero', async () => {
    const { queryByText } = await render(
      <ProportionBar rows={[{ label: 'Empty', value: 0, unit: 'percent' }]} />,
    );
    expect(queryByText('Empty')).toBeNull();
  });
});

describe('SparklineStrip', () => {
  it('renders period labels for homeownership fixture', async () => {
    const { getByText } = await render(
      <SparklineStrip series={DATA_INDICATOR_FIXTURE_BUNDLE.nationalHomeownership} />,
    );
    expect(getByText('1900')).toBeTruthy();
    expect(getByText('2025')).toBeTruthy();
    expect(getByText('Black householder')).toBeTruthy();
  });

  it('keeps a missing value missing and gives each period both values in words', async () => {
    const base = DATA_INDICATOR_FIXTURE_BUNDLE.nationalHomeownership;
    const { getByLabelText, getByText } = await render(
      <SparklineStrip
        series={{
          ...base,
          points: [
            { period: '1990', values: { black: 37.1, white_nh: 63.8 } },
            { period: '2000', values: { white_nh: 66.7 } },
          ],
        }}
      />,
    );
    expect(
      getByLabelText('1990: Black householder 37.1%, White / White non-Hispanic householder 63.8%'),
    ).toBeTruthy();
    expect(
      getByLabelText(
        '2000: Black householder not available, White / White non-Hispanic householder 66.7%',
      ),
    ).toBeTruthy();
    // Both values are printed under each pair of bars.
    expect(getByText('37.1%')).toBeTruthy();
    expect(getByText('63.8%')).toBeTruthy();
    expect(getByText('66.7%')).toBeTruthy();
    // Not "0%": the period was not measured.
    expect(getByText('n/a')).toBeTruthy();
  });

  it('preserves proportional bar heights for small modern values alongside tall historical benchmarks', async () => {
    const { getByLabelText } = await render(
      <SparklineStrip series={DATA_INDICATOR_FIXTURE_BUNDLE.infantMortality} />,
    );
    const period2024 = getByLabelText('2024: Black 10.5 per 1,000, White 4.6 per 1,000');
    const barsContainer = period2024.children[0] as unknown as {
      children: { props: { style: StyleProp<ViewStyle> } }[];
    };
    const blackHeight = StyleSheet.flatten(barsContainer.children[0]!.props.style)?.height;
    const whiteHeight = StyleSheet.flatten(barsContainer.children[1]!.props.style)?.height;
    expect(typeof blackHeight).toBe('number');
    expect(typeof whiteHeight).toBe('number');
    expect(blackHeight as number).toBeGreaterThan((whiteHeight as number) * 2);
  });
});

describe('GroupedSeriesMetric and RacePairMetric', () => {
  it('flags unequal fiscal-year intervals on federalDrugSentences', async () => {
    const { getByText } = await render(
      <GroupedSeriesMetric series={DATA_INDICATOR_FIXTURE_BUNDLE.federalDrugSentences} />,
    );
    expect(
      getByText(
        'Selected benchmark years at unequal intervals; open View table for all reported periods.',
      ),
    ).toBeTruthy();
  });

  it('prints ratio values with explicit "to 1" unit in Numbers table', async () => {
    const { getByTestId, getByText } = await render(
      <RacePairMetric series={DATA_INDICATOR_FIXTURE_BUNDLE.wealthComparison} />,
    );
    await fireEvent.press(getByTestId('data-figure-table-toggle'));
    expect(getByText('9.1 to 1')).toBeTruthy();
  });
});
