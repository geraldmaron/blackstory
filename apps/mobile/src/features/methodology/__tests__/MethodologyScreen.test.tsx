/**
 * MethodologyScreen unit tests: header, four Blender-backed figures, evidence grade meters,
 * and onward trust links.
 */
import { cleanup, fireEvent, render } from '@testing-library/react-native';
import { MAP_PRECISION_PRIVACY_NOTE } from '../MethodologyFigures';
import { MethodologyScreen } from '../MethodologyScreen';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
  useNavigation: () => ({ setOptions: jest.fn() }),
}));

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

describe('MethodologyScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders header, all four Blender figures, and the precision privacy note', async () => {
    const { getByTestId, getByText } = await render(<MethodologyScreen />);

    expect(getByTestId('methodology-screen')).toBeTruthy();
    expect(getByText('Trust')).toBeTruthy();
    expect(getByText('Methodology')).toBeTruthy();
    expect(
      getByText('How records are researched, corroborated, pinned, and corrected.'),
    ).toBeTruthy();

    expect(getByTestId('methodology-figure-gates')).toBeTruthy();
    expect(getByText('Source check')).toBeTruthy();
    expect(getByText('Identity check')).toBeTruthy();
    expect(getByText('Precision check')).toBeTruthy();
    expect(getByText('Corroboration check')).toBeTruthy();
    expect(getByText('Dignity check')).toBeTruthy();

    expect(getByTestId('methodology-figure-corroboration')).toBeTruthy();
    expect(getByText('Two independent archives count')).toBeTruthy();
    expect(getByText('Copies of one source count as one')).toBeTruthy();

    expect(getByTestId('methodology-figure-catalog')).toBeTruthy();
    expect(getByText('Map')).toBeTruthy();
    expect(getByText('List')).toBeTruthy();
    expect(getByText('Record page')).toBeTruthy();

    expect(getByTestId('methodology-figure-precision')).toBeTruthy();
    expect(getByTestId('methodology-precision-plate-dot')).toBeTruthy();
    expect(getByTestId('methodology-precision-plate-ring')).toBeTruthy();
    expect(getByTestId('methodology-precision-plate-none')).toBeTruthy();
    expect(getByText(MAP_PRECISION_PRIVACY_NOTE)).toBeTruthy();
  });

  it('renders plain-language evidence grade definitions with RecordMeter', async () => {
    const { getByTestId, getByText } = await render(<MethodologyScreen />);

    expect(getByText('Well evidenced')).toBeTruthy();
    expect(getByText('Partly evidenced')).toBeTruthy();
    expect(getByText('Thinly evidenced')).toBeTruthy();
    expect(getByText('Not graded')).toBeTruthy();

    expect(getByTestId('methodology-grade-meter-high')).toBeTruthy();
    expect(getByTestId('methodology-grade-meter-medium')).toBeTruthy();
    expect(getByTestId('methodology-grade-meter-low')).toBeTruthy();
    expect(getByTestId('methodology-grade-meter-unrated')).toBeTruthy();
  });

  it('navigates onward to errata, about, faq, and submit', async () => {
    const { getByText } = await render(<MethodologyScreen />);

    await fireEvent.press(getByText('Errata'));
    expect(mockPush).toHaveBeenCalledWith('/errata');

    await fireEvent.press(getByText('About'));
    expect(mockPush).toHaveBeenCalledWith('/about');

    await fireEvent.press(getByText('Questions'));
    expect(mockPush).toHaveBeenCalledWith('/faq');

    await fireEvent.press(getByText('Submit a correction or lead'));
    expect(mockPush).toHaveBeenCalledWith('/submit');
  });
});
