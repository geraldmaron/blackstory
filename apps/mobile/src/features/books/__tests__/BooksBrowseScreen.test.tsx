/**
 * Tests for Banned books browse screen: virtualized FlatList, search filtering, and routing.
 */
import { fireEvent, render } from '@testing-library/react-native';

import { BooksBrowseScreen } from '../BooksBrowseScreen';
import { BOOKS_ABOUT, BOOKS_CATALOG } from '../books-copy';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
  },
}));

describe('BooksBrowseScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('renders catalog pulse, virtualized list settings, footer, and initial rows', async () => {
    const { getByText, getByLabelText, getByTestId, queryByText } = await render(
      <BooksBrowseScreen />,
    );
    expect(getByText('Banned books')).toBeTruthy();
    expect(getByText('Catalog pulse')).toBeTruthy();
    expect(getByText('Cited reports')).toBeTruthy();
    expect(getByText(/Updated July 2026\./)).toBeTruthy();
    expect(queryByText('Curated seed')).toBeNull();
    expect(queryByText(/2026-07-28\.1/)).toBeNull();
    expect(getByLabelText('Search banned books')).toBeTruthy();
    expect(getByTestId('books-catalog-list').props.data.length).toBeGreaterThan(0);
    expect(getByText(BOOKS_ABOUT.title)).toBeTruthy();

    expect(getByTestId('books-keyboard-avoiding')).toBeTruthy();
    const list = getByTestId('books-catalog-list');
    expect(list.props.keyboardShouldPersistTaps).toBe('handled');
    expect(list.props.keyboardDismissMode).toBe('on-drag');
    expect(list.props.automaticallyAdjustKeyboardInsets).toBe(true);
  });

  it('pushes detail when an initial row is pressed', async () => {
    const { getByTestId, getByText } = await render(<BooksBrowseScreen />);
    const first = (
      getByTestId('books-catalog-list').props.data as readonly {
        readonly title: string;
        readonly slug: string;
      }[]
    )[0]!;
    await fireEvent.press(getByText(first.title));
    expect(mockPush).toHaveBeenCalledWith(`/books/${first.slug}`);
  });

  it('filters titles via search and pushes detail for matching book', async () => {
    const { getByLabelText, getByText } = await render(<BooksBrowseScreen />);
    await fireEvent.changeText(getByLabelText('Search banned books'), 'Bluest Eye');
    await fireEvent.press(getByText(/The Bluest Eye/i));
    expect(mockPush).toHaveBeenCalledWith('/books/the-bluest-eye');
  });

  it('renders empty state when search matches no titles', async () => {
    const { getByLabelText, getByText } = await render(<BooksBrowseScreen />);
    await fireEvent.changeText(getByLabelText('Search banned books'), 'zzzz-no-such-title');
    expect(getByText(BOOKS_CATALOG.emptyTitle)).toBeTruthy();
  });

  it('sorts books by Most challenged, A to Z, and Newest', async () => {
    const { getByTestId } = await render(<BooksBrowseScreen />);
    expect(getByTestId('books-sort-bar')).toBeTruthy();

    const listData = () =>
      getByTestId('books-catalog-list').props.data as readonly {
        readonly title: string;
        readonly challengeCount: number;
        readonly publishedDate: string;
      }[];

    // Default Most challenged puts highest challengeCount first.
    expect(getByTestId('books-sort-most-challenged').props.accessibilityState.checked).toBe(true);
    const challenged = listData();
    expect(challenged[0]!.challengeCount).toBeGreaterThanOrEqual(challenged[1]!.challengeCount);
    expect(challenged[0]!.challengeCount).toBeGreaterThanOrEqual(
      challenged[challenged.length - 1]!.challengeCount,
    );

    // A to Z sorts strictly alphabetically.
    await fireEvent.press(getByTestId('books-sort-alpha'));
    expect(getByTestId('books-sort-alpha').props.accessibilityState.checked).toBe(true);
    const alpha = listData();
    expect(alpha[0]!.title.localeCompare(alpha[1]!.title)).toBeLessThanOrEqual(0);
    expect(alpha[0]!.title).toBe('All American Boys');

    // Newest sorts descending by publication year.
    await fireEvent.press(getByTestId('books-sort-newest'));
    expect(getByTestId('books-sort-newest').props.accessibilityState.checked).toBe(true);
    const newest = listData();
    expect(Number(newest[0]!.publishedDate.slice(0, 4))).toBeGreaterThanOrEqual(
      Number(newest[newest.length - 1]!.publishedDate.slice(0, 4)),
    );
  });

  it('filters books by Multi-state and decade chips and resets with All titles', async () => {
    const { getByTestId } = await render(<BooksBrowseScreen />);
    expect(getByTestId('books-filter-bar')).toBeTruthy();

    const listData = () =>
      getByTestId('books-catalog-list').props.data as readonly {
        readonly stateCodes: readonly string[];
        readonly publishedDate: string;
      }[];

    const total = listData().length;

    await fireEvent.press(getByTestId('books-filter-multi-state'));
    const multiState = listData();
    expect(multiState.length).toBeGreaterThan(0);
    expect(multiState.length).toBeLessThan(total);
    expect(multiState.every((row) => row.stateCodes.length >= 2)).toBe(true);

    await fireEvent.press(getByTestId('books-filter-decade-1970s'));
    const seventies = listData();
    expect(seventies.length).toBeGreaterThan(0);
    expect(seventies.every((row) => row.publishedDate.startsWith('197'))).toBe(true);

    await fireEvent.press(getByTestId('books-filter-all'));
    expect(listData().length).toBe(total);
  });
});
