import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { SectionActionPill } from '../SectionActionPill';
import { CHROME_MAX_FONT_SCALE, radius, themeColors } from '../tokens';

let mockActiveTheme: 'light' | 'dark' = 'light';

jest.mock('../tokens', () => {
  const actual = jest.requireActual('../tokens');
  return {
    ...actual,
    useThemeColors: () => actual.themeColors[mockActiveTheme],
  };
});

describe('SectionActionPill', () => {
  beforeEach(() => {
    mockActiveTheme = 'light';
  });

  it('renders label, optional icon, and chevron, and fires onPress', async () => {
    const onPress = jest.fn();
    const screen = await render(
      <SectionActionPill
        icon="stories"
        label="All stories"
        accessibilityLabel="See all stories"
        accessibilityHint="Opens the Stories reading collection"
        onPress={onPress}
        testID="stories-pill"
      />,
    );

    const pill = screen.getByTestId('stories-pill');
    expect(pill.props.accessibilityRole).toBe('button');
    expect(pill.props.accessibilityLabel).toBe('See all stories');
    expect(pill.props.accessibilityHint).toBe('Opens the Stories reading collection');
    expect(pill.props.hitSlop).toBe(7);

    const style = StyleSheet.flatten(
      typeof pill.props.style === 'function'
        ? pill.props.style({ pressed: false })
        : pill.props.style,
    );
    expect(style.minHeight).toBe(30);
    expect(style.borderRadius).toBe(radius.full);
    expect(style.borderWidth).toBe(1);
    expect(style.borderColor).toBe(themeColors.light.borderControl);
    expect(style.backgroundColor).toBe(themeColors.light.surface);

    const label = screen.getByText('All stories');
    expect(label.props.maxFontSizeMultiplier).toBe(CHROME_MAX_FONT_SCALE);
    expect(screen.getByTestId('sf-symbol-book', { includeHiddenElements: true })).toBeTruthy();

    await fireEvent.press(pill);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('adapts pill surface and border tokens in dark theme and supports icon-free labels', async () => {
    mockActiveTheme = 'dark';
    const screen = await render(
      <SectionActionPill label="See all" onPress={jest.fn()} testID="plain-pill" />,
    );

    const pill = screen.getByTestId('plain-pill');
    expect(pill.props.accessibilityLabel).toBe('See all');
    const style = StyleSheet.flatten(pill.props.style);
    expect(style.borderColor).toBe(themeColors.dark.borderControl);
    expect(style.backgroundColor).toBe(themeColors.dark.surface);
  });
});
