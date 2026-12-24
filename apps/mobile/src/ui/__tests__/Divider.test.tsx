import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { Divider } from '../Divider';
import { themeColors } from '../tokens';

let mockActiveTheme: 'light' | 'dark' = 'light';

jest.mock('../tokens', () => {
  const actual = jest.requireActual('../tokens');
  return {
    ...actual,
    useThemeColors: () => actual.themeColors[mockActiveTheme],
  };
});

describe('Divider', () => {
  beforeEach(() => {
    mockActiveTheme = 'light';
  });

  it('is hidden from assistive tech (purely decorative) and defaults to a border hairline', async () => {
    const { getByTestId } = await render(<Divider testID="divider" />);
    // Divider marks itself hidden from assistive tech by design, so the
    // default query (which excludes hidden elements) must opt back in here.
    const divider = getByTestId('divider', { includeHiddenElements: true });
    expect(divider.props.accessibilityElementsHidden).toBe(true);
    expect(divider.props.importantForAccessibility).toBe('no-hide-descendants');

    const style = StyleSheet.flatten(divider.props.style);
    expect(style.height).toBe(StyleSheet.hairlineWidth);
    expect(style.backgroundColor).toBe(themeColors.light.border);
  });

  it('draws a 2px ink rule when weight is section in both themes', async () => {
    const light = await render(<Divider weight="section" testID="section-rule" />);
    const lightStyle = StyleSheet.flatten(
      light.getByTestId('section-rule', { includeHiddenElements: true }).props.style,
    );
    expect(lightStyle.height).toBe(2);
    expect(lightStyle.backgroundColor).toBe(themeColors.light.ink);

    mockActiveTheme = 'dark';
    const dark = await render(<Divider weight="section" testID="dark-section-rule" />);
    const darkStyle = StyleSheet.flatten(
      dark.getByTestId('dark-section-rule', { includeHiddenElements: true }).props.style,
    );
    expect(darkStyle.height).toBe(2);
    expect(darkStyle.backgroundColor).toBe(themeColors.dark.ink);
  });
});
