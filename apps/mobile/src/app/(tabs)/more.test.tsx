/**
 * More tab — native iOS inset-grouped editorial plates, featured icon badges,
 * 2px ink section rules, and framed Appearance plate in both light and dark themes.
 */
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { MOBILE_MORE_SECTIONS } from '@/shell/mobile-nav';
import { radius, themeColors } from '@/ui/tokens';

const mockPush = jest.fn();
const mockOpenInAppWeb = jest.fn((_url: string) => Promise.resolve());
const mockSetPreference = jest.fn();
let mockActiveTheme: 'light' | 'dark' = 'light';

jest.mock('@expo/vector-icons', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    Ionicons: ({ name }: { name: string }) =>
      React.createElement(View, { testID: `ionicon-${name}` }),
  };
});

jest.mock('expo-router', () => ({
  router: {
    push: (href: unknown) => mockPush(href),
  },
}));

jest.mock('@/lib/in-app-browser', () => ({
  openInAppWeb: (url: string) => mockOpenInAppWeb(url),
}));

jest.mock('@/ui/tokens', () => {
  const actual = jest.requireActual('@/ui/tokens');
  return {
    ...actual,
    useThemeColors: () => actual.themeColors[mockActiveTheme],
    useThemePreference: () => ({
      preference: 'system',
      setPreference: mockSetPreference,
    }),
  };
});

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

// eslint-disable-next-line import/first
import MoreScreen from './more';

describe('MoreScreen', () => {
  beforeEach(() => {
    mockActiveTheme = 'light';
    jest.clearAllMocks();
  });

  it('renders featured destinations, section plates, and Appearance plate on Archive Paper', async () => {
    const { getByTestId, getByText } = await render(<MoreScreen />);

    const featured = getByTestId('more-featured-plate');
    const featuredStyle = StyleSheet.flatten(featured.props.style);
    expect(featuredStyle.backgroundColor).toBe(themeColors.light.surface);
    expect(featuredStyle.borderColor).toBe(themeColors.light.border);
    expect(featuredStyle.borderWidth).toBe(StyleSheet.hairlineWidth);
    expect(featuredStyle.borderRadius).toBe(radius.sm);
    expect(featuredStyle.overflow).toBe('hidden');

    expect(getByText('About BlackStory')).toBeTruthy();
    expect(getByText('Watch the opening')).toBeTruthy();
    expect(getByText('Contact & support')).toBeTruthy();
    expect(getByTestId('more-memorial-row')).toBeTruthy();
    expect(getByText('Saved & recent')).toBeTruthy();
    expect(getByText('Inventions & Models')).toBeTruthy();
    // Data is now a primary tab, so More never duplicates it.
    expect(getByText('Presidents')).toBeTruthy();

    for (const section of MOBILE_MORE_SECTIONS) {
      expect(getByTestId(`more-section-${section.id}`)).toBeTruthy();
      expect(getByTestId(`more-plate-${section.id}`)).toBeTruthy();
    }

    const appearancePlate = getByTestId('more-plate-appearance');
    const appearanceStyle = StyleSheet.flatten(appearancePlate.props.style);
    expect(appearanceStyle.backgroundColor).toBe(themeColors.light.surface);
    expect(getByText('Follows your phone, or holds Archive Paper / Obsidian Ink')).toBeTruthy();
  });

  it('adapts plates and 2px ink section rules to dark theme (Obsidian Ink)', async () => {
    mockActiveTheme = 'dark';
    const { getByTestId } = await render(<MoreScreen />);

    const featuredStyle = StyleSheet.flatten(getByTestId('more-featured-plate').props.style);
    expect(featuredStyle.backgroundColor).toBe(themeColors.dark.surface);
    expect(featuredStyle.borderColor).toBe(themeColors.dark.border);

    const rule = getByTestId('more-section-appearance-rule', { includeHiddenElements: true });
    const ruleStyle = StyleSheet.flatten(rule.props.style);
    expect(ruleStyle.height).toBe(2);
    expect(ruleStyle.backgroundColor).toBe(themeColors.dark.ink);
  });

  it('routes featured destinations and switches appearance preference', async () => {
    const { getByText, getByTestId } = await render(<MoreScreen />);

    await fireEvent.press(getByText('About BlackStory'));
    expect(mockPush).toHaveBeenCalledWith('/about');

    await fireEvent.press(getByText('Inventions & Models'));
    expect(mockPush).toHaveBeenCalledWith('/exhibits');

    await fireEvent.press(getByText('Contact & support'));
    expect(mockPush).toHaveBeenCalledWith('/support');

    await fireEvent.press(getByTestId('more-appearance-segmented-dark'));
    expect(mockSetPreference).toHaveBeenCalledWith('dark');
  });

  it('renders an external open-outline icon instead of a push chevron on web-only rows', async () => {
    const { getAllByTestId, getByText } = await render(<MoreScreen />);

    const webRows = MOBILE_MORE_SECTIONS.flatMap((section) =>
      section.rows.filter((row) => row.destination.kind === 'web'),
    );
    const nativeRows = MOBILE_MORE_SECTIONS.flatMap((section) =>
      section.rows.filter((row) => row.destination.kind === 'native'),
    );

    expect(webRows.length).toBeGreaterThan(0);
    expect(getAllByTestId('ionicon-open-outline', { includeHiddenElements: true })).toHaveLength(
      webRows.length,
    );
    // Elevated rows (`about`, `support`, `memorial`) sit in the top plate / sanctuary row rather
    // than inside section plates below, while `Inventions & Models` joins `Collections` and
    // `Saved & recent` sits under `Your Library`.
    const elevatedIds = new Set(['about', 'support', 'memorial']);
    const visibleNativeRows = nativeRows.filter((row) => !elevatedIds.has(row.id));
    // 3 essential top rows + 1 Memorial row + 1 Saved & recent + 1 Inventions & Models + remaining native rows.
    expect(getAllByTestId('ionicon-chevron-forward', { includeHiddenElements: true })).toHaveLength(
      6 + visibleNativeRows.length,
    );

    await fireEvent.press(getByText(webRows[0]!.title));
    expect(mockOpenInAppWeb).toHaveBeenCalledWith(
      (webRows[0]!.destination as { kind: 'web'; href: string }).href,
    );
  });
});
