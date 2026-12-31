import { Share } from 'react-native';

import {
  MOBILE_MEMORIAL_ENTITY_IDS,
  buildEntityReceiptCardUrl,
  buildHandbookReceiptCardUrl,
  isMemorialExcludedEntityId,
  shareReceiptCardLink,
} from '../receipt-card';

describe('mobile receipt-card P-01 exclusions and URL building', () => {
  it('hard-excludes all 54 memorial-linked entities and lynching_ IDs (case-insensitive)', () => {
    expect(MOBILE_MEMORIAL_ENTITY_IDS.size).toBe(54);
    expect(isMemorialExcludedEntityId('ent_emmett_till_001')).toBe(true);
    expect(isMemorialExcludedEntityId('ENT_EMMETT_TILL_001')).toBe(true);
    expect(isMemorialExcludedEntityId('lynching_elias_clayton_duluth_minnesota')).toBe(true);
    expect(buildEntityReceiptCardUrl('ent_breonna_taylor_001')).toBeUndefined();
    expect(buildEntityReceiptCardUrl('ENT_BREONNA_TAYLOR_001', 'dark')).toBeUndefined();
  });

  it('builds canonical theme-aware receipt card URLs for non-memorial entities and handbook checks', () => {
    expect(buildEntityReceiptCardUrl('ent_dunbar_school_001', 'dark')).toBe(
      'https://blackstory.app/receipt-card?type=entity&id=ent_dunbar_school_001&theme=dark',
    );
    expect(buildHandbookReceiptCardUrl('rc-income-vs-wealth', 'light')).toBe(
      'https://blackstory.app/receipt-card?type=handbook&id=rc-income-vs-wealth&theme=light',
    );
  });

  it('refuses to share blocked /memorial URLs and shares valid receipt cards via Share.share', async () => {
    const spy = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction });

    expect(
      await shareReceiptCardLink({
        title: 'Memorial',
        cardUrl: 'https://blackstory.app/memorial',
      }),
    ).toBe('blocked');
    expect(spy).not.toHaveBeenCalled();

    expect(
      await shareReceiptCardLink({
        title: 'Dunbar High School',
        cardUrl: buildEntityReceiptCardUrl('ent_dunbar_school_001', 'light'),
      }),
    ).toBe('shared');
    expect(spy).toHaveBeenCalledTimes(1);

    spy.mockRestore();
  });
});
