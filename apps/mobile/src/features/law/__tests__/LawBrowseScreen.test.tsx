/**
 * Tests for Law browse screen: catalog rows, keyboard behavior, and large-type chip scaling.
 */
import { fireEvent, render } from '@testing-library/react-native';

import { LawBrowseScreen } from '../LawBrowseScreen';
import { resetTestWindowSize, setTestWindowSize } from '@/ui/layout/testing';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
  },
}));

describe('LawBrowseScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  afterEach(resetTestWindowSize);

  it('renders catalog pulse, keyboard-safe scroller, and at least one law row', async () => {
    const { getByText, getByLabelText, getByTestId, queryByText } = await render(
      <LawBrowseScreen />,
    );
    expect(getByText('Law')).toBeTruthy();
    expect(getByText('Catalog pulse')).toBeTruthy();
    expect(getByText('July 2026')).toBeTruthy();
    expect(getByText('How to read this collection')).toBeTruthy();
    expect(queryByText(/rel_20260723/)).toBeNull();
    expect(queryByText(/How to read this room/i)).toBeNull();
    expect(getByText('Not legal advice')).toBeTruthy();
    expect(getByLabelText('Search law catalog')).toBeTruthy();
    expect(getByText(/Civil Rights Act of 1964/i)).toBeTruthy();

    expect(getByTestId('law-keyboard-avoiding')).toBeTruthy();
    const scrollView = getByTestId('law-catalog-scroll');
    expect(scrollView.props.keyboardShouldPersistTaps).toBe('handled');
    expect(scrollView.props.keyboardDismissMode).toBe('on-drag');
    expect(scrollView.props.automaticallyAdjustKeyboardInsets).toBe(true);
  });

  it('pushes detail when a row is pressed', async () => {
    const { getByText } = await render(<LawBrowseScreen />);
    await fireEvent.press(getByText(/Civil Rights Act of 1964/i));
    expect(mockPush).toHaveBeenCalledWith('/law/civil-rights-act-1964');
  });

  it('keeps kind filter chips to one line at ordinary text sizes', async () => {
    setTestWindowSize({ width: 402, height: 874, fontScale: 1 });
    const { getByText } = await render(<LawBrowseScreen />);
    expect(getByText('All kinds').props.numberOfLines).toBe(1);
  });

  it('scales kind filter chip line clamp at accessibility text sizes', async () => {
    setTestWindowSize({ width: 402, height: 874, fontScale: 3.1 });
    const { getByText } = await render(<LawBrowseScreen />);
    expect(getByText('All kinds').props.numberOfLines).toBe(3);
  });

  it('frames rows in a flat-matte surface plate and sorts by Chronological, Newest, and A to Z', async () => {
    const { getByTestId, getAllByTestId } = await render(<LawBrowseScreen />);
    expect(getByTestId('law-catalog-plate')).toBeTruthy();
    expect(getByTestId('law-sort-bar')).toBeTruthy();

    const rowSlugs = () =>
      getAllByTestId(/^law-row-/).map((node) => String(node.props.testID).replace('law-row-', ''));

    // Default Chronological starts with 1865 Thirteenth Amendment and ends with 2023 SFFA.
    expect(getByTestId('law-sort-chronological').props.accessibilityState.checked).toBe(true);
    const chrono = rowSlugs();
    expect(chrono[0]).toBe('thirteenth-amendment');
    expect(chrono[chrono.length - 1]).toBe('students-for-fair-admissions-v-harvard');

    // Newest reverses chronological order.
    await fireEvent.press(getByTestId('law-sort-newest'));
    expect(getByTestId('law-sort-newest').props.accessibilityState.checked).toBe(true);
    const newest = rowSlugs();
    expect(newest[0]).toBe('students-for-fair-admissions-v-harvard');
    expect(newest[newest.length - 1]).toBe('thirteenth-amendment');

    // A to Z orders alphabetically.
    await fireEvent.press(getByTestId('law-sort-alpha'));
    expect(getByTestId('law-sort-alpha').props.accessibilityState.checked).toBe(true);
    const alpha = rowSlugs();
    expect(alpha[0]).toBe('42-usc-1983');
    expect(alpha[alpha.length - 1]).toBe('voting-rights-act-1965');
  });

  it('filters law entries by kind chip while keeping the active sort', async () => {
    const { getByTestId, getAllByTestId } = await render(<LawBrowseScreen />);
    await fireEvent.press(getByTestId('law-kind-landmark-case'));

    const slugs = getAllByTestId(/^law-row-/).map((node) =>
      String(node.props.testID).replace('law-row-', ''),
    );
    expect(slugs).toEqual([
      'brown-v-board-of-education',
      'shelby-county-v-holder',
      'students-for-fair-admissions-v-harvard',
    ]);
  });
});
