import { redirectSystemPath } from '../+native-intent';

describe('+native-intent redirectSystemPath', () => {
  it('handles https Universal Links and legacy /history/* paths', () => {
    expect(
      redirectSystemPath({ path: 'https://blackstory.app/data?topic=Wealth', initial: true }),
    ).toBe('/data?topic=Wealth');
    expect(
      redirectSystemPath({ path: 'https://blackstory.app/history/tulsa', initial: true }),
    ).toBe('/');
    expect(
      redirectSystemPath({
        path: 'https://blackstory.app/corrections?target=ent_123',
        initial: true,
      }),
    ).toBe('/corrections?target=ent_123');
    expect(redirectSystemPath({ path: 'https://blackstory.app/more', initial: true })).toBe(
      '/utility',
    );
  });

  it('handles custom blackstory:// scheme links where the first segment is the host', () => {
    expect(redirectSystemPath({ path: 'blackstory://data', initial: false })).toBe('/data');
    expect(
      redirectSystemPath({ path: 'blackstory://law/voting-rights-act-1965', initial: false }),
    ).toBe('/law/voting-rights-act-1965');
    expect(redirectSystemPath({ path: 'blackstory://memorial', initial: false })).toBe('/memorial');
    expect(redirectSystemPath({ path: 'blackstory://exhibits', initial: false })).toBe('/exhibits');
  });
});
