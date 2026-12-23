/**
 * Cover safety rules (P-04, docs/ui/DESIGN.md section 9.3): only explicitly cleared archival
 * document covers and presidential portraits may appear on front index screens.
 */
import type { StoryListItemV1 } from '@repo/public-contracts/v1/story';
import { frontSafeCover } from './cover-safety';

const SAMPLE_IMAGE = {
  url: 'https://images.blackstory.app/sample.jpg',
  alt: 'Sample archival image',
  credit: 'National Archives',
};

function makeStory(over: Partial<StoryListItemV1>): StoryListItemV1 {
  return {
    slug: 'example',
    title: 'Example',
    summary: 'Summary text.',
    format: 'chapter',
    eraLabel: '1900–1950',
    placeLabel: 'United States',
    publishedAt: '2026-08-01',
    webPath: '/stories/example',
    ...over,
  };
}

describe('frontSafeCover', () => {
  it('allows explicitly cleared archival document covers', () => {
    const theCount = makeStory({ slug: 'the-count', heroImage: SAMPLE_IMAGE });
    const buyingAHome = makeStory({ slug: 'buying-a-home', heroImage: SAMPLE_IMAGE });

    expect(frontSafeCover(theCount)).toEqual(SAMPLE_IMAGE);
    expect(frontSafeCover(buyingAHome)).toEqual(SAMPLE_IMAGE);
  });

  it('allows portraits for any entry in the presidents collection', () => {
    const lincoln = makeStory({
      slug: 'abraham-lincoln',
      format: 'entry',
      collection: {
        id: 'presidents',
        label: 'Presidents',
        position: 16,
        positionLabel: '16th president',
      },
      heroImage: SAMPLE_IMAGE,
      webPath: '/presidents/abraham-lincoln',
    });

    expect(frontSafeCover(lincoln)).toEqual(SAMPLE_IMAGE);
  });

  it('hides harm-adjacent and unlisted story covers on front screens', () => {
    const gap = makeStory({
      slug: 'the-gap-that-never-closed',
      heroImage: {
        url: 'https://images.blackstory.app/greenwood-postcard.jpg',
        alt: 'Postcard of Greenwood burning',
        credit: 'Tulsa Historical Society',
      },
    });
    const unlisted = makeStory({ slug: 'nolan-wells', heroImage: SAMPLE_IMAGE });
    const otherCollection = makeStory({
      slug: 'redlining-case',
      collection: { id: 'themes', label: 'Themes', position: 1 },
      heroImage: SAMPLE_IMAGE,
    });

    expect(frontSafeCover(gap)).toBeUndefined();
    expect(frontSafeCover(unlisted)).toBeUndefined();
    expect(frontSafeCover(otherCollection)).toBeUndefined();
  });

  it('returns undefined when heroImage is absent even for front-safe slugs or collections', () => {
    expect(frontSafeCover(makeStory({ slug: 'the-count' }))).toBeUndefined();
    expect(
      frontSafeCover(
        makeStory({
          slug: 'george-washington',
          collection: { id: 'presidents', label: 'Presidents', position: 1 },
        }),
      ),
    ).toBeUndefined();
  });
});
