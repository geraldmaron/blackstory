import { act, fireEvent, render } from '@testing-library/react-native';
import { AccessibilityInfo, Text, View } from 'react-native';
import { EntityDetailScreen } from '../EntityDetailScreen';
import { normalizeEntity } from '../normalize';
import type { EntityDetailState } from '../useEntityDetail';
import {
  ALL_KINDS,
  claimWithMalformedCitationUrl,
  claimWithNoCitation,
  entityWithMaliciouslyLargeNarrative,
  entityWithMaliciousText,
  entityWithSelfReferencingNeighbor,
  entityWithUnclearedImageRights,
  entityWithZeroClaims,
  fullEntityFixture,
  minimalEntityFixture,
} from '../testFixtures';
import { buildIntroMetaLine } from '../sections/IntroSection';

jest.mock('expo-image', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View: RNView } = require('react-native');
  return {
    Image: () => React.createElement(RNView, { testID: 'expo-image' }),
  };
});

function readyState(raw: Record<string, unknown>, degraded = false): EntityDetailState {
  const entity = normalizeEntity(raw)!;
  return {
    kind: 'ready',
    result: {
      status: 'ready',
      entity,
      freshness: { source: degraded ? 'cache' : 'network', fetchedAt: 1_753_000_000_000, degraded },
    },
  };
}

describe('EntityDetailScreen — fixture matrix across every entity kind', () => {
  it.each(ALL_KINDS)('renders a FULL fixture for kind=%s without crashing', async (kind) => {
    const { getByTestId, getByText } = await render(
      <EntityDetailScreen state={readyState(fullEntityFixture(kind))} />,
    );
    expect(getByTestId('entity-detail-screen')).toBeTruthy();
    expect(getByText(`Full Fixture Record (${kind})`)).toBeTruthy();
    expect(getByTestId('entity-intro-section')).toBeTruthy();
  });

  it.each(ALL_KINDS)(
    'renders a MINIMAL fixture for kind=%s (every optional field absent) without crashing',
    async (kind) => {
      const { getByTestId, getByText, queryByText } = await render(
        <EntityDetailScreen state={readyState(minimalEntityFixture(kind))} />,
      );
      expect(getByTestId('entity-detail-screen')).toBeTruthy();
      expect(getByText(`Minimal Fixture Record (${kind})`)).toBeTruthy();
      expect(getByText('No accepted claims yet')).toBeTruthy();
      expect(queryByText('No dated history yet')).toBeNull();
    },
  );
});

describe('EntityDetailScreen — non-ready states', () => {
  it('shows a dignified "not currently public" state for not-found (withdrawn or never-existed, indistinguishable by design)', async () => {
    const onBackToExplore = jest.fn();
    const { getByTestId, getByText, getByRole } = await render(
      <EntityDetailScreen state={{ kind: 'not-found' }} onBackToExplore={onBackToExplore} />,
    );
    expect(getByTestId('entity-not-found-state')).toBeTruthy();
    expect(getByText('This record isn’t public right now')).toBeTruthy();
    fireEvent.press(getByRole('button'));
    expect(onBackToExplore).toHaveBeenCalledTimes(1);
  });

  it('shows an offline-no-cache state distinct from the not-found state', async () => {
    const onRetry = jest.fn();
    const { getByTestId, getByText, getByRole } = await render(
      <EntityDetailScreen state={{ kind: 'offline-no-cache' }} onRetry={onRetry} />,
    );
    expect(getByTestId('entity-offline-no-cache-state')).toBeTruthy();
    expect(getByText(/hasn.t been viewed on this device/)).toBeTruthy();
    fireEvent.press(getByRole('button'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows a generic error state with retry for an unexpected failure', async () => {
    const onRetry = jest.fn();
    const { getByTestId, getByRole } = await render(
      <EntityDetailScreen
        state={{ kind: 'error', message: 'network exploded' }}
        onRetry={onRetry}
      />,
    );
    expect(getByTestId('entity-error-state')).toBeTruthy();
    fireEvent.press(getByRole('button'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows a loading indicator while resolving', async () => {
    const { getByTestId } = await render(<EntityDetailScreen state={{ kind: 'loading' }} />);
    expect(getByTestId('entity-loading-state')).toBeTruthy();
  });
});

describe('EntityDetailScreen — offline/cached display', () => {
  it('shows the cached "last updated" banner when freshness is degraded', async () => {
    const { getByText } = await render(
      <EntityDetailScreen state={readyState(fullEntityFixture('place'), true)} />,
    );
    expect(getByText('Showing a saved copy')).toBeTruthy();
    expect(getByText(/Last updated 2025-07-20/)).toBeTruthy();
  });

  it('does NOT show the cached banner for a fresh network read', async () => {
    const { queryByText } = await render(
      <EntityDetailScreen state={readyState(fullEntityFixture('place'), false)} />,
    );
    expect(queryByText('Showing a saved copy')).toBeNull();
  });
});

describe('EntityDetailScreen — adversarial content cases', () => {
  it('never renders a malformed (javascript:) citation URL as a live link', async () => {
    const raw = { ...fullEntityFixture('place'), claims: [claimWithMalformedCitationUrl()] };
    const { queryAllByRole, getByText } = await render(
      <EntityDetailScreen state={readyState(raw)} />,
    );
    expect(getByText('Click here')).toBeTruthy();
    const links = queryAllByRole('link');
    for (const link of links) {
      expect(link.props.accessibilityLabel).not.toMatch(/click here/i);
    }
  });

  it('renders a claim with no citation without crashing, with an explicit fallback', async () => {
    const raw = { ...fullEntityFixture('place'), claims: [claimWithNoCitation()] };
    const { getByText } = await render(<EntityDetailScreen state={readyState(raw)} />);
    expect(getByText('No source citation is available for this claim.')).toBeTruthy();
  });

  it('never shows an image with uncleared or unrecognized rights, and no stand-in for it', async () => {
    const { queryByTestId, queryByLabelText } = await render(
      <EntityDetailScreen state={readyState(entityWithUnclearedImageRights())} />,
    );
    expect(queryByTestId('entity-photograph')).toBeNull();
    expect(queryByLabelText(/A photograph\./)).toBeNull();
  });

  it('handles zero claims with the approved gap copy, not a crash', async () => {
    const { getByText } = await render(
      <EntityDetailScreen state={readyState(entityWithZeroClaims())} />,
    );
    expect(getByText('No accepted claims yet')).toBeTruthy();
  });

  it('keeps a disputed claim’s alternates visible — never silently resolved to one answer', async () => {
    const { getByText } = await render(
      <EntityDetailScreen state={readyState(fullEntityFixture('place'))} />,
    );
    expect(getByText('Preserved contradiction')).toBeTruthy();
    expect(getByText(/1869: Contradicting/)).toBeTruthy();
    expect(getByText(/1872: Alternative \(not independently credible\)/)).toBeTruthy();
  });

  it('renders a maliciously large narrative promptly, truncated to the contract bound', async () => {
    const start = Date.now();
    const { getByText } = await render(
      <EntityDetailScreen state={readyState(entityWithMaliciouslyLargeNarrative())} />,
    );
    expect(Date.now() - start).toBeLessThan(3000);
    expect(getByText('This passage has been shortened for display.')).toBeTruthy();
  });

  it('renders a self-referencing (cyclic) related-neighbor list flatly, exactly once each, no recursion', async () => {
    const { getAllByText } = await render(
      <EntityDetailScreen state={readyState(entityWithSelfReferencingNeighbor())} />,
    );
    expect(getAllByText('Full Fixture Record (place)')).toHaveLength(2);
  });

  it('renders malicious HTML/Unicode text as inert literal text, never interpreted as markup', async () => {
    const { getAllByText } = await render(
      <EntityDetailScreen state={readyState(entityWithMaliciousText())} />,
    );
    const matches = getAllByText(/<script>alert\(1\)<\/script>/);
    expect(matches.length).toBeGreaterThanOrEqual(2);
  });
});

describe('EntityDetailScreen — related-entity navigation', () => {
  it('calls onOpenEntity with the tapped neighbor’s id (a fresh navigation, not inline expansion)', async () => {
    const onOpenEntity = jest.fn();
    const { getByText } = await render(
      <EntityDetailScreen
        state={readyState(fullEntityFixture('place'))}
        onOpenEntity={onOpenEntity}
      />,
    );
    fireEvent.press(getByText('Neighbor ent_neighbor_1'));
    expect(onOpenEntity).toHaveBeenCalledWith('ent_neighbor_1');
  });

  it('renders an optional session nav footer when provided', async () => {
    const { getByTestId, getByText } = await render(
      <EntityDetailScreen
        state={readyState(fullEntityFixture('place'))}
        sessionNav={
          <View testID="session-nav-slot">
            <Text>Previous</Text>
          </View>
        }
      />,
    );
    expect(getByTestId('session-nav-slot')).toBeTruthy();
    expect(getByText('Previous')).toBeTruthy();
  });
});

describe('EntityDetailScreen — maps hand-off', () => {
  it('renders anatomy with Open in maps and View on national map when geoAnchor is present', async () => {
    const onBackToMap = jest.fn();
    const { getByTestId, getAllByLabelText, getByLabelText, getByText } = await render(
      <EntityDetailScreen
        state={readyState(fullEntityFixture('place'))}
        onBackToMap={onBackToMap}
      />,
    );
    expect(getByTestId('entity-anatomy-section')).toBeTruthy();
    expect(getByText(/Location precision: Neighborhood/)).toBeTruthy();
    expect(getAllByLabelText(/Open Historic Dunbar neighborhood in Maps/).length).toBeGreaterThan(
      0,
    );
    fireEvent.press(getByLabelText(/View Full Fixture Record \(place\) on the national map/));
    expect(onBackToMap).toHaveBeenCalledWith('ent_place_full_001');
  });

  it('omits Open in maps when there is no public geoAnchor, but still offers View on national map', async () => {
    const onBackToMap = jest.fn();
    const { queryByLabelText, getByLabelText, getByText } = await render(
      <EntityDetailScreen
        state={readyState(minimalEntityFixture('place'))}
        onBackToMap={onBackToMap}
      />,
    );
    expect(getByText('Place not pinned')).toBeTruthy();
    expect(queryByLabelText(/Open .* in Maps/)).toBeNull();
    fireEvent.press(getByLabelText(/View Minimal Fixture Record \(place\) on the national map/));
    expect(onBackToMap).toHaveBeenCalledWith('ent_place_minimal_001');
  });

  it('shows intro meta with kind, jurisdiction, and framing label', async () => {
    const entity = normalizeEntity(fullEntityFixture('place'))!;
    const { getByText } = await render(
      <EntityDetailScreen state={readyState(fullEntityFixture('place'))} />,
    );
    expect(getByText(buildIntroMetaLine(entity))).toBeTruthy();
  });
});

describe('EntityDetailScreen — dense claims expand', () => {
  it('collapses claims beyond the preview count behind an expand control', async () => {
    const base = fullEntityFixture('place');
    const claims = [
      {
        ...(claimWithNoCitation() as Record<string, unknown>),
        id: 'claim_dense_1',
        object: 'First claim body.',
      },
      {
        ...(claimWithNoCitation() as Record<string, unknown>),
        id: 'claim_dense_2',
        object: 'Second claim body.',
      },
      {
        ...(claimWithNoCitation() as Record<string, unknown>),
        id: 'claim_dense_3',
        object: 'Third claim body.',
      },
    ];
    const { getByLabelText, getByText, queryByText } = await render(
      <EntityDetailScreen state={readyState({ ...base, claims })} />,
    );
    expect(getByText('First claim body.')).toBeTruthy();
    expect(getByText('Second claim body.')).toBeTruthy();
    expect(queryByText('Third claim body.')).toBeNull();
    await act(async () => {
      fireEvent.press(getByLabelText('Show 1 more claims'));
    });
    expect(getByText('Third claim body.')).toBeTruthy();
  });
});

describe('EntityDetailScreen: phone order and receipts', () => {
  it('leads with the exhibit, then the name, and numbers claims, not sections', async () => {
    const { getByTestId, getByText, queryByText, getAllByTestId, getByLabelText } = await render(
      <EntityDetailScreen state={readyState(fullEntityFixture('place'))} />,
    );
    expect(getByTestId('entity-photograph')).toBeTruthy();
    expect(getByTestId('entity-intro-section')).toBeTruthy();
    expect(getByTestId('entity-anatomy-section')).toBeTruthy();
    expect(getByTestId('entity-map-section')).toBeTruthy();
    expect(getByTestId('entity-provenance-section')).toBeTruthy();
    expect(getByText('How complete this record is')).toBeTruthy();
    // Sections carry no counters; a claim carries its number and its own receipt.
    expect(queryByText(/^\d\d · /)).toBeNull();
    expect(getByLabelText('Claim 1')).toBeTruthy();
    expect(getAllByTestId('entity-claim-receipt').length).toBeGreaterThan(0);
    expect(getAllByTestId('evidence-grade').length).toBeGreaterThan(0);
  });

  it('leads with the map when the record has no photograph', async () => {
    const { queryByTestId, getAllByTestId } = await render(
      <EntityDetailScreen state={readyState(entityWithUnclearedImageRights())} />,
    );
    expect(queryByTestId('entity-photograph')).toBeNull();
    expect(getAllByTestId('entity-map-section')).toHaveLength(1);
  });
});

describe('Goode cabinet bed exhibit', () => {
  it('lets a reader switch from the film to the three illustrated steps, including offline', async () => {
    const raw = { ...minimalEntityFixture('invention'), id: 'inv_goode_cabinet_bed' };
    const screen = await render(
      <EntityDetailScreen state={readyState(raw, true)} isOnline={false} />,
    );
    expect(screen.getByText('How it worked')).toBeTruthy();
    expect(screen.getByLabelText('Goode’s desk unfolding into a bed')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Steps, Cabinet bed view'));
    expect(screen.queryByLabelText('Goode’s desk unfolding into a bed')).toBeNull();
    expect(screen.getAllByTestId('expo-image')).toHaveLength(3);
    expect(screen.getByText(/US patent 322,177/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Animation, Cabinet bed view'));
    expect(screen.getByLabelText('Goode’s desk unfolding into a bed')).toBeTruthy();
  });

  it('shows the stills without a player when Reduce Motion is enabled', async () => {
    await jest.mocked(AccessibilityInfo.isReduceMotionEnabled).withImplementation(
      async () => true,
      async () => {
        const raw = { ...minimalEntityFixture('invention'), id: 'inv_goode_cabinet_bed' };
        const screen = await render(<EntityDetailScreen state={readyState(raw)} />);
        expect(await screen.findByText(/The ends swing outward/)).toBeTruthy();
        expect(screen.queryByLabelText('Goode’s desk unfolding into a bed')).toBeNull();
        expect(screen.queryByLabelText('Animation, Cabinet bed view')).toBeNull();
      },
    );
  });

  it('keeps the model off other invention records', async () => {
    const screen = await render(
      <EntityDetailScreen state={readyState(minimalEntityFixture('invention'))} />,
    );
    expect(screen.queryByTestId('cabinet-bed-exhibit')).toBeNull();
  });
});

describe('Additional Blender schematic exhibits', () => {
  it('renders Morgan traffic signal film + steps toggle on inv_morgan_traffic_signal', async () => {
    const raw = { ...minimalEntityFixture('invention'), id: 'inv_morgan_traffic_signal' };
    const screen = await render(
      <EntityDetailScreen state={readyState(raw, true)} isOnline={false} />,
    );
    expect(screen.getByTestId('traffic-signal-exhibit')).toBeTruthy();
    expect(
      screen.getByLabelText(
        'Morgan’s three-position traffic signal moving through flow, clearance, and reverse',
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Steps, How it worked view'));
    expect(screen.getAllByTestId('expo-image')).toHaveLength(3);
    expect(screen.getByText(/US patent 1,475,024/)).toBeTruthy();
  });

  it('renders Hayti corridor static orthographic steps on ent_hayti_durham_001', async () => {
    const raw = { ...minimalEntityFixture('place'), id: 'ent_hayti_durham_001' };
    const screen = await render(
      <EntityDetailScreen state={readyState(raw, true)} isOnline={false} />,
    );
    expect(screen.getByTestId('hayti-corridor-exhibit')).toBeTruthy();
    expect(screen.getAllByTestId('expo-image')).toHaveLength(3);
    expect(screen.getByText(/Illustrative orthographic schematic/)).toBeTruthy();
  });
});
