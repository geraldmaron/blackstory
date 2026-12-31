import { render } from '@testing-library/react-native';
import { Badge } from '../Badge';
import { statusColors, themeColors } from '../tokens';

describe('Badge', () => {
  it('renders the non-color cue text for a status badge (never relies on color alone)', async () => {
    const { getByText } = await render(<Badge kind="status" status="error" />);
    expect(getByText('Error')).toBeTruthy();
  });

  it('renders the non-color cue text for a confidence badge', async () => {
    const { getByText } = await render(<Badge kind="confidence" level="high" />);
    expect(getByText('High confidence')).toBeTruthy();
  });

  it('keeps cue label in theme ink and drives the status rule from generated tokens', async () => {
    const { getByText, getByTestId } = await render(<Badge kind="status" status="dispute" />);
    const style = getByText('Disputed').props.style;
    const flattened = Array.isArray(style) ? Object.assign({}, ...style) : style;
    expect(flattened.color).toBe(themeColors.dark.ink);
    const rule = getByTestId('badge-status-rule', { includeHiddenElements: true });
    const ruleStyle = Array.isArray(rule.props.style)
      ? Object.assign({}, ...rule.props.style)
      : rule.props.style;
    expect(ruleStyle.backgroundColor).toBe(statusColors.dark.dispute.border);
  });

  it('keeps confidence label in theme ink alongside the rising 3-bar meter', async () => {
    const { getByText } = await render(<Badge kind="confidence" level="low" />);
    const style = getByText('Low confidence').props.style;
    const flattened = Array.isArray(style) ? Object.assign({}, ...style) : style;
    expect(flattened.color).toBe(themeColors.dark.ink);
  });
});
