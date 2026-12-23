/**
 * The Archive tab's router surface, and the two old tab routes that now forward into it.
 */
import { fireEvent, render } from '@testing-library/react-native';

let mockParams: Record<string, string | string[] | undefined> = {};
let mockFocused = true;
const mockRedirect = jest.fn((_props: unknown) => null);
const mockSetParams = jest.fn();
const mockStatusBar = jest.fn((_props: unknown) => null);

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useIsFocused: () => mockFocused,
  router: { setParams: (params: unknown) => mockSetParams(params), push: jest.fn() },
  Redirect: (props: unknown) => mockRedirect(props),
}));
jest.mock('expo-status-bar', () => ({ StatusBar: (props: unknown) => mockStatusBar(props) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const mockSearchScreenSpy = jest.fn((_props: unknown) => null);
jest.mock('@/features/search', () => ({
  SearchScreen: (props: unknown) => mockSearchScreenSpy(props),
}));

const mockExploreViewSpy = jest.fn((_props: unknown) => null);
jest.mock('@/features/explore', () => ({
  ExploreView: (props: unknown) => mockExploreViewSpy(props),
  useExploreMapSource: () => ({
    loadState: { kind: 'idle' },
    usingDemo: false,
  }),
}));

// eslint-disable-next-line import/first
import ArchiveTabScreen, { parseArchiveView } from './archive';
// eslint-disable-next-line import/first
import ExploreRedirectScreen from './explore';
// eslint-disable-next-line import/first
import RecordsRedirectScreen from './records';

beforeEach(() => {
  mockParams = {};
  mockFocused = true;
  jest.clearAllMocks();
});

describe('Archive tab', () => {
  it('opens on the map, and on the list only when the address says list', async () => {
    expect(parseArchiveView(undefined)).toBe('map');
    expect(parseArchiveView('timeline')).toBe('map');
    expect(parseArchiveView(['list'])).toBe('list');

    await render(<ArchiveTabScreen />);
    expect(mockExploreViewSpy).toHaveBeenCalled();
    expect(mockSearchScreenSpy).not.toHaveBeenCalled();
  });

  it('names the switch on each segment and marks the current view as selected', async () => {
    mockParams = { view: 'list' };
    const { getByLabelText } = await render(<ArchiveTabScreen />);
    expect(getByLabelText('List, Archive view').props.accessibilityState).toEqual({
      selected: true,
    });
    expect(getByLabelText('Map, Archive view').props.accessibilityState).toEqual({
      selected: false,
    });
  });

  it('gives the list the query, kind and era the address carries', async () => {
    mockParams = { view: 'list', q: 'school', kind: 'place', era: '1950s' };
    await render(<ArchiveTabScreen />);
    expect(mockSearchScreenSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        initialQuery: 'school',
        initialKind: 'place',
        initialEra: '1950s',
      }),
    );
  });

  it('drops a malformed era instead of forwarding it raw', async () => {
    mockParams = { view: 'list', era: 'not-a-real-decade-value-thats-too-long' };
    await render(<ArchiveTabScreen />);
    const props = mockSearchScreenSpy.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(props.initialEra).toBeUndefined();
    expect(props.initialQuery).toBeUndefined();
  });

  it('matches StatusBar to the active theme on Map and List, and omits it when unfocused', async () => {
    const { rerender } = await render(<ArchiveTabScreen />);
    // Default jest-expo theme is light (Day Atlas on Map, Archive Paper on List).
    expect(mockStatusBar).toHaveBeenCalledWith({ style: 'dark' });

    mockStatusBar.mockClear();
    mockParams = { view: 'list' };
    await rerender(<ArchiveTabScreen />);
    expect(mockStatusBar).toHaveBeenCalledWith({ style: 'dark' });

    mockStatusBar.mockClear();
    mockFocused = false;
    await rerender(<ArchiveTabScreen />);
    expect(mockStatusBar).not.toHaveBeenCalled();
  });

  it('passes unified 7-facet filters and callbacks to SearchScreen in List view', async () => {
    mockParams = {
      view: 'list',
      q: 'school',
      kind: 'place',
      era: '1950s',
      state: 'NC',
      status: 'active',
      confidence: 'high',
      theme: 'civil-rights',
      tone: 'epicenter',
    };
    await render(<ArchiveTabScreen />);
    const props = mockSearchScreenSpy.mock.calls[0]?.[0] as {
      filters?: Record<string, unknown>;
      onFiltersChange?: (next: Record<string, unknown>) => void;
      onShowFilteredMap?: () => void;
    };
    expect(props.filters).toEqual({
      kind: 'place',
      era: '1950s',
      state: 'NC',
      status: 'active',
      confidence: 'high',
      theme: 'civil-rights',
      tone: 'epicenter',
    });

    props.onShowFilteredMap?.();
    expect(mockSetParams).toHaveBeenCalledWith({
      view: 'map',
      q: 'school',
      kind: 'place',
      era: '1950s',
      state: 'NC',
      status: 'active',
      confidence: 'high',
      theme: 'civil-rights',
      tone: 'epicenter',
    });

    mockSetParams.mockClear();
    props.onFiltersChange?.({ kind: 'place', era: '1950s' });
    expect(mockSetParams).toHaveBeenCalledWith({
      kind: 'place',
      era: '1950s',
      state: '',
      status: '',
      confidence: '',
      theme: '',
      tone: '',
    });
  });

  it('preserves query, kind, era, and map facets when switching between Map and List', async () => {
    mockParams = {
      view: 'map',
      q: 'dunbar',
      kind: 'school',
      era: '1950s',
      state: 'DC',
      theme: 'education',
    };
    const { getByLabelText, rerender } = await render(<ArchiveTabScreen />);
    await fireEvent.press(getByLabelText('List, Archive view'));
    expect(mockSetParams).toHaveBeenCalledWith({
      view: 'list',
      q: 'dunbar',
      kind: 'school',
      era: '1950s',
      state: 'DC',
      theme: 'education',
    });

    mockSetParams.mockClear();
    mockParams = { ...mockParams, view: 'list' };
    await rerender(<ArchiveTabScreen />);
    await fireEvent.press(getByLabelText('Map, Archive view'));
    expect(mockSetParams).toHaveBeenCalledWith({
      view: 'map',
      q: 'dunbar',
      kind: 'school',
      era: '1950s',
      state: 'DC',
      theme: 'education',
    });
  });
});

describe('old tab routes still resolve', () => {
  it('/explore lands on the Archive map with its selected record and filters', async () => {
    mockParams = { selected: 'ent_dunbar_school_001', kind: 'place' };
    await render(<ExploreRedirectScreen />);
    expect(mockRedirect).toHaveBeenCalledWith({
      href: { pathname: '/archive', params: { kind: 'place', selected: 'ent_dunbar_school_001' } },
    });
  });

  it('/records lands on the Archive list with its query, kind and era', async () => {
    mockParams = { q: 'school', kind: 'place', era: '1950s' };
    await render(<RecordsRedirectScreen />);
    expect(mockRedirect).toHaveBeenCalledWith({
      href: {
        pathname: '/archive',
        params: { view: 'list', q: 'school', kind: 'place', era: '1950s' },
      },
    });
  });
});
