import { X_CHAR_LIMIT, canonicalWebUrl, formatShortReceipt, xCharacterLength } from '../receipt';

describe('receipt formatting for X/Twitter and chat', () => {
  it('fits long receipts within 280 X characters and keeps the canonical URL intact', () => {
    const longText =
      'Claim: A dollar stays in the Black community only 6 hours. Record: Unverified myth; no agency measures dollar hours by race. Real 2024 Census ABS/NES-D data shows 4.92M Black-owned firms ($425.4B revenue), including 220,127 employer firms (3.7% of U.S. employer firms, 1.98M workers). Source: U.S. Census Bureau 2024 ABS & NES-D / BlackStory.';
    const formatted = formatShortReceipt(longText, '/data?topic=Wealth');

    expect(formatted).toContain('https://blackstory.app/data?topic=Wealth');
    expect(xCharacterLength(formatted)).toBeLessThanOrEqual(X_CHAR_LIMIT);
  });

  it('keeps short receipts untruncated with canonical URL', () => {
    const formatted = formatShortReceipt(
      'Median family net worth (2025 SCF): $36,420 Black vs. $332,120 White (9.1x). Source: Federal Reserve SCF.',
      '/data?topic=Wealth',
    );
    expect(formatted).toContain('$36,420 Black');
    expect(formatted).toContain('https://blackstory.app/data?topic=Wealth');
    expect(xCharacterLength(formatted)).toBeLessThanOrEqual(X_CHAR_LIMIT);
  });

  it('resolves /handbook directly to the canonical web route', () => {
    expect(canonicalWebUrl('/handbook')).toBe('https://blackstory.app/handbook');
    expect(canonicalWebUrl('/law/voting-rights-act-1965')).toBe(
      'https://blackstory.app/law/voting-rights-act-1965',
    );
  });
});
