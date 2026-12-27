/**
 * "Cited in": the record side of the story-record link, and its empty-state rule.
 *
 * The rule under test is that the beat DISAPPEARS when no story cites the record, deliberately
 * unlike sparse beats that show `RecordGapNotice`. Most of the catalog has no long-form written
 * about it, so a permanent notice would name a gap on every record that has none.
 */
import { fireEvent, render } from '@testing-library/react-native';

import { normalizeEntity } from '../normalize';
import { CitedInSection } from '../sections/CitedInSection';
import { fullEntityFixture } from '../testFixtures';

describe('CitedInSection', () => {
  it('lists each citing story with the relation stated in words', async () => {
    const entity = normalizeEntity(fullEntityFixture('place'))!;
    const { getByTestId, getByText } = await render(
      <CitedInSection citingStories={entity.citingStories ?? []} />,
    );
    expect(getByTestId('entity-cited-in-section')).toBeTruthy();
    expect(getByText('Blockbusting')).toBeTruthy();
    expect(getByText('mapped in')).toBeTruthy();
    expect(getByText('Zoning')).toBeTruthy();
    expect(getByText('referenced in')).toBeTruthy();
  });

  it('renders nothing at all when no story cites the record', async () => {
    const { queryByTestId } = await render(<CitedInSection citingStories={[]} />);
    expect(queryByTestId('entity-cited-in-section')).toBeNull();
  });

  it('opens a story by slug, never by the site href', async () => {
    const entity = normalizeEntity(fullEntityFixture('place'))!;
    const onOpenStory = jest.fn();
    const { getByLabelText } = await render(
      <CitedInSection citingStories={entity.citingStories ?? []} onOpenStory={onOpenStory} />,
    );
    fireEvent.press(getByLabelText(/Blockbusting, mapped in this record/i));
    expect(onOpenStory).toHaveBeenCalledWith('blockbusting');
  });
});
