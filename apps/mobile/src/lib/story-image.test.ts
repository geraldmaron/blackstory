import { storyDisplayImageUrl } from './story-image';

describe('storyDisplayImageUrl', () => {
  it('rewrites original Wikimedia Commons uploads to the next valid thumbnail step', () => {
    const raw =
      'https://upload.wikimedia.org/wikipedia/commons/a/ab/Abraham_Lincoln_O-77_matte_collodion_print.jpg';
    expect(storyDisplayImageUrl(raw, 48)).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Abraham_Lincoln_O-77_matte_collodion_print.jpg/120px-Abraham_Lincoln_O-77_matte_collodion_print.jpg',
    );
    expect(storyDisplayImageUrl(raw, 110)).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Abraham_Lincoln_O-77_matte_collodion_print.jpg/250px-Abraham_Lincoln_O-77_matte_collodion_print.jpg',
    );
  });

  it('appends .jpg for TIFF Wikimedia Commons thumbnails', () => {
    const raw = 'https://upload.wikimedia.org/wikipedia/commons/1/12/Portrait_scan.tif';
    expect(storyDisplayImageUrl(raw, 48)).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/1/12/Portrait_scan.tif/120px-Portrait_scan.tif.jpg',
    );
  });

  it('passes non-Commons URLs through unchanged', () => {
    const url = 'https://cdn.blackstory.app/images/sample.jpg';
    expect(storyDisplayImageUrl(url, 120)).toBe(url);
  });
});
