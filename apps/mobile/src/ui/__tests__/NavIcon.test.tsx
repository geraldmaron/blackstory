/**
 * NavIcon — native Apple SF Symbols on iOS, Ionicons fallback on non-iOS platforms,
 * selected `.fill` variants, and light/dark theme contrast roles.
 */
import { Platform } from 'react-native';
import { render } from '@testing-library/react-native';

import { NavIcon, navIconForEntityKind, sfSymbolForNavIcon, type NavIconName } from '../NavIcon';
import { themeColors } from '../tokens';

let mockActiveTheme: 'light' | 'dark' = 'light';

jest.mock('../tokens', () => {
  const actual = jest.requireActual('../tokens');
  return {
    ...actual,
    useThemeColors: () => actual.themeColors[mockActiveTheme],
  };
});

const ALL_NAV_ICONS: readonly NavIconName[] = [
  'explore',
  'stories',
  'records',
  'more',
  'search',
  'about',
  'questions',
  'privacy',
  'terms',
  'errata',
  'methodology',
  'correction',
  'data',
  'books',
  'collection',
  'submit',
  'support',
  'memorial',
  'time',
  'evidence',
  'source',
  'design',
  'home',
  'story',
  'place',
  'school',
  'event',
  'institution',
  'person',
  'law',
  'case',
  'movement',
  'organization',
  'publication',
  'artifact',
  'invention',
  'other',
];

describe('NavIcon', () => {
  beforeEach(() => {
    mockActiveTheme = 'light';
  });

  it('renders native SF Symbols on iOS with regular and selected .fill variants', async () => {
    const idle = await render(<NavIcon name="explore" size={22} />);
    const idleSymbol = idle.getByTestId('sf-symbol-map', { includeHiddenElements: true });
    expect(idleSymbol.props['data-symbol-name']).toBe('map');
    expect(idleSymbol.props['data-tint-color']).toBe(themeColors.light.inkMuted);

    const active = await render(<NavIcon name="explore" size={22} selected />);
    const activeSymbol = active.getByTestId('sf-symbol-map.fill', { includeHiddenElements: true });
    expect(activeSymbol.props['data-symbol-name']).toBe('map.fill');
    expect(activeSymbol.props['data-tint-color']).toBe(themeColors.light.accent);
  });

  it('uses dark theme tint colors in dark mode and honors explicit color overrides', async () => {
    mockActiveTheme = 'dark';
    const active = await render(<NavIcon name="data" selected />);
    const symbol = active.getByTestId('sf-symbol-chart.bar.fill', { includeHiddenElements: true });
    expect(symbol.props['data-tint-color']).toBe(themeColors.dark.accent);

    const custom = await render(<NavIcon name="artifact" color={themeColors.dark.ink} />);
    const customSymbol = custom.getByTestId('sf-symbol-cube', { includeHiddenElements: true });
    expect(customSymbol.props['data-tint-color']).toBe(themeColors.dark.ink);
  });

  it('falls back to Ionicons on Android without mounting SymbolView', async () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      const screen = await render(<NavIcon name="stories" selected />);
      expect(
        screen.queryByTestId('sf-symbol-book.fill', { includeHiddenElements: true }),
      ).toBeNull();
    } finally {
      os.restore();
    }
  });

  it('maps every semantic NavIconName to an SF Symbol and maps entity kinds cleanly', () => {
    for (const name of ALL_NAV_ICONS) {
      expect(sfSymbolForNavIcon(name, false).length).toBeGreaterThan(0);
      expect(sfSymbolForNavIcon(name, true).length).toBeGreaterThan(0);
    }

    expect(navIconForEntityKind('person')).toBe('person');
    expect(navIconForEntityKind('invention')).toBe('invention');
    expect(navIconForEntityKind('unknown-kind')).toBe('other');
  });
});
