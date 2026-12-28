import { render } from '@testing-library/react-native';
import { normalizeEntity } from '../normalize';
import { IntroSection } from '../sections/IntroSection';
import { fullEntityFixture } from '../testFixtures';

const mockExpoImageProps: Record<string, unknown>[] = [];

jest.mock('expo-image', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    Image: (props: Record<string, unknown>) => {
      mockExpoImageProps.push(props);
      return React.createElement(View, { testID: 'expo-image' });
    },
  };
});

describe('IntroSection photograph', () => {
  // The full fixture carries a credited image and a sensitivity flag.
  const sensitive = normalizeEntity(fullEntityFixture('place'))!;
  const { sensitivity: _s, sensitivityClass: _c, ...plain } = sensitive;

  beforeEach(() => {
    mockExpoImageProps.length = 0;
  });

  it('shows a credited photograph as an exhibit with its credit as the receipt', async () => {
    const { getByTestId, getByText } = await render(<IntroSection entity={plain} />);
    expect(getByTestId('exhibit-label').props.children).toBe('Photograph · date not on record');
    expect(getByTestId('exhibit-crop-marks', { includeHiddenElements: true })).toBeTruthy();
    expect(getByText(plain.primaryImage!.credit)).toBeTruthy();
  });

  it('gives a sensitive record the quiet frame: no crop marks, still credited', async () => {
    const { queryByTestId, getByText } = await render(<IntroSection entity={sensitive} />);
    expect(queryByTestId('exhibit-crop-marks', { includeHiddenElements: true })).toBeNull();
    expect(getByText(sensitive.primaryImage!.credit)).toBeTruthy();
  });

  it('shows no photograph exhibit, and no stand-in picture, when the record has none', async () => {
    const { primaryImage: _image, ...bare } = plain;
    const { queryByTestId } = await render(<IntroSection entity={bare} />);
    expect(queryByTestId('entity-photograph')).toBeNull();
    expect(queryByTestId('image-fallback')).toBeNull();
  });

  it('downsizes Wikimedia Commons URLs via storyDisplayImageUrl while passing non-Commons URLs through unchanged', async () => {
    const commonsOriginal =
      'https://upload.wikimedia.org/wikipedia/commons/a/ab/Historic_Schoolhouse.jpg';

    await render(
      <IntroSection
        entity={{
          ...plain,
          primaryImage: { ...plain.primaryImage!, url: commonsOriginal, width: 1600 },
        }}
      />,
    );
    expect(mockExpoImageProps[0]?.source).toEqual({
      uri: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Historic_Schoolhouse.jpg/960px-Historic_Schoolhouse.jpg',
      headers: { 'User-Agent': 'BlackStory/1.0 (https://blackstory.app; gerald@blackstory.app)' },
    });

    mockExpoImageProps.length = 0;
    const { width: _w, ...imageWithoutWidth } = plain.primaryImage!;
    await render(
      <IntroSection
        entity={{
          ...plain,
          primaryImage: { ...imageWithoutWidth, url: commonsOriginal },
        }}
      />,
    );
    expect(mockExpoImageProps[0]?.source).toEqual({
      uri: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Historic_Schoolhouse.jpg/500px-Historic_Schoolhouse.jpg',
      headers: { 'User-Agent': 'BlackStory/1.0 (https://blackstory.app; gerald@blackstory.app)' },
    });

    mockExpoImageProps.length = 0;
    await render(<IntroSection entity={plain} />);
    expect(mockExpoImageProps[0]?.source).toEqual({
      uri: plain.primaryImage!.url,
      headers: { 'User-Agent': 'BlackStory/1.0 (https://blackstory.app; gerald@blackstory.app)' },
    });
  });
});
