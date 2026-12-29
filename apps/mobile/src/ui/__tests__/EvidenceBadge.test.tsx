import { cleanup, render } from '@testing-library/react-native';

import { createLayoutTestWrapper } from '@/ui/layout/testing';
import { EvidenceBadge } from '../EvidenceBadge';

const wrapper = createLayoutTestWrapper();

describe('EvidenceBadge', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders Grade A with source count and accessible summary', async () => {
    const { getByTestId, getByText } = await render(
      <EvidenceBadge tier="high" sourceCount={3} />,
      { wrapper },
    );

    expect(getByText('Grade A · 3 sources')).toBeTruthy();
    expect(getByTestId('evidence-badge').props.accessibilityLabel).toBe(
      'Evidence grade A, 3 sources',
    );
  });

  it('renders Not graded honestly without inventing a fourth letter', async () => {
    const { getByTestId, getByText } = await render(<EvidenceBadge tier="unrated" />, {
      wrapper,
    });

    expect(getByText('Not graded')).toBeTruthy();
    expect(getByTestId('evidence-badge').props.accessibilityLabel).toBe('Evidence not graded');
  });
});
