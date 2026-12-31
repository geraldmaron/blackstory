import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_HANDBOOK_RECEIPT_ID,
  MEMORIAL_ENTITY_IDS,
  buildEntityReceiptCard,
  buildHandbookCheckReceiptCard,
  findHandbookReceiptEntry,
  isMemorialEntityId,
  parseReceiptCardRequest,
  receiptCardHrefForEntity,
} from './receipt-card-model';

describe('receipt-card P-01 memorial exclusions and input validation', () => {
  it('hard-excludes /memorial across encodings, slashes, dot segments, origins, and type=memorial', () => {
    const blockedUrls = [
      'type=memorial',
      'path=/memorial',
      'path=/memorial/',
      'path=/MEMORIAL',
      'path=/memorial/emmett-till',
      'path=//memorial',
      'path=/foo/../memorial',
      'path=/%2e%2e/memorial',
      'path=%2fmemorial',
      'path=%252fmemorial',
      'path=https://blackstory.app/memorial',
      'path=/entity/ent_emmett_till_001',
      'type=entity&id=ent_emmett_till_001',
      'type=entity&id=lynching_elias_clayton_duluth_minnesota',
    ];

    for (const qs of blockedUrls) {
      const parsed = parseReceiptCardRequest(new URLSearchParams(qs));
      assert.equal(parsed.ok, false, `expected blocked for ${qs}`);
      assert.equal(parsed.status, 403, `expected 403 for ${qs}`);
    }
  });

  it('rejects malformed paths, backslashes, and foreign origins with 400', () => {
    const invalidUrls = [
      '',
      'path=\\memorial',
      'path=%ZZ',
      'path=https://evil.example/entity/abc',
      'path=//evil.example/entity/abc',
      'type=unknown&id=abc',
      'path=/about',
    ];

    for (const qs of invalidUrls) {
      const parsed = parseReceiptCardRequest(new URLSearchParams(qs));
      assert.equal(parsed.ok, false, `expected rejected for ${qs}`);
      assert.equal(parsed.status, 400, `expected 400 for ${qs}`);
    }
  });

  it('covers all 54 memorial-linked entities in MEMORIAL_ENTITY_IDS and hides their card href', () => {
    assert.equal(MEMORIAL_ENTITY_IDS.size, 54);
    assert.equal(isMemorialEntityId('ent_breonna_taylor_001'), true);
    assert.equal(isMemorialEntityId('ENT_BREONNA_TAYLOR_001'), true);
    assert.equal(receiptCardHrefForEntity('ent_breonna_taylor_001'), undefined);
    assert.equal(
      receiptCardHrefForEntity('ent_dunbar_school_001'),
      '/receipt-card?type=entity&id=ent_dunbar_school_001',
    );
  });

  it('accepts valid entity, law, book, and handbook requests with theme selection', () => {
    assert.deepEqual(parseReceiptCardRequest(new URLSearchParams('type=handbook&theme=dark')), {
      ok: true,
      target: { type: 'handbook', id: DEFAULT_HANDBOOK_RECEIPT_ID },
      theme: 'dark',
    });
    assert.deepEqual(
      parseReceiptCardRequest(new URLSearchParams('path=/law/voting-rights-act-1965')),
      {
        ok: true,
        target: { type: 'law', slug: 'voting-rights-act-1965' },
        theme: 'light',
      },
    );
  });
});

describe('receipt-card sanitization and quiet framing', () => {
  it('strips protected patterns and em dashes and switches quiet records to plain text-only copy', () => {
    const quiet = buildEntityReceiptCard({
      id: 'evt_sensitive',
      displayName: 'Wilmington event',
      kind: 'event',
      summary: 'A mob killed residents during the 1898 attack — archival summary.',
      sourceCount: 4,
      canonicalPath: '/entity/evt_sensitive',
      quiet: false,
      theme: 'light',
    });
    assert.equal(quiet.quiet, true);
    assert.doesNotMatch(quiet.excerpt, /killed|mob/i);
    assert.equal(quiet.excerpt.includes('—'), false);

    const normal = buildEntityReceiptCard({
      id: 'ent_dunbar_school_001',
      displayName: 'Dunbar High School',
      kind: 'school',
      summary: '123 Main Street, Washington DC — confidential note',
      place: 'Washington, D.C.',
      era: '1870',
      sourceCount: 3,
      canonicalPath: '/place/dunbar-high-school',
      quiet: false,
      theme: 'light',
    });
    assert.doesNotMatch(normal.excerpt, /123 Main Street/i);
    assert.equal(normal.excerpt.includes('—'), false);
  });

  it('builds handbook receipt cards with verdict lane, limits note, source, and zero em dashes', () => {
    const entry = findHandbookReceiptEntry(DEFAULT_HANDBOOK_RECEIPT_ID);
    assert.ok(entry && entry.kind === 'check');
    const card = buildHandbookCheckReceiptCard(entry.item, 'light');
    assert.ok(card.verdictLabel && card.verdictLabel.length > 0);
    assert.ok(card.limitLine?.startsWith('Limit: '));
    assert.equal(card.title.includes('—'), false);
    assert.equal(card.excerpt.includes('—'), false);
    assert.equal(card.sourceLine.includes('—'), false);
  });
});
