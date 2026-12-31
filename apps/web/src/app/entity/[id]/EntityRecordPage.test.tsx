/**
 * The record page rendered from seed records: what it may state is bounded by the record's data.
 *
 * Two honesty fixes are pinned here. A place page once printed "Also documented" over a
 * hardcoded list of unrelated stands; an invention page once said "Still standing or operating
 * today" and offered directions to an 18th-century clock. Neither may come back.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  getPublicEntity,
  listPublicEntities,
  type PublicEntityView,
} from '../../../data/public-seed';
import { placeDiscoveryReturn } from '../../../lib/discovery/discovery-state';
import { precisionInWords } from '../../../lib/map-experience/geo-precision';
import { EvidenceList } from '../../../components/evidence/EvidenceList';
import { RecordAuthoritySeals } from '../../../components/patterns/RecordAuthoritySeals';
import {
  cameraViewForPreset,
  isAreaPrecision,
  maxZoomForPrecision,
} from '../../../components/studio/StudioMapCanvas';
import {
  alsoConnectedLeads,
  EntityRecordView,
  mapPrecisionFor,
  typedConnections,
} from './EntityRecordPage';

void React;

function seed(id: string): PublicEntityView {
  const entity = getPublicEntity(id);
  assert.ok(entity, `seed record ${id} exists`);
  return entity;
}

const POINT = { lat: 38.9126, lng: -77.0217 };

function render(
  entity: PublicEntityView,
  extra: Partial<Parameters<typeof EntityRecordView>[0]> = {},
) {
  return renderToStaticMarkup(<EntityRecordView entity={entity} {...extra} />);
}

test('a place shows only its own typed connections, never a list of other stands', () => {
  const church = seed('ent_15th_st_church_001');
  const lonely: PublicEntityView = { ...church, relatedNeighbors: [], continueLearning: [] };
  const html = render(lonely, { point: POINT });
  assert.doesNotMatch(html, /Also documented/);
  assert.doesNotMatch(html, /Connected records/);
  for (const other of listPublicEntities()) {
    if (other.id === church.id) continue;
    assert.ok(
      !html.includes(`>${other.displayName}<`),
      `${other.displayName} must not appear on a page with no typed relationship to it`,
    );
  }
});

test('every connection row is one of the record’s own relationships, stated in words', () => {
  const school = seed('ent_dunbar_school_001');
  const rows = typedConnections(school);
  const neighborNames = new Set((school.relatedNeighbors ?? []).map((n) => n.displayName));
  for (const row of rows) {
    assert.ok(neighborNames.has(row.name), `${row.name} is a stored neighbor`);
    assert.ok(row.relation.length > 0);
    assert.doesNotMatch(row.relation, /from their record|related/);
  }
  // Two-hop leads are not this record's relationships.
  const leads = (school.continueLearning ?? []).filter(
    (lead) => !neighborNames.has(lead.displayName),
  );
  for (const lead of leads) {
    assert.ok(!rows.some((row) => row.name === lead.displayName));
  }
});

test('an invention never claims to stand today and never offers directions', () => {
  const clock: PublicEntityView = {
    ...seed('ent_15th_st_church_001'),
    // The seed type knows four kinds; released records carry more, invention among them.
    kind: 'invention' as unknown as PublicEntityView['kind'],
    status: 'active',
    locationPrecision: 'site',
  };
  const html = render(clock, { point: POINT });
  assert.doesNotMatch(html, /Still standing|operating today/i);
  assert.doesNotMatch(html, /Open in maps|Directions/);
  // Compared as parsed hosts: a substring test on a URL is what CodeQL flags, rightly.
  const linkedHosts = [...html.matchAll(/href="(https?:[^"]+)"/g)].map(
    ([, href]) => new URL(href!).hostname,
  );
  assert.ok(
    !linkedHosts.some((host) => /^(maps\.apple\.com|(www\.|maps\.)?google\.com)$/.test(host)),
  );
  // Its status token is not read back as a fact about the physical world.
  assert.doesNotMatch(html, />Active</);
});

test('Open in maps appears only for a visitable site at site precision', () => {
  const church = seed('ent_15th_st_church_001');
  const atSite = render({ ...church, locationPrecision: 'site' }, { point: POINT });
  assert.match(atSite, /Open in maps/);
  const atCity = render({ ...church, locationPrecision: 'city' }, { point: POINT });
  assert.doesNotMatch(atCity, /Open in maps/);
  const unpinned = render({ ...church, locationPrecision: 'site' });
  assert.doesNotMatch(unpinned, /Open in maps/);
});

test('the citation line states where, when and evidence once, with precision in words', () => {
  const school = seed('ent_dunbar_school_001');
  const html = render(school, { point: POINT });
  for (const label of ['Where', 'When', 'Evidence']) {
    const matches = html.match(
      new RegExp(`class="bs-kicker bs-dossier-fact__label"[^>]*>[^]*?<span>${label}</span>`),
    );
    assert.ok(matches, `${label} fact label present once`);
    assert.equal(html.split(`<span>${label}</span>`).length, 2);
  }
  // The one wording set every surface prints (geo-precision.ts).
  assert.ok(html.includes(precisionInWords(school.locationPrecision)));
  const atCampus = render({ ...school, locationPrecision: 'campus' }, { point: POINT });
  assert.match(atCampus, /Campus-level location, not an exact address/);
});

test('no release id, pipeline token or placeholder plate reaches the page', () => {
  const school = seed('ent_dunbar_school_001');
  const html = render(school, { point: POINT });
  assert.ok(!html.includes(school.revision.releaseId));
  assert.doesNotMatch(html, /Partial Enrichment|Research coverage|How far researched/);
  assert.doesNotMatch(html, /ds-entity-mark|data-media="mark"/);
});

test('a long lede is printed whole, with nothing folded away', () => {
  const school = seed('ent_dunbar_school_001');
  const summary = Array.from({ length: 90 }, (_, index) => `word${index}`).join(' ');
  const html = render({ ...school, summary });
  assert.doesNotMatch(html, /data-clamp|Read full summary/);
  assert.ok(html.includes('word89'));
});

test('the pager appears only when the reader arrived from a list', () => {
  const school = seed('ent_dunbar_school_001');
  const neighbors = {
    previous: { href: '/place/a?from=list', name: 'Record A' },
    next: { href: '/place/b?from=list', name: 'Record B' },
    index: 2,
    total: 12,
  };
  const fromList = render(school, {
    point: POINT,
    arrival: { view: 'list' },
    returns: placeDiscoveryReturn(school.id, { view: 'list' }, neighbors),
  });
  assert.match(fromList, /rel="prev"[^>]*>[^]*Record A/);
  assert.match(fromList, /Back to the list/);

  const direct = render(school, {
    point: POINT,
    returns: placeDiscoveryReturn(school.id, {}),
  });
  assert.doesNotMatch(direct, /rel="prev"|rel="next"|Back to the list/);
  assert.match(
    direct,
    /<nav class="bs-dossier-crumb" aria-label="Breadcrumb"><a href="\/archive">.*?Archive<\/a>/s,
  );
});

test('a record whose accepted prose documents harm carries the content note in its raw HTML', () => {
  const {
    sensitivity: _sensitivity,
    sensitivityClass: _class,
    ...church
  } = seed('ent_15th_st_church_001');
  const harm: PublicEntityView = {
    ...church,
    historicalContext:
      'Maroon communities sheltered people who escaped enslavement for generations.',
  };
  const html = render(harm, { point: POINT });
  assert.match(html, /class="bs-dossier-note"/);
  assert.match(html, /<strong>Sensitive content\.<\/strong>/);
  // The full disclaimer is in the HTML, behind a disclosure, not a warning box.
  assert.match(html, /presented for its historical and educational value/);
  assert.doesNotMatch(html, /ds-notice--warning/);

  const calm: PublicEntityView = {
    ...church,
    relevanceExplanation: 'A congregation that founded a school.',
    historicalContext: 'The congregation founded a school and a choir.',
    claims: [],
  };
  assert.doesNotMatch(render(calm, { point: POINT }), /bs-dossier-note|Sensitive content/);
});

test('registry topics become pills linking to Stories tag browse; a quiet record shows none', () => {
  const church = seed('ent_15th_st_church_001');
  const html = render({ ...church, topicIds: ['banking', 'not-a-topic'] });
  assert.match(html, /href="\/stories\?tag=banking"[^>]*>Banking</);
  assert.doesNotMatch(html, /not-a-topic/);
  const quiet = render({
    ...church,
    topicIds: ['banking'],
    sensitivity: { kind: 'violence' } as never,
  });
  assert.doesNotMatch(quiet, /aria-label="Topics"/);
});

/* Phase 3b (docs/ui/DESIGN.md sections 7.3 and 9.1). */

test('a law is drawn at its jurisdiction, never as an exact site', () => {
  const law = (jurisdictionLabel: string, locationPrecision: string) =>
    mapPrecisionFor({
      kind: 'law',
      jurisdictionLabel,
      locationPrecision,
    } as unknown as PublicEntityView);
  // A state's law stored at its capitol building is the state.
  assert.equal(law('Jackson, Mississippi', 'institution'), 'state');
  assert.equal(law('Oregon', 'institution'), 'state');
  // A federal law stored at the Capitol is no sharper than Washington.
  assert.equal(law('Washington, District of Columbia', 'institution'), 'city');
  assert.equal(law('Washington, District of Columbia', 'city'), 'city');
  // Every other kind keeps its stored precision.
  const church = seed('ent_15th_st_church_001');
  assert.equal(mapPrecisionFor(church), church.locationPrecision);
});

test('each claim is a numbered statement with its own receipt at a persistent address', () => {
  const church = seed('ent_15th_st_church_001');
  const html = render(church, { point: POINT });
  const shown = church.claims.filter((claim) => html.includes(`id="${claim.id}"`));
  assert.ok(shown.length > 0, 'claims are addressed by their stored ids');
  assert.doesNotMatch(html, /id="source-\d+"/);
  assert.equal(html.match(/class="ds-receipt ds-evidence__receipt"/g)?.length, shown.length);
  // The grade is a lit count and words, never a letter.
  assert.match(
    html,
    /ds-receipt__grade"><a href="\/methodology#evidence-grades"[^>]*><span class="ds-grade-meter/,
  );
  // The stage behind the page is the record's map: the page draws none of its own.
  assert.doesNotMatch(html, /data-kind="map"|maplibregl|ds-record-map/);
});

test('the page offers one Cite control for its canonical URL and none on a claim', () => {
  const church = seed('ent_15th_st_church_001');
  const html = render(church, { point: POINT, canonicalPath: '/place/fifteenth-street-church' });
  assert.equal(html.match(/<details class="ds-cite/g)?.length, 1);
  assert.match(html, /\/place\/fifteenth-street-church/);
  for (const style of ['MLA', 'APA', 'Chicago']) assert.ok(html.includes(`Copy ${style}`));
});

test('a quiet record is marked quiet, which holds the stage still and its light plain', () => {
  const church = seed('ent_15th_st_church_001');
  const html = render(
    { ...church, sensitivity: { level: 'sensitive' } as never, primaryImage: undefined } as never,
    { point: POINT },
  );
  assert.match(html, /<main id="main" class="[^"]*bs-surface[^"]*"[^>]* data-quiet=""/);
  assert.doesNotMatch(render(church, { point: POINT }), /data-quiet/);
});

test('only a record with a light on the stage offers its surroundings', () => {
  const church = seed('ent_15th_st_church_001');
  const light = {
    id: church.id,
    name: church.displayName,
    href: `/entity/${church.id}`,
    c: [POINT.lng, POINT.lat] as const,
    rank: 5,
  };
  const lit = render(church, { point: POINT, light: light as never });
  assert.match(lit, /href="\/near"[^>]*>.*?Explore nearby.*?<\/a>/s);
  assert.doesNotMatch(lit, /bs-bento__cell--full-hero/);
  const unlit = render(church);
  assert.doesNotMatch(unlit, /Explore nearby/);
  assert.match(unlit, /bs-bento__cell--full-hero/);
});

test('a disputed value prints both values, each with the source it came from', () => {
  const html = renderToStaticMarkup(
    <EvidenceList
      items={[
        {
          id: 'claim_x_01',
          statement: 'Founded: 1841',
          source: { title: 'Church history', href: 'https://example.org/a' },
          level: 'medium',
          dispute: {
            hasDispute: true,
            primaryValue: '1841',
            alternates: [
              {
                value: '1843',
                credible: true,
                kind: 'contradicting',
                source: 'County deed book',
                sourceHref: 'https://example.org/b',
              },
              { value: '1850', credible: false, kind: 'alternative' },
            ],
          },
        },
      ]}
    />,
  );
  assert.match(
    html,
    /1841<\/span><div class="ds-receipt[^"]*"><span class="ds-receipt__source"><a href="https:\/\/example.org\/a"/,
  );
  assert.match(
    html,
    /1843<\/span><div class="ds-receipt[^"]*"><span class="ds-receipt__source"><a href="https:\/\/example.org\/b"[^>]*>County deed book/,
  );
  // A value with no source on file says so; it never borrows the first value's receipt.
  assert.match(
    html,
    /1850 \(not independently credible\)<\/span><div class="ds-receipt[^"]*"><span class="ds-receipt__source">Source not on file/,
  );
});

test('a record titled a massacre is quiet even when its topics do not say so', () => {
  const church = seed('ent_15th_st_church_001');
  const titled = {
    ...church,
    displayName: 'Wilmington massacre and coup of 1898',
    topicIds: ['great-migration'],
    topicTags: ['great-migration'],
  } as PublicEntityView;
  assert.match(render(titled, { point: POINT }), /<main[^>]*data-quiet=""/);
});

test('a law with a legal page links to it near the top, and one without says nothing', () => {
  const law = seed('ent_dunbar_school_001');
  const withPage = render(law, { lawPageHref: '/law/example-act' });
  assert.match(withPage, /href="\/law\/example-act"/);
  assert.match(withPage, /Read the law page/);
  assert.match(withPage, /What it says, what it meant, and where it stands today/);
  assert.ok(withPage.indexOf('id="law-page"') < withPage.indexOf('id="sources"'));
  assert.doesNotMatch(render(law), /Read the law page/);
});

test('Goode’s invention has a sourced, opt-in diagram before its claims, with a static reading path', () => {
  const bed = {
    ...seed('ent_15th_st_church_001'),
    kind: 'invention' as PublicEntityView['kind'],
    id: 'inv_goode_cabinet_bed',
    displayName: 'Cabinet Bed',
  };
  const html = render(bed);
  assert.match(
    html,
    /id="how-it-worked".*Modern schematic.*<video[^>]*controls.*US322177A.*id="sources"/s,
  );
  assert.doesNotMatch(html, /autoplay/i);
  assert.match(html, /<video[^>]+preload="none"/);
  assert.match(html, /<noscript>.*desk\.webp.*opening\.webp.*bed\.webp.*<\/noscript>/s);
  assert.doesNotMatch(render({ ...bed, id: 'unrelated' }), /how-it-worked|cabinet-bed\.mp4/);
  assert.doesNotMatch(render({ ...bed, displayName: 'Massacre' }), /cabinet-bed\.mp4/);
});

test('a map precision note states public precision in plain words without a fictional diagram and stays off quiet and unplaced records', () => {
  const church = seed('ent_15th_st_church_001');
  for (const [locationPrecision, phrase] of [
    ['site', 'The solid dot identifies a documented site.'],
    ['city', 'The ring identifies an area. Its center does not locate a building.'],
    ['county', 'The outline represents a whole jurisdiction. No individual site is marked.'],
  ] as const) {
    const html = render({ ...church, locationPrecision }, { point: POINT });
    assert.ok(html.includes(phrase));
    assert.ok(html.includes('/methodology#how-a-point-is-drawn'));
    assert.doesNotMatch(html, /atlas-[a-z0-9]+\/(dot|ring|none)\.webp/);
  }
  assert.doesNotMatch(render(church), /location-key/);
  assert.doesNotMatch(render(seed('ent_dunbar_school_001'), { point: POINT }), /location-key/);
});

test('the Traffic Signal and Hayti corridor Blender schematics render on their matching records and stay off quiet records', () => {
  const signal = {
    ...seed('ent_15th_st_church_001'),
    id: 'inv_morgan_traffic_signal',
    kind: 'invention' as PublicEntityView['kind'],
    displayName: 'Three-Position Traffic Signal',
  };
  const signalHtml = render(signal);
  assert.match(
    signalHtml,
    /id="how-it-worked".*Modern schematic.*<video[^>]*controls.*US1475024A.*id="sources"/s,
  );
  assert.match(signalHtml, /<video[^>]+preload="none"/);
  assert.match(signalHtml, /<noscript>.*flow\.webp.*clearance\.webp.*reverse\.webp.*<\/noscript>/s);
  assert.doesNotMatch(render({ ...signal, displayName: 'Massacre' }), /traffic-signal\.mp4/);

  const hayti = {
    ...seed('ent_15th_st_church_001'),
    id: 'ent_hayti_durham_001',
    displayName: 'Hayti',
  };
  const haytiHtml = render(hayti);
  assert.match(
    haytiHtml,
    /id="corridor-schematic".*Illustrative schematic.*district\.webp.*corridor\.webp.*remnant\.webp.*id="sources"/s,
  );
  assert.doesNotMatch(haytiHtml, /<video/);
});

test('invention schematics play from the media host, with captioned stills as the fallback', () => {
  const board = {
    ...seed('ent_15th_st_church_001'),
    id: 'inv_boone_ironing_board',
    kind: 'invention' as PublicEntityView['kind'],
    displayName: 'Ironing-Board Improvement',
  };
  const html = render(board);
  assert.match(
    html,
    /id="how-it-worked".*Modern schematic.*<video[^>]+media\.blackstory\.app\/exhibits\/ironing-board-.*<noscript>.*inside-seam\.webp.*turning\.webp.*outside-seam\.webp.*US473653A.*id="sources"/s,
  );
  assert.match(html, /<video[^>]+preload="none"/);

  // On a quiet record an allowed schematic is stills only, and any other stays off.
  const quietHtml = render({ ...board, displayName: 'Massacre' });
  assert.match(quietHtml, /inside-seam\.webp.*turning\.webp.*outside-seam\.webp/s);
  assert.doesNotMatch(quietHtml, /<video|\.mp4/);
  assert.doesNotMatch(
    render({ ...board, id: 'inv_miles_elevator_door', displayName: 'Massacre' }),
    /how-it-worked/,
  );
});

test('a president entity page links to and embeds the presidential profile beat', () => {
  const obama = {
    ...seed('ent_15th_st_church_001'),
    id: 'ent_barack_obama_001',
    kind: 'person' as PublicEntityView['kind'],
    displayName: 'Barack Obama',
  };
  const html = render(obama, { presidentPageHref: '/presidents/barack-obama' });
  assert.match(
    html,
    /id="presidential-profile".*\/presidents\/barack-obama.*Read the full presidential profile/s,
  );
});

test('when light is present, place and precision are not duplicated and area precision uses a ring', () => {
  const church = seed('ent_15th_st_church_001');
  const cityLight = {
    i: 0,
    id: church.id,
    name: church.displayName,
    c: [POINT.lng, POINT.lat] as const,
    first: 1841,
    last: 1841,
    kind: String(church.kind),
    place: church.jurisdictionLabel,
    rank: 2,
    quiet: false,
    href: `/entity/${church.id}`,
    claims: church.claims.length,
    sources: 2,
  };
  const html = render({ ...church, locationPrecision: 'city' }, { point: POINT, light: cityLight });

  // Place is printed beneath the H1 via light.place, so it is omitted from the top meta kicker.
  const kickerMatch = html.match(/<p class="bs-kicker">([^<]+)<\/p>/);
  assert.ok(kickerMatch, 'top meta kicker present');
  assert.ok(
    !kickerMatch[1]!.includes(church.jurisdictionLabel),
    'place is omitted from meta kicker when light.place is shown',
  );
  assert.match(html, /class="bs-bento__place"/);

  // Precision is rendered once beside the map with the methodology link, not in Archival file.
  assert.equal(html.match(/id="location-key"/g)?.length, 1);
  assert.match(html, /\/methodology#how-a-point-is-drawn/);
  assert.doesNotMatch(html, />Map precision</);
  assert.equal(html.match(/City-level location/g)?.length, 1);

  // Area-level precision renders a ring mark instead of a pinpoint dot.
  assert.match(html, /data-precision="city"/);
  assert.match(html, /data-precision-mark="ring"/);
});

test('StudioMapCanvas precision helpers cap zoom for area precisions and allow full zoom for exact sites', () => {
  assert.equal(isAreaPrecision('site'), false);
  assert.equal(isAreaPrecision('exact'), false);
  assert.equal(isAreaPrecision('address'), false);
  assert.equal(isAreaPrecision('institution'), false);
  for (const p of [
    'city',
    'neighborhood',
    'county',
    'state',
    'region',
    'district',
    'corridor',
    'locality',
  ]) {
    assert.equal(isAreaPrecision(p), true, `${p} is area precision`);
    assert.ok(
      cameraViewForPreset('sanctuary', p).zoom <= maxZoomForPrecision(p),
      `${p} caps sanctuary zoom`,
    );
    assert.ok(
      cameraViewForPreset('sanctuary', p).zoom < 14,
      `${p} stays below street-level building zoom`,
    );
  }
  assert.equal(cameraViewForPreset('sanctuary', 'site').zoom, 16.1);
});

test('Why it is included deduplicates notes that repeat a printed claim statement or overlap it', () => {
  const church = seed('ent_15th_st_church_001');
  const firstClaim = church.claims[0]!;
  const html = render({
    ...church,
    notabilityBasis: [
      {
        basis: 'primary',
        note: `${firstClaim.predicate.replace(/_/g, ' ')}: ${firstClaim.object}`,
      },
      {
        basis: 'secondary',
        note: firstClaim.object,
      },
      {
        basis: 'distinct',
        note: 'Preserved congregation minutes document 19th-century abolitionist organizing.',
      },
    ] as never,
  });
  assert.match(
    html,
    /Preserved congregation minutes document 19th-century abolitionist organizing\./,
  );
  assert.equal(
    html.split('Preserved congregation minutes document 19th-century abolitionist organizing.')
      .length,
    2,
  );
  // The repeated claim note should not appear inside the Archival file inclusion list.
  const fileStart = html.indexOf('Archival file');
  assert.ok(fileStart > 0);
  const archivalSlice = html.slice(fileStart);
  assert.ok(!archivalSlice.includes(firstClaim.object));
});

test('RecordAuthoritySeals omits redundant domain when issuer equals domain', () => {
  const html = renderToStaticMarkup(
    <RecordAuthoritySeals
      items={[
        {
          id: 'c1',
          statement: 'Claim one',
          source: {
            publisher: 'smithsonianmag.com',
            title: 'Article one',
            href: 'https://www.smithsonianmag.com/history/example/',
          },
          level: 'high',
        },
        {
          id: 'c2',
          statement: 'Claim two',
          source: {
            publisher: 'Library of Congress',
            title: 'Manuscript two',
            href: 'https://www.loc.gov/item/example/',
          },
          level: 'high',
        },
      ]}
    />,
  );
  // smithsonianmag.com appears once (as issuer), not a second time as .ds-seal__domain.
  assert.equal(html.match(/smithsonianmag\.com/g)?.length, 1);
  // Library of Congress still shows its distinct loc.gov domain.
  assert.match(html, /class="ds-seal__domain">loc\.gov</);
});

test('two-hop continueLearning renders under Also connected without implying a direct edge', () => {
  const church = seed('ent_15th_st_church_001');
  const leads = alsoConnectedLeads(church);
  assert.ok(leads.length > 0, 'seed church has a two-hop lead');
  const html = render(church, { point: POINT });
  assert.match(html, /id="also-connected"/);
  assert.match(html, /Also connected/);
  assert.match(
    html,
    /Reached in two steps through this record&#x27;s cited connections, not a direct link to this record\./,
  );
  // The two-hop slice must not leak the intermediate edge's relationType as a direct claim.
  const alsoSectionStart = html.indexOf('id="also-connected"');
  const alsoSectionEnd = html.indexOf('</section>', alsoSectionStart);
  const alsoSection = html.slice(alsoSectionStart, alsoSectionEnd);
  assert.ok(alsoSection.includes(leads[0]!.name));
  assert.doesNotMatch(alsoSection, /occurred at|located at|commemorates/i);
  assert.match(alsoSection, /two steps away through connected records/);

  // Empty continueLearning omits the beat.
  const withoutLeads: PublicEntityView = { ...church, continueLearning: [] };
  assert.doesNotMatch(render(withoutLeads, { point: POINT }), /id="also-connected"|Also connected/);
});

test('the record page offers a local Save button with no account required', () => {
  const church = seed('ent_15th_st_church_001');
  const html = render(church, { point: POINT, canonicalPath: '/place/fifteenth-street-church' });
  assert.match(html, /aria-pressed="false"/);
  assert.match(html, /Save Fifteenth Street Presbyterian Church on this device/);
  assert.match(html, />Save<\/span>/);
});
