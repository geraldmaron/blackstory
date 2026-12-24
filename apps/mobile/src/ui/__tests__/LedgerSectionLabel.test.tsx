/**
 * LedgerSectionLabel — visual separation between section title and meta, hairline rule, and a11y.
 */
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';

import { LedgerSectionLabel } from '../LedgerSectionLabel';
import { themeColors } from '../tokens';

let mockActiveTheme: 'light' | 'dark' = 'light';

jest.mock('../tokens', () => {
  const actual = jest.requireActual('../tokens');
  return {
    ...actual,
    useThemeColors: () => actual.themeColors[mockActiveTheme],
  };
});

describe('LedgerSectionLabel', () => {
  beforeEach(() => {
    mockActiveTheme = 'light';
  });

  it('separates title and meta across the full row width with wrap support', async () => {
    const { getByTestId, getByText, getByRole } = await render(
      <LedgerSectionLabel meta="4 stories" testID="section">
        Start here
      </LedgerSectionLabel>,
    );

    const header = getByRole('header');
    expect(header.props.accessibilityLabel).toBe('Start here, 4 stories');

    const row = getByTestId('section-row');
    const rowStyle = StyleSheet.flatten(row.props.style);
    expect(rowStyle.width).toBe('100%');
    expect(rowStyle.flexDirection).toBe('row');
    expect(rowStyle.flexWrap).toBe('wrap');
    expect(rowStyle.justifyContent).toBe('space-between');

    const titleStyle = StyleSheet.flatten(getByText('Start here').props.style);
    const metaStyle = StyleSheet.flatten(getByText('4 stories').props.style);
    expect(titleStyle.color).toBe(themeColors.light.ink);
    expect(titleStyle.fontSize).toBe(11);
    expect(titleStyle.lineHeight).toBe(15);
    expect(titleStyle.letterSpacing).toBe(1.1);
    expect(metaStyle.color).toBe(themeColors.light.inkMuted);
    expect(metaStyle.fontSize).toBe(11);
    expect(metaStyle.lineHeight).toBe(15);
    expect(metaStyle.letterSpacing).toBe(0.7);
  });

  it('uses dark theme ink and muted contrast roles in dark mode', async () => {
    mockActiveTheme = 'dark';
    const { getByText } = await render(
      <LedgerSectionLabel meta="The long form" ruleAbove>
        Chapters
      </LedgerSectionLabel>,
    );

    const titleStyle = StyleSheet.flatten(getByText('Chapters').props.style);
    const metaStyle = StyleSheet.flatten(getByText('The long form').props.style);
    expect(titleStyle.color).toBe(themeColors.dark.ink);
    expect(metaStyle.color).toBe(themeColors.dark.inkMuted);
  });

  it('renders cleanly without meta and opens with a 2px ink section rule by default', async () => {
    const { getByRole, getByTestId, getByText } = await render(
      <LedgerSectionLabel ruleAbove testID="browse-section">
        Browse
      </LedgerSectionLabel>,
    );
    expect(getByRole('header').props.accessibilityLabel).toBe('Browse');
    expect(getByText('Browse')).toBeTruthy();

    const rule = getByTestId('browse-section-rule', { includeHiddenElements: true });
    const ruleStyle = StyleSheet.flatten(rule.props.style);
    expect(ruleStyle.height).toBe(2);
    expect(ruleStyle.backgroundColor).toBe(themeColors.light.ink);
  });

  it('supports an optional hairline rule weight when requested', async () => {
    const { getByTestId } = await render(
      <LedgerSectionLabel ruleAbove ruleWeight="hairline" testID="quiet-section">
        Notes
      </LedgerSectionLabel>,
    );
    const rule = getByTestId('quiet-section-rule', { includeHiddenElements: true });
    const ruleStyle = StyleSheet.flatten(rule.props.style);
    expect(ruleStyle.height).toBe(StyleSheet.hairlineWidth);
    expect(ruleStyle.backgroundColor).toBe(themeColors.light.border);
  });
});
