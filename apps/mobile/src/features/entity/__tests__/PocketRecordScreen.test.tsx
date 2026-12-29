import { render } from '@testing-library/react-native';

import { PocketRecordScreen } from '../PocketRecordScreen';
import type { Entity } from '../types';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn() },
}));

jest.mock('@/features/saved', () => ({
  entityLibraryRoute: (id: string) => `/entity/${id}`,
  useReaderLibrary: () => ({
    isSaved: () => false,
    toggleSaved: jest.fn(),
  }),
}));

jest.mock('@/features/map', () => {
  const React = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    MapScreen: (props: Record<string, unknown>) =>
      React.createElement(View, { testID: 'mock-map-screen', ...props }),
    MapAttribution: () => React.createElement(View, { testID: 'mock-map-attribution' }),
    zoomForLocationPrecision: () => 9,
  };
});

describe('PocketRecordScreen', () => {
  it('enforces P-03 precision honesty and P-04 quiet map framing', async () => {
    const entity: Entity = {
      id: 'ent_test_neighborhood',
      kind: 'place',
      displayName: 'Greenwood Historic District',
      summary: 'A documented historic neighborhood.',
      topicTags: ['greenwood'],
      jurisdictionLabel: 'Oklahoma',
      locationLabel: 'Tulsa, OK',
      locationPrecision: 'neighborhood',
      relevanceExplanation: 'Documented in this area.',
      historicalContext: 'A historic Black business district in Tulsa.',
      recordMaturity: 'published',
      timeline: [],
      geoAnchor: {
        lat: 36.16,
        lng: -95.986,
        geohash: '9y7z1',
        matchMethod: 'manual',
      },
      revision: {
        releaseId: 'rel_2026_12_28_01',
        generatedAt: '2026-12-28T00:00:00Z',
        recordUpdatedAt: '2026-12-28T00:00:00Z',
      },
      sensitivity: {
        class: 'violence',
        note: 'Documented harm context.',
        basisClaimIds: ['c-disputed'],
      },
      claims: [
        {
          id: 'c-disputed',
          predicate: 'founding_year',
          object: '1908',
          confidenceLevel: 'low',
          dispute: {
            hasDispute: true,
            primaryValue: '1908',
            note: 'Two directories list different years.',
            alternates: [
              { value: '1907', credible: true, kind: 'alternative' },
              { value: '1909', credible: true, kind: 'contradicting' },
            ],
          },
          citation: {
            source: 'archive.org',
            label: 'City Directory',
            withheldReason: 'Scan under review.',
          },
        },
        {
          id: 'c-retracted',
          predicate: 'street_address',
          object: '100 Main St',
          confidenceLevel: 'medium',
          retraction: {
            retractedAt: '2026-06-01T00:00:00Z',
            reason: 'Superseded by census roll.',
          },
        },
      ],
    };

    const { getByTestId, getAllByText, getByText, queryByText } = await render(
      <PocketRecordScreen
        state={{
          kind: 'ready',
          result: {
            status: 'ready',
            entity,
            freshness: { source: 'network', degraded: false, fetchedAt: Date.now() },
          },
        }}
      />,
    );

    // P-03: neighborhood is never called "Exact site"
    expect(queryByText(/Exact site/i)).toBeNull();
    expect(getAllByText(/Neighborhood area/i).length).toBeGreaterThan(0);

    // P-04: quiet record passes mapTone: 'quiet' and reduceMotion to MapScreen
    const mapScreen = getByTestId('mock-map-screen');
    expect(mapScreen.props.reduceMotion).toBe(true);
    const feature = mapScreen.props.source.features[0];
    expect(feature.properties.mapTone).toBe('quiet');

    // Claims honesty: disputes, retractions, withheld reasons, and canonical EvidenceBadge
    expect(getByText(/Sources disagree on this detail/i)).toBeTruthy();
    expect(getByText(/Retracted claim/i)).toBeTruthy();
    expect(getByText(/Scan under review/i)).toBeTruthy();
    expect(getByTestId('record-evidence-badge')).toBeTruthy();
    expect(getByText(/Grade C · 1 source/i)).toBeTruthy();
    expect(getByTestId('what-this-means-evidenceGrades')).toBeTruthy();
    expect(getByTestId('what-this-means-locationPrecision')).toBeTruthy();
  });
});
