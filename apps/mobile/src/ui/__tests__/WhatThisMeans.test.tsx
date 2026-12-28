import { fireEvent, render } from '@testing-library/react-native';

import { WhatThisMeans } from '../WhatThisMeans';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

describe('WhatThisMeans', () => {
  it('expands plain-meaning summary and bullets when tapped', async () => {
    const { getByRole, queryAllByText, getAllByText, getByText } = await render(
      <WhatThisMeans meaningKey="evidenceGrades" />,
    );

    const trigger = getByRole('button', { name: 'What this means' });
    expect(trigger.props.accessibilityState).toEqual({ expanded: false });
    expect(queryAllByText(/independent primary sources/i)).toHaveLength(0);

    await fireEvent.press(trigger);

    expect(trigger.props.accessibilityState).toEqual({ expanded: true });
    expect(getAllByText(/independent primary sources/i).length).toBeGreaterThan(0);
    expect(getByText(/Read full methodology/i)).toBeTruthy();
  });
});
